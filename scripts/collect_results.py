"""Run Phase 8A verification with explicit process/tool status handling."""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
FRONTEND = ROOT / "frontend"
REPORT = ROOT / "docs" / "TEST_RESULTS.md"


def tool(name: str) -> str | None:
    candidates = [name]
    if os.name == "nt":
        candidates = [f"{name}.cmd", f"{name}.exe", name]
    return next((shutil.which(candidate) for candidate in candidates if shutil.which(candidate)), None)


def load_backend_env() -> dict[str, str]:
    env = os.environ.copy()
    path = BACKEND / ".env"
    if not path.exists():
        return env
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            key, value = line.split("=", 1)
            env[key.strip()] = value.strip().strip('"')
    return env


def key_summary(env: dict[str, str]) -> str:
    names = ("SARVAM_API_KEY", "GNANI_API_KEY", "GEMINI_API_KEY", "DATA_GOV_IN_API_KEY")
    return ", ".join(f"{name}={'set' if env.get(name) else 'missing'}" for name in names)


def version(executable: str | None) -> str:
    if not executable:
        return "missing"
    result = subprocess.run([executable, "--version"], capture_output=True, text=True)
    return result.stdout.strip() or result.stderr.strip() or "unknown"


def run(
    label: str,
    command: list[str],
    cwd: Path,
    env: dict[str, str] | None = None,
    timeout_seconds: int = 60,
) -> str:
    try:
        result = subprocess.run(
            command, cwd=cwd, text=True, encoding="utf-8", errors="replace",
            capture_output=True, env=env, timeout=timeout_seconds
        )
    except subprocess.TimeoutExpired:
        return f"### {label}\n\n- Status: **BLOCKED**\n- Reason: command exceeded {timeout_seconds} seconds; likely network/tool service unavailable\n- Command: `{ ' '.join(command) }`\n"
    except FileNotFoundError:
        executable = command[0]
        install = "corepack enable; npm i -g pnpm" if executable == "pnpm" else f"install {executable}"
        return f"### {label}\n\n- Status: **BLOCKED**\n- Reason: `{executable} not installed`\n- Install: `{install}`\n"
    output = (result.stdout + result.stderr).strip()
    for key, value in (env or {}).items():
        if value and (key.endswith("_KEY") or key.endswith("_TOKEN")):
            output = output.replace(value, "[REDACTED]")
    status = "PASS" if result.returncode == 0 else "FAIL"
    blocked_markers = ("not recognized", "not found", "ENOTFOUND", "Failed to upgrade `pip`", "advisory-service")
    if result.returncode != 0 and any(marker.lower() in output.lower() for marker in blocked_markers):
        status = "BLOCKED"
    if result.returncode == 0 and label.startswith("Live") and "skipped" in output.lower():
        status = "PARTIAL"
    return f"### {label}\n\n- Status: **{status}**\n- Command: `{ ' '.join(command) }`\n\n```text\n{output[-9000:]}\n```\n"


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def wait_health(port: int, path: str = "/health") -> bool:
    for _ in range(40):
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=1) as response:
                if response.status < 400:
                    return True
        except Exception:
            time.sleep(0.25)
    return False


