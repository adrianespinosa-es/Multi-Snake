@echo off
title Multi-Snake - Servidor Localhost / WiFi
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel% neq 0 (
  echo Node.js no esta instalado. Abriendo index.html directamente...
  start "" "index.html"
  exit /b
)
start "" http://localhost:8080
node server.js