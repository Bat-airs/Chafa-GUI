#!/usr/bin/env bash
# Chafa GUI 启动脚本 (Linux)
set -e
cd "$(dirname "$0")"

command -v chafa >/dev/null 2>&1 || { echo "[错误] 未找到 chafa，请先: sudo apt install chafa"; exit 1; }
PY=python3
command -v "$PY" >/dev/null 2>&1 || { echo "[错误] 未找到 $PY"; exit 1; }

if [ ! -d venv ]; then
  echo "[首次运行] 创建虚拟环境并安装依赖..."
  "$PY" -m venv venv
  ./venv/bin/pip install -q --upgrade pip
  ./venv/bin/pip install flask
fi

echo "Chafa GUI 启动中 → http://127.0.0.1:5051  (Ctrl+C 退出)"
exec ./venv/bin/python app.py --open
