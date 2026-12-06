@echo off
title Personal Life OS - Local Server
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"

echo ========================================================
echo   Personal Life OS - Server Lokal (Turbopack)
echo ========================================================
echo   Buka di browser : http://localhost:3000
echo   Matikan server  : Tutup jendela ini (klik X)
echo ========================================================
echo.

call npm.cmd run dev
pause
