import os

from app.config import get_settings


def pytest_make_parametrize_id(config, val, argname):
    if isinstance(val, bytes):
        return f"{argname}-{len(val)}-bytes"
    return None


def pytest_terminal_summary(terminalreporter):
    settings = get_settings()
    providers = {
        "open_meteo": settings.live_budget_open_meteo,
        "sarvam": settings.live_budget_sarvam,
        "gnani": settings.live_budget_gnani,
        "sarvam_translate": settings.live_budget_sarvam_translate,
    }
    used = {
        provider: int(os.environ.get(f"_CROP_ADVISOR_LIVE_{provider.upper()}_CALLS", "0"))
        for provider in providers
    }
    if any(used.values()):
        terminalreporter.write_sep("-", "Live budget reservations (used/limit)")
        for provider, limit in providers.items():
            terminalreporter.write_line(f"{provider}: {used[provider]}/{limit}")
