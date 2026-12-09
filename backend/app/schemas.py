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
    lang: str = "en-IN"
    soil_card: "SoilCard | None" = None


class SoilCard(BaseModel):
    model_config = ConfigDict(extra="forbid")

    n: float = Field(ge=0)
    p: float = Field(ge=0)
    k: float = Field(ge=0)
    ph: float = Field(ge=0, le=14)


class SoilCardConfidence(BaseModel):
    overall: float = Field(ge=0, le=1)
    uncertain: list[str]


class SoilCardParseResult(BaseModel):
    n: float | None = Field(default=None, ge=0)
    p: float | None = Field(default=None, ge=0)
    k: float | None = Field(default=None, ge=0)
    ph: float | None = Field(default=None, ge=3, le=10)
    confidence: SoilCardConfidence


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
    ml_agreement: float = 0.0


class ImproveHint(BaseModel):
    option: str | None = None
    factor: str
    change: str
    best_score: float


class ExcludedCrop(BaseModel):
    name: str
    reason: str
    blocking_factor: str


class RecommendationResponse(BaseModel):
    results: list[CropResult] = Field(min_length=0, max_length=3)
    rules_version: str
    no_strong_match: bool
    improve: list[ImproveHint]
    ml_used: bool = False
    excluded: list[ExcludedCrop] = Field(default_factory=list)
