@echo off
cd /d "%~dp0"
if not exist node_modules call npm ci
if not exist out\index.html call npm run build
if not exist out\index.html goto fail
start "" "http://127.0.0.1:3210"
call npm start
:fail
pause
