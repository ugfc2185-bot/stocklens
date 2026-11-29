@echo off
title StockLens
cd /d "%~dp0"
if not exist node_modules (echo Run setup.bat first. & pause & exit /b)
echo StockLens is starting at http://localhost:3000  (close this window to stop)
start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
call npm run dev
pause
