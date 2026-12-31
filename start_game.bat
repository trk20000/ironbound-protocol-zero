@echo off
setlocal
title IRONBOUND: PROTOCOL ZERO — 60Hz Tactical Game Server ^& Launcher

echo ============================================================================
echo   IRONBOUND: PROTOCOL ZERO  ^|  PC / STEAM PLAYABLE BUILD (v1.0.0)
echo   "Four Squads. One Shattered Orbital Ring. Outthink. Outgun. Outlast."
echo ============================================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Node.js v20+ is required to run the Ironbound 60Hz Game Server.
    echo Please install Node.js from https://nodejs.org/ and retry.
    pause
    exit /b 1
)

if "%PORT%"=="" set PORT=4173

echo [A.E.G.I.S.] Starting 60Hz Multiplayer, Steamworks ^& Gemini Live v1beta Server...
echo [UPLINK]     Game Client URL: http://localhost:%PORT%/game/index.html
echo [SHOWCASE]   Brand Showcase:  http://localhost:%PORT%/showcase/index.html
echo.

start "" "http://localhost:%PORT%/game/index.html"
node "%~dp0server\index.mjs"
endlocal
