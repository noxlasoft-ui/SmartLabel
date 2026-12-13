@echo off
setlocal

set "SMARTLABEL_URL=%~1"
if not defined SMARTLABEL_URL set "SMARTLABEL_URL=https://noxlasoft-ui.github.io/SmartLabel/"

set "EDGE_PATH="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE_PATH=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_PATH if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE_PATH=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if not defined EDGE_PATH (
    for /f "delims=" %%E in ('where.exe msedge.exe 2^>nul') do if not defined EDGE_PATH set "EDGE_PATH=%%E"
)

if not defined EDGE_PATH (
    echo No se encontro Microsoft Edge. Instala Edge o abre SmartLabel en un navegador normal.
    pause
    exit /b 1
)

if not defined LOCALAPPDATA (
    echo No se encontro la carpeta de perfil local de Windows.
    pause
    exit /b 1
)

start "" "%EDGE_PATH%" --no-first-run --kiosk-printing --app="%SMARTLABEL_URL%" --user-data-dir="%LOCALAPPDATA%\SmartLabelSilentPrint"
exit /b 0
