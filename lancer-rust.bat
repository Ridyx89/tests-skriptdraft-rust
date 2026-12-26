@echo off
cd /d "%~dp0"
call npm install || goto erreur
call npm install -D @tauri-apps/cli@2 || goto erreur
call npx tauri icon build\icon.png || goto erreur
call npx tauri build || goto erreur
start "" "src-tauri\target\release\skript-draft.exe"
exit /b
:erreur
echo La compilation a echoue : copie le message ci-dessus.
pause
