# %% [markdown]
# Crop Advisor ML sanity check
#
# This notebook-style script is intentionally small and explainable. It is not
# a replacement for agronomic validation or field trials.
# ruff: noqa: I001

# %%
from __future__ import annotations

import json
import os
import sys
import urllib.request
from pathlib import Path

os.environ.setdefault("MPLBACKEND", "Agg")

import joblib
import matplotlib.pyplot as plt
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    ConfusionMatrixDisplay,
    accuracy_score,
    classification_report,
    confusion_matrix,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier


ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "ml" / "data" / "Crop_recommendation.csv"
REPORT_DIR = ROOT / "ml" / "reports"
MODEL_PATH = ROOT / "backend" / "app" / "data" / "model.joblib"
META_PATH = ROOT / "backend" / "app" / "data" / "model_meta.json"
DOWNLOAD_URL = "https://raw.githubusercontent.com/Soumik1235678/croprecommendation/main/crop_recommendation.csv"
FEATURES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
TARGET_CROPS = [
    "rice",
    "maize",
    "ragi",
    "jowar",
    "cotton",
    "tur",
    "groundnut",
    "sugarcane",
]
LABEL_MAP = {"pigeonpeas": "tur"}


# %%
def ensure_dataset() -> Path:
    if DATA_PATH.exists():
        return DATA_PATH
    DATA_PATH.parent.mkdir(parents=True, exist_ok=True)
    try:
        urllib.request.urlretrieve(DOWNLOAD_URL, DATA_PATH)
    except Exception as exc:
        raise FileNotFoundError(
            f"Dataset unavailable. Place the real CSV at {DATA_PATH}"
        ) from exc
    return DATA_PATH


def normalized_label(label: str) -> str:
    return LABEL_MAP.get(label.strip().lower(), label.strip().lower())


# %%
def load_data() -> pd.DataFrame:
    path = ensure_dataset()
    frame = pd.read_csv(path)
    required = [*FEATURES, "label"]
    missing = sorted(set(required) - set(frame.columns))
    if missing:
        raise ValueError(f"Dataset is missing required columns: {missing}")
    frame = frame[required].dropna().copy()
    frame["label"] = frame["label"].map(normalized_label)
    coverage = {
        "covered": sorted(set(TARGET_CROPS) & set(frame["label"])),
        "uncovered": sorted(set(TARGET_CROPS) - set(frame["label"])),
        "label_map": LABEL_MAP,
        "dataset": str(path.relative_to(ROOT)),
    }
    (ROOT / "ml" / "coverage.json").write_text(
        json.dumps(coverage, indent=2), encoding="utf-8"
    )
    print(f"Covered crops: {', '.join(coverage['covered']) or 'none'}")
    print(f"Uncovered crops: {', '.join(coverage['uncovered']) or 'none'}")
    return frame[frame["label"].isin(TARGET_CROPS)].reset_index(drop=True)


# %%
def make_models() -> dict[str, object]:
    return {
        "random_forest": RandomForestClassifier(
            n_estimators=80,
            max_depth=12,
            min_samples_leaf=2,
            random_state=42,
            n_jobs=-1,
        ),
        "decision_tree": DecisionTreeClassifier(
            max_depth=10, min_samples_leaf=2, random_state=42
        ),
        "logistic_regression": Pipeline(
            [
                ("scale", StandardScaler()),
                ("model", LogisticRegression(max_iter=1000, random_state=42)),
            ]
        ),
    }


def metrics_for(
    model: object, x_test: pd.DataFrame, y_test: pd.Series, classes: list[str]
) -> dict:
    predicted = model.predict(x_test)
    report = classification_report(
        y_test, predicted, labels=classes, output_dict=True, zero_division=0
    )
    return {
        "accuracy": round(float(accuracy_score(y_test, predicted)), 6),
        "per_class": {
            name: {
                metric: round(float(values[metric]), 6)
                for metric in ("precision", "recall", "f1-score")
            }
            for name, values in report.items()
            if name in classes
        },
        "confusion_matrix": confusion_matrix(
            y_test, predicted, labels=classes
        ).tolist(),
    }


# %%
def train() -> None:
    frame = load_data()
    if frame.empty or frame["label"].nunique() < 2:
        raise ValueError("At least two covered crop classes are required for training")
    x = frame[FEATURES]
    y = frame["label"]
    classes = sorted(y.unique().tolist())
    x_train, x_test, y_train, y_test = train_test_split(
        x, y, test_size=0.2, stratify=y, random_state=42
    )
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    models = make_models()
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    all_metrics = {}
    for name, model in models.items():
        model.fit(x_train, y_train)
        metrics = metrics_for(model, x_test, y_test, classes)
        metrics["cv_accuracy"] = round(
            float(cross_val_score(model, x, y, cv=cv, scoring="accuracy").mean()), 6
        )
        all_metrics[name] = metrics
        print(
            f"{name}: accuracy={metrics['accuracy']:.3f}, 5-fold CV={metrics['cv_accuracy']:.3f}"
        )
        print(
            classification_report(
                y_test, model.predict(x_test), labels=classes, zero_division=0
            )
        )
        ConfusionMatrixDisplay.from_predictions(
            y_test, model.predict(x_test), labels=classes, xticks_rotation=45
        )
        plt.tight_layout()
        plt.savefig(REPORT_DIR / f"{name}_confusion_matrix.png", dpi=140)
        plt.close()

    forest = models["random_forest"]
    importance = dict(
        sorted(
            zip(FEATURES, forest.feature_importances_),
            key=lambda pair: pair[1],
            reverse=True,
        )
    )
    plt.bar(importance.keys(), importance.values())
    plt.xticks(rotation=35, ha="right")
    plt.title("Random Forest feature importance")
    plt.tight_layout()
    plt.savefig(REPORT_DIR / "feature_importance.png", dpi=140)
    plt.close()

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(forest, MODEL_PATH, compress=3)
    metadata = {
        "features": FEATURES,
        "classes": classes,
        "sklearn_version": __import__("sklearn").__version__,
        "metrics": all_metrics,
        "file_size_bytes": MODEL_PATH.stat().st_size,
        "model": "RandomForestClassifier",
        "limitations": "Clean benchmark dataset; high accuracy does not prove real-field accuracy.",
    }
    META_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    report = [
        "# Crop Advisor ML sanity check",
        "",
        "The Random Forest is a small, explainable nutrient/climate sanity check only.",
        "",
        "**Warning:** this is a clean benchmark dataset; high accuracy does not prove real-field accuracy.",
        "",
        "## Metrics",
        "",
    ]
    for name, metrics in all_metrics.items():
        report.append(
            f"- **{name}** — accuracy `{metrics['accuracy']}`, 5-fold CV `{metrics['cv_accuracy']}`"
        )
    report.extend(
        [
            "",
            "## Limitations",
            "",
            "- The dataset may not represent local varieties, soil tests, weather variability, pests, or farmer practice.",
            "- ML output is capped to a small score adjustment and never bypasses the deterministic season filter.",
            "- All agronomy use requires local validation before production decisions.",
        ]
    )
    (REPORT_DIR / "report.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    print(
        "WARNING: this dataset is clean, so high accuracy does not prove real-field accuracy."
    )
    print(f"Saved model: {MODEL_PATH} ({MODEL_PATH.stat().st_size} bytes)")


# %%
if __name__ == "__main__":
    try:
        train()
    except FileNotFoundError as exc:
        print(str(exc), file=sys.stderr)
        raise SystemExit(2) from exc
