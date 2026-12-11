@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title BDS Academy

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js не е намерен. Инсталирайте Node.js 22 LTS от https://nodejs.org и опитайте отново.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Инсталиране на зависимостите...
  call npm install || goto :fail
)

if not exist .env (
  echo Първоначална подготовка...
  call npm run setup:local || goto :fail
)

rem Ако приложението вече работи, само отваряме браузъра.
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://localhost:3000) | Out-Null; exit 0 } catch { exit 1 }"
if not errorlevel 1 (
  start "" http://localhost:3000
  exit /b 0
)

echo Стартиране на http://localhost:3000 ...  (затворете прозореца, за да спрете)
start "" /b cmd /c "timeout /t 8 >nul && start http://localhost:3000"
call npm run dev
goto :eof

:fail
echo Възникна грешка. Вижте съобщенията по-горе.
pause
exit /b 1
