@echo off
setlocal enabledelayedexpansion
title IRONBOUND: PROTOCOL ZERO — Valve SteamPipe Depot Uploader

echo ============================================================================
echo   IRONBOUND: PROTOCOL ZERO (v2.0.0) ^| STEAMPIPE DEPOT UPLOADER
echo ============================================================================
echo.

set "SCRIPT_DIR=%~dp0"
set "PROJECT_ROOT=%SCRIPT_DIR%.."
set "BUILD_DIR=%PROJECT_ROOT%\dist\win-unpacked"

if not exist "%BUILD_DIR%\IronboundProtocolZero.exe" (
    echo [ERROR] Unpacked Windows Steam build not found at:
    echo         %BUILD_DIR%\IronboundProtocolZero.exe
    echo.
    echo Run the following commands from the project root first:
    echo   npm install
    echo   npm run build:steam
    echo.
    pause
    exit /b 1
)

if "%STEAMCMD_PATH%"=="" set "STEAMCMD_PATH=steamcmd.exe"
where %STEAMCMD_PATH% >nul 2>nul
if %ERRORLEVEL% neq 0 (
    if not exist "%STEAMCMD_PATH%" (
        echo [ERROR] steamcmd.exe not found on PATH or STEAMCMD_PATH.
        echo Download Steamworks SDK from https://partner.steamgames.com/ and add
        echo tools\ContentBuilder\builder\steamcmd.exe to your PATH or set STEAMCMD_PATH.
        echo.
        pause
        exit /b 1
    )
)

if "%STEAM_USER%"=="" set /p STEAM_USER="Enter Steamworks Partner Build Account Username: "
if "%APP_ID%"=="" set /p APP_ID="Enter Your Steam AppID (e.g. 3140900): "
if "%DEPOT_ID%"=="" set /p DEPOT_ID="Enter Your Windows Depot ID (usually AppID + 1): "

if "%STEAM_USER%"=="" (
    echo [ERROR] STEAM_USER is required.
    exit /b 1
)
if "%APP_ID%"=="" (
    echo [ERROR] APP_ID is required.
    exit /b 1
)
if "%DEPOT_ID%"=="" (
    echo [ERROR] DEPOT_ID is required.
    exit /b 1
)

set "TMP_DIR=%SCRIPT_DIR%tmp_build"
if not exist "%TMP_DIR%" mkdir "%TMP_DIR%"
if not exist "%SCRIPT_DIR%output" mkdir "%SCRIPT_DIR%output"

echo.
echo [1/3] Generating patched SteamPipe VDF manifests for AppID %APP_ID% / Depot %DEPOT_ID%...

powershell -NoProfile -Command ^
  "$appVdf = Get-Content -Raw '%SCRIPT_DIR%app_build_ironbound.vdf';" ^
  "$appVdf = $appVdf.Replace('<YOUR_STEAM_APP_ID>', '%APP_ID%').Replace('<YOUR_WINDOWS_DEPOT_ID>', '%DEPOT_ID%').Replace('\"./output\"', '\"../output\"').Replace('\"..\"', '\"../..\"');" ^
  "Set-Content -Path '%TMP_DIR%\app_build_ironbound.vdf' -Value $appVdf -Encoding UTF8;" ^
  "$depVdf = Get-Content -Raw '%SCRIPT_DIR%depot_build_windows.vdf';" ^
  "$depVdf = $depVdf.Replace('<YOUR_WINDOWS_DEPOT_ID>', '%DEPOT_ID%');" ^
  "Set-Content -Path '%TMP_DIR%\depot_build_windows.vdf' -Value $depVdf -Encoding UTF8;"

if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to patch VDF templates.
    exit /b 1
)

echo [2/3] Launching SteamCMD (enter Steam Guard code if prompted)...
"%STEAMCMD_PATH%" +login "%STEAM_USER%" +run_app_build "%TMP_DIR%\app_build_ironbound.vdf" +quit
set "UPLOAD_EXIT=%ERRORLEVEL%"

echo [3/3] Cleaning up temporary VDF files...
rmdir /s /q "%TMP_DIR%" >nul 2>nul

if %UPLOAD_EXIT% neq 0 (
    echo.
    echo [ERROR] SteamPipe upload exited with code %UPLOAD_EXIT%. Inspect steam_pipe\output\ logs.
    pause
    exit /b %UPLOAD_EXIT%
)

echo.
echo [SUCCESS] IRONBOUND: PROTOCOL ZERO v2.0.0 uploaded to SteamPipe!
echo Verify the live build in Steamworks Partner -> SteamPipe -> Builds.
pause
endlocal
