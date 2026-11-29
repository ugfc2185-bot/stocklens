@echo off
title StockLens setup
cd /d "%~dp0"
echo.
echo ===== StockLens setup =====
echo.
where node >nul 2>nul
if errorlevel 1 goto nonode
echo Installing packages (1-2 minutes the first time)...
call npm install
if errorlevel 1 goto fail
echo.
echo Creating the local database with demo data...
call npm run seed
if errorlevel 1 goto fail
echo.
echo ===== Ready! =====
echo Partner login:   demo@stocklens.app  /  demo12345
echo Assistant login: assistant@stocklens.app  /  demo12345
echo The app opens in your browser at http://localhost:3000
echo Keep this window open while using the app. Close it to stop.
echo.
start "" cmd /c "timeout /t 10 >nul & start http://localhost:3000"
call npm run dev
goto end

:nonode
echo Node.js is not installed. Opening the download page...
echo Install the LTS version, then double-click setup.bat again.
start "" https://nodejs.org
goto end

:fail
echo.
echo Something went wrong. Take a screenshot of this window and send it to Claude.

:end
echo.
pause
