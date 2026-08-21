@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo 请输入 OpenAI API Key（例如 sk-...）：
set /p API_KEY=

if "%API_KEY%"=="" (
  echo 没有输入 Key，未做修改。
  pause
  exit /b
)

(
  echo PORT=8787
  echo OPENAI_API_KEY=%API_KEY%
  echo OPENAI_BASE_URL=https://api.openai.com/v1
  echo OPENAI_MODEL=gpt-4.1-mini
) > .env

echo.
echo 已保存到 .env 文件。
echo 下次启动霞客时会自动读取。
pause
