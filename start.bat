@echo off
REM CyberWatch Startup Script for Windows

echo =========================================
echo    CyberWatch - System Monitor Dashboard
echo =========================================
echo.

set PROJECT_ROOT=%~dp0
set BACKEND_DIR=%PROJECT_ROOT%backend
set FRONTEND_DIR=%PROJECT_ROOT%frontend
set PYTHON=%BACKEND_DIR%\venv\Scripts\python.exe
set UVICORN=%BACKEND_DIR%\venv\Scripts\uvicorn.exe

REM Check if Python venv exists
if not exist "%PYTHON%" (
    echo ERROR: Python virtual environment not found at %PYTHON%
    echo Run: cd backend ^& python -m venv venv ^& .\venv\Scripts\pip install -r requirements.txt
    pause
    exit /b 1
)

REM Check if node is in PATH
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo Node.js not found in PATH, trying common locations...
    if exist "C:\Program Files\nodejs\node.exe" (
        set PATH=C:\Program Files\nodejs;%PATH%
    ) else if exist "C:\Program Files\nodejs\node" (
        set PATH=C:\Program Files\nodejs;%PATH%
    ) else (
        echo ERROR: Node.js not found. Please install Node.js and add to PATH.
        pause
        exit /b 1
    )
)

where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: npm not found
    pause
    exit /b 1
)

echo Dependencies OK
echo.

echo Starting backend server on http://localhost:8000...
cd /d "%BACKEND_DIR%"
start "CyberWatch Backend" cmd /k "%PYTHON%" -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

REM Give backend time to start
timeout /t 3 /nobreak >nul

echo Starting frontend dev server on http://localhost:5173...
cd /d "%FRONTEND_DIR%"
start "CyberWatch Frontend" cmd /k npm run dev

echo.
echo =========================================
echo    CyberWatch is running!
echo =========================================
echo.
echo Backend API:  http://localhost:8000
echo API Docs:     http://localhost:8000/docs
echo Frontend:     http://localhost:5173
echo WebSocket:    ws://localhost:8000/api/v1/ws/monitor
echo.
echo Close the command windows to stop the servers.
echo.
pause