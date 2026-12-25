@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Manca Node.js: scaricalo da https://nodejs.org e riprova. & pause & exit /b 1)
if not exist node_modules call npm install --omit=dev --no-fund --no-audit
node server\server.js
pause
