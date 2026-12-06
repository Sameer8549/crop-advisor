$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
Set-Location $repoRoot
$activate = Join-Path $repoRoot 'backend\.venv\Scripts\Activate.ps1'
if (-not (Test-Path $activate)) { throw 'backend/.venv is missing. Run scripts/setup_windows.ps1 first.' }
& $activate
python scripts/collect_results.py
