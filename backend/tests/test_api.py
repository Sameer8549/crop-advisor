from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_recommend_response_shape():
    response = client.post(
        "/recommend",
        json={"soil": "black", "season": "kharif", "rain": "medium", "water": "rainfed"},
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "results",
        "rules_version",
        "no_strong_match",
        "improve",
        "ml_used",
        "excluded",
    }
    assert set(body["results"][0]) == {
        "name",
        "local",
        "tone",
        "score",
        "fit",
        "reason",
        "facts",
        "why",
        "warning",
        "sowing",
        "water",
        "duration",
        "risk",
        "ml_agreement",
    }


def test_readable_validation_error():
    response = client.post(
        "/recommend",
        json={"soil": "unknown", "season": "kharif", "rain": "medium", "water": "rainfed"},
    )
    assert response.status_code == 422
    assert response.json()["detail"] == "Please check the submitted field values."


def test_unknown_language_falls_back_to_english():
    response = client.post(
        "/recommend",
        json={
            "soil": "black",
            "season": "kharif",
            "rain": "medium",
            "water": "rainfed",
            "lang": "xx-IN",
        },
    )
    assert response.status_code == 200
    local = response.json()["results"][0]["local"]
    assert "en" in local
    assert "xx-IN" not in local


def test_recommend_includes_blocking_reason_for_other_crops():
    response = client.post(
        "/recommend",
        json={"soil": "black", "season": "kharif", "rain": "low", "water": "rainfed"},
    )
    assert response.status_code == 200
    excluded = response.json()["excluded"]
    assert excluded
    assert {item["blocking_factor"] for item in excluded} <= {"soil", "season", "rain", "water"}
    assert all(item["reason"] for item in excluded)
