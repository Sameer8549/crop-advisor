from fastapi import APIRouter

from app.schemas import RecommendationRequest, RecommendationResponse
from app.services.crops import load_crops, load_languages, recommend

router = APIRouter()


@router.get("/crops")
def crops() -> list[dict]:
    return load_crops()


@router.get("/languages")
def languages() -> list[dict]:
    return load_languages()


@router.post("/recommend", response_model=RecommendationResponse)
def recommendation(request: RecommendationRequest) -> RecommendationResponse:
    from app.config import get_settings

    settings = get_settings()
    supported = {language["code"] for language in load_languages()}
    if request.lang not in supported:
        request = request.model_copy(update={"lang": "en-IN"})
    weights = {
        "soil": settings.soil_weight,
        "season": settings.season_weight,
        "rain": settings.rain_weight,
        "water": settings.water_weight,
    }
    results, improve, ml_used, excluded = recommend(request, weights)
    return RecommendationResponse(
        results=results,
        rules_version=settings.rules_version,
        no_strong_match=not results or results[0].score < 60,
        improve=improve,
        ml_used=ml_used,
        excluded=excluded if settings.feature_why_not else [],
    )
