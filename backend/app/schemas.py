from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Soil(StrEnum):
    BLACK = "black"
    RED = "red"
    ALLUVIAL = "alluvial"
    SANDY = "sandy"
    LATERITE = "laterite"
    CLAY = "clay"


class Season(StrEnum):
    KHARIF = "kharif"
    RABI = "rabi"
    ZAID = "zaid"


class Rain(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Water(StrEnum):
    RAINFED = "rainfed"
    BOREWELL = "borewell"
    CANAL = "canal"
    TANK = "tank"
    DRIP = "drip"


class RecommendationRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    soil: Soil
    season: Season
    rain: Rain
    water: Water


class Fact(BaseModel):
    icon: Literal["soil", "calendar", "rain", "water"]
    label: str
    value: str


class CropResult(BaseModel):
    name: str
    local: dict[str, str]
    tone: str
    score: float
    fit: str
    reason: str
    facts: list[Fact]
    why: list[str]
    warning: str
    sowing: tuple[int, int]
    water: str
    duration: str
    risk: str


class ImproveHint(BaseModel):
    factor: str
    change: str
    best_score: float


class RecommendationResponse(BaseModel):
    results: list[CropResult] = Field(min_length=0, max_length=3)
    rules_version: str
    no_strong_match: bool
    improve: list[ImproveHint]
    ml_used: bool = False
