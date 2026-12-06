"""Pre-render static prompts when provider credentials are available."""

from __future__ import annotations

import os

from app.services.tts import speak

PROMPTS = [
    "What kind of soil is in your field?",
    "Which season are you planting for?",
    "How much rain will your field get?",
    "What water can your field use?",
    "Continue",
    "Review answers",
    "Listen to question",
    "Answer by voice",
]
LANGUAGES = ["en-IN", "hi-IN", "kn-IN", "ta-IN", "te-IN"]


def main() -> None:
    if not os.environ.get("SARVAM_API_KEY") and not os.environ.get("GNANI_API_KEY"):
        print("No voice provider key is set; audio was not generated.")
        return
    for lang in LANGUAGES:
        for prompt in PROMPTS:
            result = speak(prompt, lang)
            if hasattr(result, "audio"):
                print(f"Generated {lang}: {prompt[:30]}")


if __name__ == "__main__":
    main()
