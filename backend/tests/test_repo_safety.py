from pathlib import Path


def test_repo_scripts_do_not_delete_environment_or_lockfiles():
    root = Path(__file__).parents[2]
    files = [*root.glob("scripts/**/*"), root / "frontend" / "package.json"]
    forbidden = ("Remove-Item", "rm -rf", "rmdir /s", "del /s", "git clean", "pnpm-lock.yaml")
    for path in files:
        if path.is_file() and path.suffix in {".ps1", ".py", ".json", ".mjs", ".ts"}:
            text = path.read_text(encoding="utf-8")
            assert not any(token in text for token in forbidden), f"destructive token in {path}"
