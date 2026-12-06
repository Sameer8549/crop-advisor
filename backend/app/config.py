from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    frontend_origin: str = "http://localhost:5173"
    db_path: str = "./data/crop-advisor.sqlite3"
    request_max_bytes: int = Field(default=64_000, ge=1_024)
    rate_limit_requests: int = Field(default=60, ge=1)
    rate_limit_window_seconds: int = Field(default=60, ge=1)
    rules_version: str = "rules-v1"
    soil_weight: float = 0.35
    season_weight: float = 0.30
    rain_weight: float = 0.20
    water_weight: float = 0.15
    voice_cache_dir: str = "./backend/.cache/voice"
    outlook_cache_hours: int = Field(default=24, ge=1)
    live_test_budget: int = Field(default=3, ge=1, le=100)


@lru_cache
def get_settings() -> Settings:
    return Settings()
