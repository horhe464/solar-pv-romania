param(
    [switch]$RebuildFrontend
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$SolarEnv = "C:\Users\gblid\miniforge3\envs\solar"
$PythonExe = Join-Path $SolarEnv "python.exe"
$NpmCmd = Join-Path $SolarEnv "npm.cmd"

$env:PATH = "$SolarEnv;$SolarEnv\Library\bin;$SolarEnv\Scripts;$env:PATH"

Set-Location $ProjectRoot

if ($RebuildFrontend -or -not (Test-Path "$ProjectRoot\frontend\dist\index.html")) {
    Write-Host "[1/2] Compilare frontend React + MapLibre GL..." -ForegroundColor Green
    Push-Location "$ProjectRoot\frontend"
    if (-not (Test-Path "node_modules")) {
        & $NpmCmd install
    }
    & $NpmCmd run build
    Pop-Location
}

Write-Host "[2/2] Pornire server FastAPI + SPA pe http://127.0.0.1:7860 ..." -ForegroundColor Green
& $PythonExe -m uvicorn backend.main:app --host 127.0.0.1 --port 7860
