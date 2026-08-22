# Chafa-GUI

图片 → **Unicode 字符画 / 纯 ASCII 艺术** 的本地 Web 图形界面，基于 [hpjansson/chafa](https://github.com/hpjansson/chafa) 构建。

- 🎨 彩色 ANSI 字符画，浏览器内实时渲染预览（内置 ANSI→HTML 渲染器）
- 🧩 字符集：方块 / 纯ASCII / 盲文点阵 / 全部等；颜色：全彩24bit / 256 / 16 / 8 / 黑白
- 📐 行列数、背景色、抖动、缩放（含强制铺满）、仅前景色、反色、动图（GIF/WebP）
- 🔧 预览控制：A−/A+ 缩放 + **比例滑块**（修正横向拉伸/压扁）；自动适配宽度
- 🔤 **内置等宽字体**（DejaVu Sans Mono，含许可证），字符画在任何系统上比例一致
- 🖥️ 跨平台：Windows（`start.bat`）与 Linux（`start.sh`）
- 🔒 完全本地运行，不依赖第三方服务

## 快速开始

> 需要：已安装 **chafa**（`sudo apt install chafa` / `choco install chafa`）与 Python 3.10+

```bash
cd gui
bash start.sh        # Windows：双击 start.bat
```

浏览器打开 <http://127.0.0.1:5051>，拖入图片即可转换。

## 目录结构

```
gui/
├── app.py                 # Flask 后端（跨平台）
├── templates/index.html
├── static/style.css       # 浅色简洁风格（设计令牌见 STYLE-GUIDE）
├── static/app.js          # 前端逻辑 + ANSI→HTML 渲染 + 比例校准
├── static/fonts/          # 内置等宽字体 DejaVu Sans Mono（含许可证）
├── start.sh / start.bat   # 启动脚本
├── README-GUI.md          # 详细使用说明
├── STYLE-GUIDE.md         # 界面风格规范
└── ART-RENDERING.md       # 【给其他 AI】字符画变扁/拉伸的原因与修复契约
```

> 给其他 AI：改动本项目前请先读 `ART-RENDERING.md`（渲染比例红线）与 `STYLE-GUIDE.md`（风格契约）。

## 许可证

- 本项目 GUI 代码：[LGPL-3.0](LICENSE)
- chafa 本体：LGPL-3.0（版权归 hpjansson）
- 内置字体 DejaVu Sans Mono：SIL OFL / Bitstream Vera 许可（见 `static/fonts/`）

> 注：系统 apt 版 chafa 仅支持图片格式（AVIF/GIF/JPEG/PNG/QOI/SVG/TIFF/WebP/XWD），不支持视频；如需视频支持请自行编译带 ffmpeg 的 chafa。
