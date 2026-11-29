@echo off
title StockLens
cd /d "%~dp0"
if not exist .env.local (echo Run setup.bat first. & pause & exit /b)
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
call npm run dev
pause
