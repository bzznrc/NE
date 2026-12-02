@echo off
setlocal
where npm.cmd >nul 2>nul
if errorlevel 1 (
  if not exist "%~dp0..\.tools\node-v22.23.5-win-x64\npm.cmd" (
    echo Install Node.js 22.19+ or 24, restart VS Code, then run npm ci.
    exit /b 1
  )
  set "PATH=%~dp0..\.tools\node-v22.23.5-win-x64;%PATH%"
)
if exist "%~dp0..\.tools\python-v2\python.exe" set "PATH=%~dp0..\.tools\python-v2;%PATH%"
pushd "%~dp0.."
call npm.cmd run "%~1"
set "NE_EXIT=%ERRORLEVEL%"
popd
exit /b %NE_EXIT%
