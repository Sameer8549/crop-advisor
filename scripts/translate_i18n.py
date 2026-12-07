"""Translate the English UI and agronomy strings with Sarvam Translate.

Run only with SARVAM_API_KEY set. The provider call is deliberately isolated so
tests can exercise placeholder protection and caching without any network call.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
I18N_DIR = ROOT / "frontend" / "src" / "i18n"
CACHE_PATH = ROOT / ".cache" / "i18n-translations.json"
PLACEHOLDER = re.compile(r"\{[^{}]+\}")


def protect_placeholders(text: str) -> tuple[str, list[str]]:
    placeholders = PLACEHOLDER.findall(text)
    protected = text
    for index, placeholder in enumerate(placeholders):
        protected = protected.replace(placeholder, f"__PLACEHOLDER_{index}__", 1)
    return protected, placeholders


def restore_placeholders(text: str, placeholders: list[str]) -> str:
    for index, placeholder in enumerate(placeholders):
        text = text.replace(f"__PLACEHOLDER_{index}__", placeholder)
    return text


def translate_text(client: Any, text: str, target: str) -> str:
    protected, placeholders = protect_placeholders(text)
    key = hashlib.sha256(f"en-IN|{target}|{protected}".encode()).hexdigest()
    cache = json.loads(CACHE_PATH.read_text(encoding="utf-8")) if CACHE_PATH.exists() else {}
    if key not in cache:
        response = client.text.translate(
            input=protected,
            source_language_code="en-IN",
            target_language_code=target,
            model="sarvam-translate:v1",
            request_options={"timeout_in_seconds": 10, "max_retries": 0},
        )
        cache[key] = response.translated_text
        CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
        CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    translated = restore_placeholders(cache[key], placeholders)
    if any(placeholder not in translated for placeholder in placeholders):
        raise ValueError(f"Provider dropped a placeholder for {target}: {text}")
    return translated


def translate_tree(client: Any, value: Any, target: str) -> Any:
    if isinstance(value, str):
        return translate_text(client, value, target) if value else value
    if isinstance(value, list):
        return [translate_tree(client, item, target) for item in value]
    if isinstance(value, dict):
        return {key: translate_tree(client, item, target) for key, item in value.items() if key != "_meta"}
    return value


def main() -> None:
    api_key = os.environ.get("SARVAM_API_KEY")
    if not api_key:
        print("SARVAM_API_KEY is not set; translation was not run.")
        return
    from sarvamai import SarvamAI

    client = SarvamAI(api_subscription_key=api_key)
    source = json.loads((I18N_DIR / "en.json").read_text(encoding="utf-8"))
    language_files = sorted(I18N_DIR.glob("*.json"))
    for path in language_files:
        if path.name in {"en.json", "languages.json"}:
            continue
        current = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(current, dict) and current.get("_meta", {}).get("reviewed") is True:
            continue
        target = path.stem
        translated = translate_tree(client, source, target)
        translated["_meta"] = {"machine_translated": True, "reviewed": False}
        path.write_text(json.dumps(translated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
