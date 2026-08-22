# Chafa GUI — 使用说明

一个本地的 Web 图形界面，包装 [chafa](https://github.com/hpjansson/chafa)（终端字符画生成器），把图片转成 **Unicode 字符画**或**纯 ASCII 艺术**，在浏览器里彩色预览、复制、下载。

支持 **Windows** 与 **Linux**。

## 两种输出风格

| 风格 | 说明 | 适用场景 |
|---|---|---|
| **Unicode 字符画**（默认） | 使用 ▀▖█▆ 等方块/半块/盲文点阵字符，一字符可表达两像素，明暗层次丰富、还原度高 | 终端、网页等字体支持良好的环境 |
| **纯 ASCII 艺术** | 使用 `@%#*$` 等常规字符，复古终端风 | 社交平台 / 聊天 / 纯文本环境，任何地方都能正常显示 |

> ⚠️ 提示：Unicode 方块字符在**字体不支持**的环境（部分聊天软件、老终端、纯文本编辑器）会显示成 `□` 或乱码。要保证到处都能看，请在「字符集」里选 **纯ASCII**，并把「颜色模式」设为 **无色**。

## 前提

- 已安装 **chafa**（`chafa --version` 可运行）
  - Linux：`sudo apt install chafa`
  - Windows：`choco install chafa` 或 `scoop install chafa`
- Python 3.10+（Windows 安装时勾选 Add to PATH）

## 目录结构

```
~/chafa/
├── (chafa 源码，由 chafa-master.zip 解压而来)
└── gui/
    ├── app.py             # Flask 后端
    ├── templates/index.html
    ├── static/style.css, app.js   # 前端（含 ANSI→HTML 彩色渲染）
    ├── static/fonts/      # 内置等宽字体 DejaVu Sans Mono（含许可证）
    ├── start.sh           # Linux 启动脚本
    ├── start.bat          # Windows 启动脚本
    ├── uploads/           # 上传的图片（自动生成）
    └── outputs/           # 转换结果（自动生成）
```

> 内置字体：包内自带 DejaVu Sans Mono（SIL OFL / Bitstream Vera 许可），字符画预览一律用它渲染，
> 保证方块字符在任意系统上都是标准半宽、比例一致（不再受系统字体回退影响而拉伸）。

## 启动

### Windows
双击 `gui\start.bat`（首次自动建 venv 装 flask），浏览器打开 `http://127.0.0.1:5051`。

### Linux
```bash
cd ~/chafa/gui
bash start.sh
```
浏览器打开 `http://127.0.0.1:5051`。

### 手动启动
```bash
cd ~/chafa/gui
./venv/bin/python app.py --port 5051 --open
```

## 功能

- 图片 → **彩色 Unicode 字符画 / 纯 ASCII 艺术**（浏览器内实时彩色预览，ANSI→HTML 渲染）
- 支持 jpg/png/webp/gif/bmp/svg/avif/tiff 等格式（本机 chafa 构建支持哪些就能转哪些，`chafa --version` 可查 Loaders）
- 参数：
  - **字符集**：方块(默认) / 纯ASCII / ASCII+方块 / 盲文点阵 / 全部
  - **颜色**：全彩24bit / 256 / 16 / 8 / 黑白（无色）
  - **布局**：行列数（保持纵横比，或选"强制铺满"精确填满）、缩放
  - **画面**：背景色、抖动（无/有序/误差扩散）、仅前景色、反色
  - **动画**：允许动画（GIF/WebP 动图）
- 结果可 **复制纯文本** / **下载纯文本(.txt)** / **下载 ANSI(.txt，可用 less -R 或 cat 查看)**

> 注：复制/下载的文本即画面字符本身（Unicode 或 ASCII，视字符集而定）；彩色信息只保留在 ANSI 下载文件与浏览器预览里。

注意：本机 apt 版 chafa 只支持图片、不支持视频（mp4 会报 Unknown file format）。如需视频支持，需编译带 ffmpeg 的 chafa。

## 常见问题

- **端口冲突**：`python app.py --port 5052` 换端口。
- **转换失败**：看右侧"执行的命令"和错误日志；svg 需要 librsvg，个别格式可能受构建限制。
- **动图预览**：勾选"允许动画"后输出会包含多帧控制序列，预览为逐帧拼接，属正常现象；不勾选则只显示首帧。

## 许可证

GUI 部分参考 AsciiCraft-GUI 结构编写；chafa 本体为 LGPL-3.0，版权归 hpjansson。
