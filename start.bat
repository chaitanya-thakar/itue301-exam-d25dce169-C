@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================================
echo   MediSlot - Clinic Appointment Booking System (ITUE301)
echo ============================================================
echo.

:: 1. Ensure MongoDB service is running (if installed as Windows service)
sc query MongoDB >nul 2>&1
if %errorlevel%==0 (
    sc query MongoDB | findstr /I "RUNNING" >nul 2>&1
    if errorlevel 1 (
        echo [INFO] Starting MongoDB Windows service...
        net start MongoDB >nul 2>&1
    ) else (
        echo [OK]   MongoDB service is running on 127.0.0.1:27017
    )
) else (
    echo [WARN] MongoDB Windows service not found. Ensure MONGO_URI is reachable.
)

:: 2. Create .env files from .env.example if missing
if not exist "backend\.env" (
    if exist "backend\.env.example" (
        copy /Y "backend\.env.example" "backend\.env" >nul
        echo [INFO] Created backend\.env from .env.example
    )
)
if not exist "frontend\.env" (
    if exist "frontend\.env.example" (
        copy /Y "frontend\.env.example" "frontend\.env" >nul
        echo [INFO] Created frontend\.env from .env.example
    )
)

:: 3. Install dependencies if node_modules are missing
if not exist "backend\node_modules" (
    echo [INFO] Installing backend dependencies...
    pushd backend
    call npm install
    popd
)
if not exist "frontend\node_modules" (
    echo [INFO] Installing frontend dependencies...
    pushd frontend
    call npm install
    popd
)

:: 4. Stop any existing MediSlot servers on ports 5000 and 5173 only
call "%~dp0stop.bat" --no-pause >nul 2>&1

:: 5. Start Backend and Frontend in dedicated, uniquely titled CMD windows
echo [START] Launching Express Backend on http://localhost:5000 ...
start "MediSlot-Backend-5000" cmd /k "title MediSlot-Backend-5000 && cd /d ""%~dp0backend"" && npm start"

echo [START] Launching React + Vite Frontend on http://localhost:5173 ...
start "MediSlot-Frontend-5173" cmd /k "title MediSlot-Frontend-5173 && cd /d ""%~dp0frontend"" && npm run dev"

echo.
echo Waiting for ports 5000 and 5173 to start listening...
powershell -NoProfile -Command ^
  "$deadline = (Get-Date).AddSeconds(20); " ^
  "while ((Get-Date) -lt $deadline) { " ^
  "  $p1 = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue; " ^
  "  $p2 = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue; " ^
  "  if ($p1 -and $p2) { exit 0 }; " ^
  "  Start-Sleep -Milliseconds 400 " ^
  "}; exit 0"

start "" "http://localhost:5173"

echo.
echo ============================================================
echo   MediSlot is running!
echo   Frontend : http://localhost:5173
echo   Backend  : http://localhost:5000/api/health
echo.
echo   Demo Patient : patient@medislot.com / Patient@123
echo   Demo Doctor  : doctor@medislot.com  / Doctor@123
echo.
echo   Run stop.bat anytime to stop ONLY MediSlot servers and windows.
echo ============================================================
if /I "%~1"=="--pause" pause
