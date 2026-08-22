@echo off
chcp 65001 >nul
title Chafa GUI
cd /d "%~dp0"

where chafa >nul 2>nul
if errorlevel 1 (
  echo [错误] 未找到 chafa。请先安装：
  echo   Windows: choco install chafa   或   scoop install chafa
  echo   Linux:   sudo apt install chafa
  pause
  exit /b 1
)

if not exist venv (
  echo [首次运行] 正在创建虚拟环境并安装依赖，请稍候...
  python -m venv venv
  if errorlevel 1 goto :fail
  call venv\Scripts\activate.bat
  python -m pip install --upgrade pip
  pip install flask
  if errorlevel 1 goto :fail
) else (
  call venv\Scripts\activate.bat
)

echo.
echo  Chafa GUI 即将启动，浏览器会自动打开 http://127.0.0.1:5051
echo  关闭本窗口即可停止服务。
echo.
python app.py --open
pause
exit /b 0

:fail
echo.
echo [错误] 依赖安装失败，请检查网络后重新运行本脚本。
pause
exit /b 1
