@echo off
chcp 65001 >nul
title Euphoria - License Maker
cd /d "%~dp0"
echo.
echo   ==========================================
echo      Euphoria  -  License Maker
echo   ==========================================
echo.
echo   Type the name of the shop you are selling to, then press Enter.
echo.
set /p BIZ="  Shop / business name: "
>"%TEMP%\euph-biz.txt" echo %BIZ%
echo.
node "scripts\mint.mjs"
if errorlevel 1 (
  echo.
  echo   [!] Could not create the license.
  echo       Make sure Node.js is installed and vendor-keys\private.pem exists.
)
echo.
echo   ------------------------------------------
echo   Copy the license line above and send it to the shop.
echo   (A copy is also on your Desktop in the "Euphoria-Licenses" folder.)
echo   ------------------------------------------
echo.
pause
