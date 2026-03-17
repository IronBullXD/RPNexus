@echo off
REM Roleplay Nexus Launcher
REM This script starts the Vite development server

echo.
echo ==========================================
echo   Roleplay Nexus - Development Launcher
echo ==========================================
echo.

REM Check if Node.js is installed
where node >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

REM Check if dependencies are installed
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    if %ERRORLEVEL% neq 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
)

echo Starting development server...
echo.
echo Press Ctrl+C to stop the server
echo.

REM Start the development server
call npm run dev

pause
