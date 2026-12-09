import csv
import json
import warnings
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import sklearn

from app.schemas import CropResult, ExcludedCrop, ImproveHint, RecommendationRequest

DATA_DIR = Path(__file__).parents[1] / "data"
FACTORS = ("soil", "season", "rain", "water")
OTHER_WATER = ("rainfed", "borewell", "canal", "tank", "drip")
ADJACENT_SEASON = {"kharif": "rabi", "rabi": "zaid", "zaid": "kharif"}
MODEL_PATH = DATA_DIR / "model.joblib"
MODEL_META_PATH = DATA_DIR / "model_meta.json"
RAIN_TO_CLIMATE = {
    # TODO-VERIFY against local weather context: benchmark rainfall bands in mm.
    "low": 300.0,
    "medium": 600.0,
    "high": 1000.0,
}


def load_crops() -> list[dict[str, Any]]:
    user_csv = DATA_DIR / "crops_user.csv"
    if user_csv.exists():
        with user_csv.open(newline="", encoding="utf-8") as handle:
            rows = csv.DictReader(handle)
            json_fields = {
                "names",
                "soil",
                "season",
                "rain",
                "water",
                "sowing_months",
                "duration_days",
                "cautions",
            }
            return [
                {
                    key: json.loads(value) if key in json_fields and value else value
                    for key, value in row.items()
                }
                for row in rows
            ]
    return json.loads((DATA_DIR / "crops.json").read_text(encoding="utf-8"))


def load_reasons() -> dict[str, str]:
    return json.loads((DATA_DIR / "reasons.json").read_text(encoding="utf-8"))


def load_languages() -> list[dict[str, Any]]:
    return json.loads((DATA_DIR / "languages.json").read_text(encoding="utf-8"))


def model_status() -> tuple[bool, str]:
    if not MODEL_PATH.exists() or not MODEL_META_PATH.exists():
        return False, "model artifact or metadata is missing"
    try:
        metadata = json.loads(MODEL_META_PATH.read_text(encoding="utf-8"))
        expected = metadata.get("sklearn_version")
    except Exception as exc:
        return False, f"model metadata unreadable: {exc}"
    if expected != sklearn.__version__:
        return False, f"model sklearn {expected} does not match runtime {sklearn.__version__}"
    return True, "compatible"


def ml_adjustments(request: RecommendationRequest, crops: list[dict[str, Any]]) -> dict[str, float]:
    if request.soil_card is None or not MODEL_PATH.exists():
        return {}
    compatible, reason = model_status()
    if not compatible:
        warnings.warn(f"ML disabled: {reason}", RuntimeWarning, stacklevel=2)
        return {}
    model = joblib.load(MODEL_PATH)
    features = pd.DataFrame(
        [
            [
                request.soil_card.n,
                request.soil_card.p,
                request.soil_card.k,
                25.0,
                70.0,
                request.soil_card.ph,
                RAIN_TO_CLIMATE[request.rain.value],
            ]
        ],
        columns=["N", "P", "K", "temperature", "humidity", "ph", "rainfall"],
    )
    probabilities = model.predict_proba(features)[0]
    classes = list(model.classes_)
    return {
        crop["id"]: round(
            max(-10.0, min(10.0, (probabilities[classes.index(crop["id"])] - 0.5) * 20)), 2
        )
        for crop in crops
        if crop["id"] in classes
    }


def factor_score(crop: dict[str, Any], factor: str, value: str) -> float:
    values = crop[factor]
    if value in values["best"]:
        return 1.0
    if value in values["ok"]:
        return 0.5
    return 0.0


def score_crop(
    crop: dict[str, Any], request: RecommendationRequest, weights: dict[str, float]
) -> float:
    values = request.model_dump()
    return round(
        sum(weights[factor] * factor_score(crop, factor, values[factor]) for factor in FACTORS)
        * 100,
        2,
    )


def fit_label(score: float) -> str:
    if score >= 90:
        return "Very good fit"
    if score >= 75:
        return "Good fit"
    if score >= 60:
        return "Fair fit"
    if score >= 40:
        return "Weak fit"
    return "Poor fit"


def _copy(lang: str) -> dict:
    catalog = json.loads((DATA_DIR / "recommendation_copy.json").read_text(encoding="utf-8"))
    return catalog.get(lang.split("-")[0].lower(), catalog["en"])


def _crop_name(crop: dict, lang: str) -> str:
    names = crop["names"]
    return names.get(lang) or names.get(lang.split("-")[0]) or names["en"]


def _reason(crop: dict, request: RecommendationRequest) -> tuple[str, list[str]]:
    values = request.model_dump()
    copy = _copy(request.lang)
    why = []
    for factor in FACTORS:
        match = factor_score(crop, factor, values[factor])
        if match:
            why.append(
                copy["match"].format(
                    factor=copy["factors"][factor],
                    value=copy["values"][values[factor]],
                    match=copy["best" if match == 1 else "partial"],
                    crop=_crop_name(crop, request.lang),
                )
            )
    return " ".join(why) or copy["none"], why


