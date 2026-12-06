import json
from pathlib import Path

import pytest

from app.schemas import RecommendationRequest
from app.services.crops import factor_score, fit_label, load_crops, recommend, score_crop

WEIGHTS = {"soil": 0.35, "season": 0.30, "rain": 0.20, "water": 0.15}


@pytest.mark.parametrize(
    "factor,value",
    [("soil", "black"), ("season", "kharif"), ("rain", "medium"), ("water", "rainfed")],
)
def test_factor_scores(factor, value):
    assert factor_score(load_crops()[0], factor, value) in {0.0, 0.5, 1.0}


def test_season_filter_excludes_non_matching_crops():
    request = RecommendationRequest(soil="black", season="zaid", rain="medium", water="rainfed")
    results, _, _, _ = recommend(request, WEIGHTS)
    eligible = {
        crop["names"]["en"]
        for crop in load_crops()
        if "zaid" in crop["season"]["best"] + crop["season"]["ok"]
    }
    assert {result.name for result in results} <= eligible


@pytest.mark.parametrize(
    ("score", "label"),
    [
        (95, "Very good fit"),
        (90, "Very good fit"),
        (89.99, "Good fit"),
        (75, "Good fit"),
        (74.99, "Fair fit"),
        (60, "Fair fit"),
        (59.99, "Weak fit"),
        (40, "Weak fit"),
        (39.99, "Poor fit"),
    ],
)
def test_fit_mapping(score, label):
    assert fit_label(score) == label


def test_low_score_produces_improvement_hints():
    request = RecommendationRequest(soil="clay", season="zaid", rain="low", water="rainfed")
    results, improve, _, _ = recommend(request, WEIGHTS)
    assert results[0].score < 60
    assert improve
    assert all(hint.factor in {"water", "season"} for hint in improve)


def test_score_uses_configured_weights():
    crop = load_crops()[0]
    request = RecommendationRequest(soil="clay", season="kharif", rain="high", water="canal")
    assert score_crop(crop, request, WEIGHTS) == 100.0


@pytest.mark.parametrize("case", json.loads((Path(__file__).parent / "golden.json").read_text()))
def test_golden_cases(case):
    results, _, _, _ = recommend(RecommendationRequest(**case), WEIGHTS)
    assert 0 < len(results) <= 3
    assert results[0].score >= results[-1].score
