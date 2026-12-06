import json
import re
from pathlib import Path
from typing import Literal

FieldName = Literal["soil", "season", "rain", "water"]
DATA_DIR = Path(__file__).parents[1] / "data" / "synonyms"
FIELDS = ("soil", "season", "rain", "water")
SCRIPT_SOIL_ALIASES = {
    "kn-IN": ("ಬ್ಲ್ಯಾಕ್ ಸಾಯಿಲ್", "ಸಾಯಿಲ್"),
    "hi-IN": ("काली सॉइल", "सॉइल"),
    "ta-IN": ("கருப்பு சாயில்", "சாயில்"),
    "te-IN": ("బ్లాక్ సాయిల్", "సాయిల్"),
    "ml-IN": ("ബ്ലാക്ക് സോയിൽ", "സോയിൽ"),
    "mr-IN": ("काळी सॉइल", "सॉइल"),
    "bn-IN": ("ব্ল্যাক সয়েল", "সয়েল"),
}


def _load_synonyms(lang: str) -> dict:
    path = DATA_DIR / f"{lang}.json"
    fallback = DATA_DIR / "en-IN.json"
    return json.loads((path if path.exists() else fallback).read_text(encoding="utf-8"))


def _normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text.casefold().strip())


def match_transcript(transcript: str, lang: str, expected_field: str | None = None) -> dict | None:
    normalized = _normalize(transcript)
    synonyms = _load_synonyms(lang)
    if expected_field in (None, "soil"):
        for phrase in SCRIPT_SOIL_ALIASES.get(lang, ()):
            if _normalize(phrase) in normalized:
                return {"field": "soil", "value": "black"}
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
