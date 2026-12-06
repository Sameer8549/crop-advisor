import importlib.util
import subprocess
from pathlib import Path


def collector():
    path = Path(__file__).parents[2] / "scripts" / "collect_results.py"
    spec = importlib.util.spec_from_file_location("collector", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_failed_live_run_with_skips_remains_fail(monkeypatch, tmp_path):
    module = collector()
    monkeypatch.setattr(
        module.subprocess, "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 1, "1 failed, 1 skipped", ""),
    )
    assert "**FAIL**" in module.run("Live pytest", ["python"], tmp_path)


def test_successful_live_run_with_skips_is_partial(monkeypatch, tmp_path):
    module = collector()
    monkeypatch.setattr(
        module.subprocess, "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 0, "1 passed, 1 skipped", ""),
    )
    assert "**PARTIAL**" in module.run("Live pytest", ["python"], tmp_path)


def test_command_output_redacts_credentials(monkeypatch, tmp_path):
    module = collector()
    secret = "test-only-credential"
    monkeypatch.setattr(
        module.subprocess, "run",
        lambda *args, **kwargs: subprocess.CompletedProcess(args, 1, secret, ""),
    )
    output = module.run("example", ["python"], tmp_path, {"SARVAM_API_KEY": secret})
    assert secret not in output
    assert "[REDACTED]" in output