def _result(
    crop: dict[str, Any],
    request: RecommendationRequest,
    weights: dict[str, float],
    ml_adjustment: float = 0.0,
) -> CropResult:
    score = round(score_crop(crop, request, weights) + ml_adjustment, 2)
    reason, why = _reason(crop, request)
    season = request.season.value
    duration = crop["duration_days"]
    names = crop["names"]
    display_names = {**names, request.lang: _crop_name(crop, request.lang)}
    return CropResult(
        name=crop["names"]["en"],
        local=display_names,
        tone=crop["tone"],
        score=score,
        fit=fit_label(score),
        reason=reason,
        facts=[
            {"icon": "soil", "label": "Soil", "value": request.soil.value.title()},
            {"icon": "calendar", "label": "Season", "value": season.title()},
            {"icon": "rain", "label": "Rain", "value": request.rain.value.title()},
            {"icon": "water", "label": "Water", "value": crop["water_need"]},
        ],
        why=why,
        warning=crop["cautions"].get("en", "TODO-VERIFY: caution source pending."),
        sowing=tuple(crop["sowing_months"].get(season, [0, 0])),
        water=crop["water_need"],
        duration=f"{duration[0]}–{duration[1]} d",
        risk=crop["risk"],
        ml_agreement=ml_adjustment,
    )


def _improve(
    crops: list[dict[str, Any]], request: RecommendationRequest, weights: dict[str, float]
) -> list[ImproveHint]:
    copy = _copy(request.lang)
    hints = []
    for water in OTHER_WATER:
        if water == request.water.value:
            continue
        alternate = type(request)(**{**request.model_dump(), "water": water})
        best = max(
            (
                score_crop(crop, alternate, weights)
                for crop in crops
                if request.season.value in crop["season"]["best"] + crop["season"]["ok"]
            ),
            default=0,
        )
        hints.append(
            ImproveHint(
                option=water,
                factor="water",
                change=copy["improve"].format(
                    factor=copy["factors"]["water"], value=copy["values"][water]
                ),
                best_score=best,
            )
        )
    alternate = type(request)(
        **{**request.model_dump(), "season": ADJACENT_SEASON[request.season.value]}
    )
    best = max(
        (
            score_crop(crop, alternate, weights)
            for crop in crops
            if alternate.season.value in crop["season"]["best"] + crop["season"]["ok"]
        ),
        default=0,
    )
    hints.append(
        ImproveHint(
            option=alternate.season.value,
            factor="season",
            change=copy["improve"].format(
                factor=copy["factors"]["season"], value=copy["values"][alternate.season.value]
            ),
            best_score=best,
        )
    )
    return sorted(hints, key=lambda hint: hint.best_score, reverse=True)[:3]


def recommend(
    request: RecommendationRequest, weights: dict[str, float]
) -> tuple[list[CropResult], list[ImproveHint], bool, list[ExcludedCrop]]:
    crops = load_crops()
    eligible = [
        crop
        for crop in crops
        if request.season.value in crop["season"]["best"] + crop["season"]["ok"]
    ]
    adjustments = ml_adjustments(request, eligible)
    ranked = sorted(
        eligible,
        key=lambda crop: score_crop(crop, request, weights) + adjustments.get(crop["id"], 0),
        reverse=True,
    )
    top_ids = {crop["id"] for crop in ranked[:3]}
    results = [
        _result(crop, request, weights, adjustments.get(crop["id"], 0)) for crop in ranked[:3]
    ]
    copy = _copy(request.lang)
    excluded = []
    for crop in crops:
        if crop["id"] in top_ids:
            continue
        season_values = crop["season"]["best"] + crop["season"]["ok"]
        if request.season.value not in season_values:
            excluded.append(
                ExcludedCrop(
                    name=crop["names"]["en"],
                    reason=copy["season"].format(
                        crop=_crop_name(crop, request.lang),
                        value=copy["values"][request.season.value],
                    ),
                    blocking_factor="season",
                )
            )
        else:
            factors = {
                factor: factor_score(crop, factor, request.model_dump()[factor])
                for factor in FACTORS
            }
            blocking = min(factors, key=factors.get)
            excluded.append(
                ExcludedCrop(
                    name=crop["names"]["en"],
                    reason=copy["weak"].format(
                        crop=_crop_name(crop, request.lang), factor=copy["factors"][blocking]
                    ),
                    blocking_factor=blocking,
                )
            )
    return (
        results,
        _improve(crops, request, weights) if results and results[0].score < 60 else [],
        bool(adjustments),
        excluded,
    )
