@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
if defined APP_PY goto explicit
where py.exe >nul 2>&1
if errorlevel 1 goto pathpython
py -3 -B -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 goto pathpython
py -3 -B launch.py %*
goto done
:pathpython
python -B -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 goto missing
python -B launch.py %*
goto done
:explicit
"%APP_PY%" -B launch.py %*
goto done
:missing
echo Install Python 3.10 or later from https://www.python.org/downloads/windows/ or set APP_PY.
if not defined APP_NO_OPEN if not defined SAIG_HEADLESS pause
exit /b 1
:done
set "RC=%errorlevel%"
if not "%RC%"=="0" if not defined APP_NO_OPEN if not defined SAIG_HEADLESS pause
exit /b %RC%
