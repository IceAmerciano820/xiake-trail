@echo off
chcp 65001 >nul
cd /d "%~dp0"

set "NODE=node"
where node >nul 2>nul
if errorlevel 1 (
  set "NODE=C:\Users\MR.Lee\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
)

start "霞客本地服务" /min "%NODE%" server.js
timeout /t 2 >nul
start "" http://localhost:8787
