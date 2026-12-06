from typing import Annotated

from fastapi import APIRouter, File, UploadFile
from pydantic import BaseModel, ConfigDict, Field

from app.config import get_settings
from app.schemas import Season
from app.services.feedback import aggregate_feedback, save_feedback
from app.services.outlook import get_outlook
from app.services.soil_card import parse_soil_card

router = APIRouter()


class FeedbackRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    anon_id: str = Field(min_length=1, max_length=128)
    crop_id: str = Field(min_length=1, max_length=80)
    outcome: str = Field(pattern="^(great|okay|bad)$")
    district: str | None = Field(default=None, max_length=100)


@router.get("/outlook")
def outlook(lat: float, lon: float, season: Season):
    return get_outlook(lat, lon, season)


@router.post("/soil-card/parse")
async def soil_card_parse(image: Annotated[UploadFile, File(...)]):
    content = await image.read(10 * 1024 * 1024 + 1)
    if len(content) > 10 * 1024 * 1024:
        return {"fallback": "manual"}
    return parse_soil_card(
        content, image.filename or "soil-card", image.content_type or "application/octet-stream"
    )


@router.post("/feedback")
def feedback(request: FeedbackRequest):
    save_feedback(
        get_settings().db_path, request.anon_id, request.crop_id, request.outcome, request.district
    )
    return {"saved": True}


@router.get("/stats")
def stats():
    return {"counts": aggregate_feedback(get_settings().db_path)}
