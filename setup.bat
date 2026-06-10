@echo off
TITLE School Management System — Local Launcher
COLOR 0A

echo =============================================
echo   SCHOOL MANAGEMENT SYSTEM — LOCAL SETUP
echo =============================================
echo.

:: Check Node.js
where node >nul 2>nul
IF %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Node.js not found.
  echo         Download it from https://nodejs.org ^(v18 or higher^)
  pause & exit /b 1
)
echo [OK] Node.js found: & node --version

:: Check .env
IF NOT EXIST .env (
  IF EXIST .env.example (
    copy .env.example .env >nul
    echo [ACTION] .env created from template.
    echo          Open .env and review/update settings if needed.
    echo          Default configuration works without MySQL ^(in-memory DB^).
  ) ELSE (
    echo [INFO] No .env.example found — using default configuration.
  )
)

:: Install dependencies
IF NOT EXIST node_modules (
  echo [INFO] Installing dependencies...
  call npm install
  IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] npm install failed. Check your internet connection.
    pause & exit /b 1
  )
)
echo [OK] Dependencies ready.

:: Detect local IP
FOR /F "tokens=2 delims=:" %%A IN ('ipconfig ^| findstr /C:"IPv4 Address"') DO (
  SET LOCAL_IP=%%A
  GOTO :found_ip
)
:found_ip
SET LOCAL_IP=%LOCAL_IP: =%

echo.
echo =============================================
echo   Starting SchoolERP server...
echo =============================================
echo.
echo   Local:   http://localhost:3000
echo   Network: http://%LOCAL_IP%:3000
echo.
echo   Login credentials:
echo     Admin:   admin / admin123
echo     Teacher: teacher / teacher123
echo     Finance: finance / finance123
echo     Student: http://localhost:3000/frontend/portal/
echo.
echo =============================================

:: Open browser
start http://localhost:3000

:: Start server
node backend/server.js
pause
