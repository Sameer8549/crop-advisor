import json
import re
from pathlib import Path

ROOT = Path(__file__).parents[2]
I18N = ROOT / "frontend" / "src" / "i18n"
PLACEHOLDER = re.compile(r"\{[^{}]+\}")


def flatten(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for item in value:
            yield from flatten(item)
    elif isinstance(value, dict):
        for key, item in value.items():
            if key != "_meta":
                yield from flatten(item)


def test_language_catalog_has_22_languages_plus_english():
    languages = json.loads((ROOT / "backend/app/data/languages.json").read_text(encoding="utf-8"))
    assert len(languages) == 23
    assert {language["code"] for language in languages} >= {"en-IN", "kn-IN", "hi-IN"}


def test_ui_catalogs_have_no_empty_strings_and_preserve_placeholders():
    english = json.loads((I18N / "en.json").read_text(encoding="utf-8"))
    english_strings = list(flatten(english))
    assert all(value.strip() for value in english_strings)
    for code in ("en", "kn", "hi", "ta", "te"):
        path = I18N / f"{code}.json"
        data = json.loads(path.read_text(encoding="utf-8"))
        assert data["copy"].keys() == english["copy"].keys()
        assert data["questions"].keys() == english["questions"].keys()
        assert len(list(flatten(data))) == len(english_strings)
        assert all(value.strip() for value in flatten(data))
        assert all(
            PLACEHOLDER.findall(value) == PLACEHOLDER.findall(english_strings[index])
            for index, value in enumerate(flatten(data))
        )
