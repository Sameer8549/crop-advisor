from fastapi.testclient import TestClient

from app.main import app


def test_ready_reports_required_components():
    body = TestClient(app).get("/ready").json()
    assert set(body["checks"]) == {"rules", "model", "db"}
    assert body["status"] in {"ready", "not_ready"}


def test_security_headers_are_present():
    response = TestClient(app).get("/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
