@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
node test09.cjs
set "RC=%errorlevel%"
if not "%RC%"=="0" if not defined APP_NO_OPEN if not defined SAIG_HEADLESS pause
exit /b %RC%
