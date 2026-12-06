from fastapi import APIRouter

from app.config import get_settings
from app.services.crops import load_crops, load_languages, load_reasons, model_status
from app.services.feedback import _connect

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/ready")
def ready() -> dict[str, object]:
    settings = get_settings()
    checks: dict[str, bool] = {}
    try:
        checks["rules"] = bool(load_crops() and load_reasons() and load_languages())
    except Exception:
        checks["rules"] = False
    try:
        model_path = __import__("pathlib").Path(__file__).parents[1] / "data" / "model.joblib"
        compatible, _ = model_status()
        checks["model"] = compatible and model_path.exists()
    except Exception:
        checks["model"] = False
    try:
        with _connect(settings.db_path):
            checks["db"] = True
    except Exception:
        checks["db"] = False
    return {"status": "ready" if all(checks.values()) else "not_ready", "checks": checks}
