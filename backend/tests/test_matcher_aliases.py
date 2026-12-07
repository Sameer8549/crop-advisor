from app.services.matcher import match_transcript


def test_hindi_code_mixed_black_soil_has_explicit_color():
    assert match_transcript("ब्लैक सोइल", "hi-IN", "soil") == {"field": "soil", "value": "black"}


def test_generic_soil_word_does_not_force_black_soil():
    assert match_transcript("सॉइल", "hi-IN", "soil") is None
