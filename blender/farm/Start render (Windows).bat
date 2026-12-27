@echo off
title Slazoo render
cd /d "%~dp0"
set "B="
for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender 5.3*") do if exist "%%D\blender.exe" set "B=%%D\blender.exe"
if not defined B if exist "%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe" set "B=%ProgramFiles(x86)%\Steam\steamapps\common\Blender\blender.exe"
if not defined B (
  echo Blender 5.3 isn't installed yet.
  echo Get it from blender.org, install it with the normal options, then double-click this again.
  pause
  exit /b 1
)
echo.
echo   1  Test one frame (do this first on a new computer)
echo   2  Render everything that's waiting
echo   3  Show what's left
echo.
choice /c 123 /n /m "Press 1, 2 or 3: "
set "M=go"
if errorlevel 1 set "M=test"
if errorlevel 2 set "M=go"
if errorlevel 3 set "M=status"
echo.
echo Closing this window stops the render. Start it again later and it carries on.
"%B%" -b --factory-startup -P "%~dp0start.py" -- %M%
echo.
pause