def main() -> None:
    sections: list[str] = []
    env = load_backend_env()
    python = sys.executable
    node = tool("node")
    pnpm = tool("pnpm")
    sections.append(
        f"## Environment\n\n- Python: `{python}`\n- Node: `{version(node)}`\n- pnpm: `{version(pnpm)}`\n- Keys: {key_summary(env)}\n"
        "- Live budgets: Open-Meteo 25, Sarvam 60, Gnani 60, Sarvam Translate 60\n"
    )
    if sys.prefix == getattr(sys, "base_prefix", sys.prefix):
        sections.append("- **WARNING:** Python is not running inside a virtual environment; user site-packages may be used.\n")

    sections.append(run("Backend pytest", [python, "-m", "pytest", "-m", "not live", "-q"], BACKEND, env, 180))
    sections.append(run("Backend Ruff", [python, "-m", "ruff", "check", "app", "tests"], BACKEND, env))
    sections.append(run("Backend Ruff format", [python, "-m", "ruff", "format", "--check", "app", "tests"], BACKEND, env))
    sections.append(run("pip-audit (direct pinned dependencies only)", [python, "-m", "pip_audit", "-r", "requirements.txt", "--no-deps", "--disable-pip"], BACKEND, env, 180))

    port = free_port()
    env["LIVE_API_BASE_URL"] = f"http://127.0.0.1:{port}"
    backend_process = subprocess.Popen(
        [python, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=BACKEND,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.STDOUT,
        text=True,
    )
    try:
        if wait_health(port):
            sections.append(run("Live pytest", [python, "-m", "pytest", "-m", "live", "-q", "-rs"], BACKEND, env, 1200))
        else:
            sections.append("### Live pytest\n\n- Status: **BLOCKED**\n- Reason: backend did not become healthy\n")
    finally:
        backend_process.terminate()
        backend_process.wait(timeout=10)

    labels = ("pnpm audit", "Frontend TypeScript", "Frontend Vitest", "Frontend build", "Playwright Chromium", "Playwright WebKit", "Playwright Firefox", "Lighthouse")
    if not pnpm:
        sections.extend(
            f"### {label}\n\n- Status: **BLOCKED**\n- Reason: `pnpm not installed`\n- Install: `corepack enable` or `npm i -g pnpm`\n"
            for label in labels
        )
    else:
        sections.append(run("pnpm audit", [pnpm, "audit", "--audit-level", "high"], FRONTEND, env, 15))
        sections.append(run("Frontend TypeScript", [pnpm, "exec", "tsc", "--noEmit"], FRONTEND, env))
        sections.append(run("Frontend Vitest", [pnpm, "test"], FRONTEND, env))
        sections.append(run("Frontend build", [pnpm, "build"], FRONTEND, env))
        preview_port = free_port()
        preview_env = {**env, "PLAYWRIGHT_EXTERNAL_SERVER": "1", "PLAYWRIGHT_BASE_URL": f"http://127.0.0.1:{preview_port}"}
        preview = subprocess.Popen(
            [pnpm, "preview", "--host", "127.0.0.1", "--port", str(preview_port)],
            cwd=FRONTEND,
            env=preview_env,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.STDOUT,
            text=True,
        )
        try:
            if wait_health(preview_port, "/"):
                for browser in ("chromium", "webkit", "firefox"):
                    sections.append(run(f"Playwright {browser} (existing limited suite)", [pnpm, "exec", "playwright", "test", f"--project={browser}", "--workers=1"], FRONTEND, preview_env, 1800))
                lighthouse_dir = ROOT / "docs" / "lighthouse"
                lighthouse_dir.mkdir(parents=True, exist_ok=True)
                sections.append(run("Lighthouse initial route only", [pnpm, "exec", "lighthouse", f"http://127.0.0.1:{preview_port}/", "--chrome-flags=--headless", "--form-factor=mobile", "--output=json", f"--output-path={lighthouse_dir / 'initial.json'}"], FRONTEND, preview_env, 180))
                sections.append("### Lighthouse interactive screens\n\n- Status: **BLOCKED**\n- Reason: home, question, results and settings require stateful navigation; initial-route audit does not verify them.\n")
            else:
                sections.append("### Playwright/Lighthouse\n\n- Status: **BLOCKED**\n- Reason: vite preview did not become healthy\n")
        finally:
            preview.terminate()
            preview.wait(timeout=10)

    report = "# Verification results\n\nGenerated by `scripts/collect_results.py`. A required check is ready only when its section is PASS.\n\n"
    report += "\n".join(sections)
    report += "\n## Overall status\n\n**NOT READY** if any required section is BLOCKED, FAIL, or PARTIAL.\n"
    report += "\n## Action needed from user\n\n"
    for name in ("SARVAM_API_KEY", "GNANI_API_KEY"):
        if not env.get(name):
            report += f"- Set `{name}` in `backend/.env` and rerun `scripts/verify_windows.ps1`.\n"
    fixture = BACKEND / "tests" / "fixtures" / "soil_card.jpg"
    if not fixture.exists():
        report += "- Add a genuine image at `backend/tests/fixtures/soil_card.jpg` and rerun `scripts/verify_windows.ps1`.\n"
    report += "\n## Count interpretation\n\nHistorical `58 passed` predates the readiness/security/model tests. `60 passed` included the first additions; the current count reflects the current test tree.\n"
    REPORT.write_text(report, encoding="utf-8")


if __name__ == "__main__":
    main()
