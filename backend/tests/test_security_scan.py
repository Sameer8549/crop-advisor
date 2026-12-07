import importlib.util
from pathlib import Path


def scanner(monkeypatch):
    directory = Path(__file__).parents[2] / "scripts"
    monkeypatch.syspath_prepend(str(directory))
    spec = importlib.util.spec_from_file_location("security_scan", directory / "security_scan.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_scanner_reports_names_without_secret_values(monkeypatch):
    module = scanner(monkeypatch)
    secret = "test-only-local-credential"
    result = module.findings(secret.encode(), {"SARVAM_API_KEY": secret})
    assert result == {"SARVAM_API_KEY"}
    assert secret not in repr(result)


def test_scanner_detects_provider_patterns_without_env(monkeypatch):
    module = scanner(monkeypatch)
    candidate = ("gsk" + "_" + "a" * 36).encode()
    assert module.findings(candidate, {}) == {"provider-key-pattern"}
    assert module.findings(b"no credential here", {}) == set()
