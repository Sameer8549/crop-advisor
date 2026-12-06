from app.schemas import RecommendationRequest
from app.services import crops
from app.services.crops import recommend

WEIGHTS = {"soil": 0.35, "season": 0.30, "rain": 0.20, "water": 0.15}


def test_ml_adjustment_is_capped_and_uncovered_crops_are_neutral():
    request = RecommendationRequest(
        soil="black",
        season="kharif",
        rain="medium",
        water="rainfed",
        soil_card={"n": 90, "p": 42, "k": 43, "ph": 6.5},
    )
    results, _, ml_used, _ = recommend(request, WEIGHTS)
    assert ml_used is True
    assert all(-10 <= result.ml_agreement <= 10 for result in results)
    assert all(
        result.ml_agreement == 0
        for result in results
        if result.name in {"Ragi", "Jowar", "Groundnut", "Sugarcane"}
    )


def test_ml_never_overrides_season_filter():
    request = RecommendationRequest(
        soil="black",
        season="zaid",
        rain="medium",
        water="rainfed",
        soil_card={"n": 90, "p": 42, "k": 43, "ph": 6.5},
    )
    results, _, _, _ = recommend(request, WEIGHTS)
    assert {result.name for result in results} <= {"Rice", "Maize", "Groundnut", "Sugarcane"}


def test_model_status_disables_mismatched_artifact(tmp_path, monkeypatch):
    model_path = tmp_path / "model.joblib"
    meta_path = tmp_path / "model_meta.json"
    model_path.write_bytes(b"placeholder")
    meta_path.write_text('{"sklearn_version":"0.0.0"}', encoding="utf-8")
    monkeypatch.setattr(crops, "MODEL_PATH", model_path)
    monkeypatch.setattr(crops, "MODEL_META_PATH", meta_path)
    compatible, reason = crops.model_status()
    assert compatible is False
    assert "does not match runtime" in reason
