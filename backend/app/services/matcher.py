import json
import re
from pathlib import Path
from typing import Literal

FieldName = Literal["soil", "season", "rain", "water"]
DATA_DIR = Path(__file__).parents[1] / "data" / "synonyms"
FIELDS = ("soil", "season", "rain", "water")


def _load_synonyms(lang: str) -> dict:
    path = DATA_DIR / f"{lang}.json"
    fallback = DATA_DIR / "en-IN.json"
    return json.loads((path if path.exists() else fallback).read_text(encoding="utf-8"))


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.casefold().strip())


def match_transcript(transcript: str, lang: str, expected_field: str | None = None) -> dict | None:
    normalized = _normalize(transcript)
    synonyms = _load_synonyms(lang)
    fields = [expected_field] if expected_field in FIELDS else FIELDS
    candidates = []
    for field in fields:
        for value, phrases in synonyms[field].items():
            for phrase in phrases:
                phrase_normalized = _normalize(phrase)
                if phrase_normalized and phrase_normalized in normalized:
                    candidates.append((len(phrase_normalized), field, value))
    if not candidates:
        return None
    _, field, value = max(candidates)
    return {"field": field, "value": value}
