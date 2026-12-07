from typing import Annotated

from fastapi import APIRouter, Query

from app.config import get_settings
from app.services.forecast import get_forecast

router = APIRouter()


@router.get("/forecast")
def forecast(
    lat: Annotated[float, Query(ge=-90, le=90, allow_inf_nan=False)],
    lon: Annotated[float, Query(ge=-180, le=180, allow_inf_nan=False)],
):
    if not get_settings().feature_sowing_forecast:
        return None
    return get_forecast(lat, lon)
