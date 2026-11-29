@echo off
setlocal
title StockLens setup
cd /d "%~dp0"
echo.
echo ===== StockLens setup =====
echo.

where node >nul 2>nul
if errorlevel 1 goto nonode

if exist .env.local goto install
echo You need a free PostgreSQL database from https://neon.tech
echo (Sign up, create a project, copy the connection string.)
echo.
start "" https://console.neon.tech
set /p DBURL=Paste your Neon connection string here and press Enter: 
if "%DBURL%"=="" goto nourl
for /f %%i in ('node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"') do set SECRET=%%i
> .env.local echo DATABASE_URL=%DBURL%
>> .env.local echo AUTH_SECRET=%SECRET%
echo Saved settings to .env.local

:install
echo.
echo Installing packages (takes 1-2 minutes the first time)...
call npm install
if errorlevel 1 goto fail
echo.
echo Creating database tables...
call npm run db:init
if errorlevel 1 goto dbfail
call npm run seed
if errorlevel 1 goto dbfail
echo.
echo ===== Ready! =====
echo Log in with  demo@stocklens.app  /  demo12345
echo Opening http://localhost:3000 ... (close this window to stop the app)
echo.
start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
call npm run dev
goto end

:nonode
echo Node.js is not installed. Opening the download page...
echo Install the LTS version, then double-click setup.bat again.
start "" https://nodejs.org
goto end

:nourl
echo No connection string entered. Run setup.bat again.
goto end

:dbfail
echo.
echo Could not connect to the database. Check the connection string in .env.local
echo (open it with Notepad), fix it, then run setup.bat again.
goto end

:fail
echo Something went wrong. Take a screenshot of this window and send it to Claude.

:end
echo.
pause
