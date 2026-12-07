"""Scan tracked working files and Git patches without printing secret values."""

from __future__ import annotations

import re
import subprocess

from collect_results import ROOT, load_backend_env

PATTERNS = {
    "provider-key-pattern": re.compile(rb"(?:gsk_|vach_|sk_)[A-Za-z0-9_-]{20,}"),
    "google-key-pattern": re.compile(rb"AIza[A-Za-z0-9_-]{25,}"),
}
MEDIA = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".wav", ".mp3", ".ogg", ".webm", ".zip"}


def findings(content: bytes, credentials: dict[str, str]) -> set[str]:
    labels = {label for label, pattern in PATTERNS.items() if pattern.search(content)}
    labels.update(
        name
        for name, value in credentials.items()
        if value and name.endswith(("_KEY", "_TOKEN")) and value.encode() in content
    )
    return labels


def git(*arguments: str) -> bytes:
    return subprocess.check_output(["git", *arguments], cwd=ROOT, stderr=subprocess.DEVNULL)


def main() -> int:
    credentials = load_backend_env()
    problems = []
    for name in git("ls-files", "-z").decode().split("\0"):
        if not name:
            continue
        path = ROOT / name
        if path.suffix.lower() in MEDIA or path.name == ".env":
            problems.append(f"Forbidden tracked file: {name}")
        if path.is_file() and findings(path.read_bytes(), credentials):
            problems.append(f"Potential secret in tracked working file: {name}")
    history_labels = findings(git("log", "--all", "-p", "--no-ext-diff"), credentials)
    if history_labels:
        problems.append("Potential secret in Git history; inspect locally without sharing values")
    print(
        "\n".join(problems)
        if problems
        else "PASS: tracked files and Git history scanned; no secret/media findings"
    )
    return int(bool(problems))


if __name__ == "__main__":
    raise SystemExit(main())
