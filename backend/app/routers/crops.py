from fastapi import APIRouter

from app.schemas import RecommendationRequest, RecommendationResponse
from app.services.crops import load_crops, recommend

router = APIRouter()


@router.get("/crops")
def crops() -> list[dict]:
    return load_crops()


@router.post("/recommend", response_model=RecommendationResponse)
def recommendation(request: RecommendationRequest) -> RecommendationResponse:
    from app.config import get_settings

    settings = get_settings()
    weights = {
        "soil": settings.soil_weight,
        "season": settings.season_weight,
        "rain": settings.rain_weight,
        "water": settings.water_weight,
    }
    results, improve, ml_used = recommend(request, weights)
    return RecommendationResponse(
        results=results,
        rules_version=settings.rules_version,
        no_strong_match=not results or results[0].score < 60,
        improve=improve,
        ml_used=ml_used,
    )
