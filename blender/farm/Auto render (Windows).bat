@echo off
rem Double-click once: rendering then starts by itself every time you log in. Double-click again to turn it off.
title Slazoo auto render
cd /d "%~dp0"
set "S=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Slazoo auto render.bat"
if /i "%~1"=="run" goto loop
if not exist "%S%" goto on
choice /c TS /n /m "Automatic rendering is on. Press T to turn it off, or S to start it now: "
if errorlevel 2 goto loop
del "%S%"
echo Turned off. If a render window is open, close it too.
pause
exit /b
:on
> "%S%" echo @start "" /min cmd /c ""%~f0" run"
if not exist "%S%" (
  echo Could not set this up. Tell Claude.
  pause
  exit /b 1
)
echo Done. From now on rendering starts by itself when you log in.
:loop
echo Leave this window open (minimise it if you like). Closing it stops rendering until you next log in.
:again
set "B="
for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender 5.3*") do if exist "%%D\blender.exe" set "B=%%D\blender.exe"
if not defined B if exist "%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe" set "B=%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe"
if defined B ("%B%" -b --factory-startup -P "%~dp0start.py" -- auto) else echo Blender 5.3 isn't installed. Get it from blender.org.
echo %time:~0,5% Next check in 15 minutes.
timeout /t 900 /nobreak >nul
goto again
