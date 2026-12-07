import importlib.util
import subprocess
from pathlib import Path


def collector():
    path = Path(__file__).parents[2] / "scripts" / "collect_results.py"
    spec = importlib.util.spec_from_file_location("collector", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.publish = lambda: None
    return module


def test_failed_live_run_with_skips_remains_fail(monkeypatch, tmp_path):
    module = collector()
    monkeypatch.setattr(
        module.subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 1, "1 failed, 1 skipped", ""),
    )
    assert "**FAIL**" in module.run("Live pytest", ["python"], tmp_path)


def test_successful_live_run_with_skips_is_partial(monkeypatch, tmp_path):
    module = collector()
    monkeypatch.setattr(
        module.subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 0, "1 passed, 1 skipped", ""),
    )
    assert "**PARTIAL**" in module.run("Live pytest", ["python"], tmp_path)


def test_command_output_redacts_credentials(monkeypatch, tmp_path):
    module = collector()
    secret = "test-only-credential"
    monkeypatch.setattr(
        module.subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 1, secret, ""),
    )
    output = module.run("example", ["python"], tmp_path, {"SARVAM_API_KEY": secret})
    assert secret not in output
    assert "[REDACTED]" in output


def test_missing_command_is_persisted(monkeypatch, tmp_path):
    module = collector()

    def missing(*args, **kwargs):
        raise FileNotFoundError

    monkeypatch.setattr(module.subprocess, "run", missing)
    result = module.run("missing", ["pnpm"], tmp_path)
    assert "**BLOCKED**" in result
    assert module.SECTIONS == [result]


def test_assertion_not_found_is_failure_not_missing_tool(monkeypatch, tmp_path):
    module = collector()
    monkeypatch.setattr(
        module.subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 1, "button not found", ""),
    )
    assert "**FAIL**" in module.run("Playwright", ["pnpm"], tmp_path)


def test_filtered_browser_success_is_not_full_acceptance(monkeypatch, tmp_path):
    module = collector()
    monkeypatch.setattr(
        module.subprocess,
        "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 0, "2 passed", ""),
    )
    result = module.run("Playwright chromium (filtered diagnostic)", ["pnpm"], tmp_path)
    assert "**PARTIAL**" in result


def test_saved_api_url_cannot_bypass_collector_proxy():
    module = collector()
    original = {"VITE_API_URL": "http://localhost:8000", "SARVAM_API_KEY": "test-only"}
    result = module.verification_environment(original, "http://127.0.0.1:54321")
    assert result["VITE_API_URL"] == ""
    assert result["LIVE_API_BASE_URL"] == "http://127.0.0.1:54321"
    assert result["SARVAM_API_KEY"] == "test-only"
    assert original["VITE_API_URL"] == "http://localhost:8000"
