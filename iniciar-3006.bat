@echo off
title WORLDTENNISCALI - localhost:3006
cd /d "%~dp0"
if not exist node_modules\dotenv (
  echo Instalando dependencias...
  call npm install --legacy-peer-deps
)
set PORT=3006
set NODE_ENV=development
echo Iniciando en http://localhost:3006
call npx tsx server.ts
pause
