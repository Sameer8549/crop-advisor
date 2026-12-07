import pytest

from app.services.matcher import match_transcript


def test_hindi_code_mixed_black_soil_has_explicit_color():
    assert match_transcript("ब्लैक सोइल", "hi-IN", "soil") == {"field": "soil", "value": "black"}


def test_generic_soil_word_does_not_force_black_soil():
    assert match_transcript("सॉइल", "hi-IN", "soil") is None


@pytest.mark.parametrize("language", ["ta-IN", "kn-IN", "hi-IN", "te-IN"])
def test_english_code_mixed_soil_is_available_in_local_synonyms(language):
    assert match_transcript("black soil", language, "soil") == {"field": "soil", "value": "black"}


@pytest.mark.parametrize("phrase,language", [("பிளாக் சாயில்", "ta-IN"), ("ब्लॅक सॉइल", "mr-IN")])
def test_color_specific_transliterations(phrase, language):
    assert match_transcript(phrase, language, "soil") == {"field": "soil", "value": "black"}
