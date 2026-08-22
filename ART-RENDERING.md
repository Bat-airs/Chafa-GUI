# 字符画为什么变扁 / 被拉伸（渲染比例说明）

> 适用项目：**Chafa-GUI**（`gui/static/app.js` + `gui/static/style.css`）
> 读者：其他 AI / 开发者。本文解释"生成的字符画在浏览器里看起来被压扁或横向拉伸"的**根本原因**与**已实施的修复**，并给出改动红线。
> 与 `STYLE-GUIDE.md` 同级，同属"给其他 AI 的契约文档"。

---

## 1. 现象

用户反馈两类问题（本质是同一件事的两种描述）：

- **压扁**：画面显得"矮胖"，横向被撑开；
- **横向拉伸**：画面比原图明显更宽。

无论哪种，都是**字符格（cell）的显示宽高比**与生成器假设的宽高比不一致导致的。

## 2. 根本原因：宽高比（aspect ratio）不匹配

### 2.1 chafa 的假设

chafa 默认 `--font-ratio` = **1/2**（宽/高），即它认为画面是在"高是宽两倍"的终端字符格里渲染的：

```
终端字符格:  width : height = 1 : 2
```

生成行数时按此比例计算，例如 976×538 的图，80 列 → 23 行（`行数 = 列数 × (图高/图宽) × 2`）。

### 2.2 浏览器的现实

浏览器里一个字符格的尺寸是：

```
格宽 = 字体字形宽度(glyph advance) = r × font-size      （r ≈ 0.55~0.65，随字体不同）
格高 = line-height × font-size
```

于是**实际格宽高比 = r / line-height**。如果这个值 ≠ 1/2，画面就会变形：

| 条件 | 结果 | 用户感知 |
|---|---|---|
| `line-height < 2r` | 格子偏宽 | 画面横向拉伸 → "压扁" |
| `line-height > 2r` | 格子偏高 | 画面纵向拉长 |

### 2.3 结论公式

要让画面和终端里一样，必须满足：

```
line-height = 2 × r
```

其中 r 是**实际渲染字体**的字形宽/字号比，必须实测，不能写死（不同系统字体 r 不同）。

## 3. 三个诱因（都曾踩过）

1. **字体回退导致方块字符变全角**：部分 CJK 字体把 `▀ ▄ █`（U+2580~259F）按**全角**渲染（一个字符占两格宽），整幅画被横向拉到近两倍宽 → 最典型的"横向拉伸"。`measureGlyphRatio()` 用 "M" 实测也救不了——因为它量的是拉丁字形，不是方块字形的宽度。
2. **行高/字号随意设置**：预览里 `font-size` 与 `line-height` 不匹配（如固定 `line-height: 1.2` 而字体 r=0.55 或 0.65）→ 轻微但持续的变形。
3. **强制铺满（`--stretch`）网格比例与原图不符**：`--stretch` 强制输出精确 W×H 行×列，若该网格的宽高比 ≠ 原图宽高比（例如 80 列 × 15 行放一张 1.81:1 的图），画面**必然**变形。此时只能靠用户手动调比例。

## 4. 已实施的修复（`gui/static/app.js`）

### 4.1 运行时实测 + 行高校准（`measureGlyphRatio` / `renderArt`）

```js
function measureGlyphRatio(fontSize) {
  // 用与预览相同的 font-family 渲染一个 "M"，实测其 offsetWidth / fontSize
  return glyphWidth / fontSize;              // 即 r
}
// 渲染时：
pre.style.fontSize   = px + "px";
pre.style.lineHeight = (2 * r * artRatio) + "";   // artRatio 默认 1.0
```

### 4.2 内置字体锁定字形宽度（`static/style.css` + `static/fonts/`）

包内自带 **DejaVu Sans Mono**（343KB，SIL OFL / Bitstream Vera 许可，r≈0.602，方块字符为标准半宽），通过 `@font-face` 注册为 `"Art Mono"`，并放在等宽字体栈**第一位**：

```css
@font-face {
  font-family: "Art Mono";
  src: url("/static/fonts/DejaVuSansMono.ttf") format("truetype");
  font-display: swap;
}
--mono: "Art Mono", "Sarasa Mono SC", "Cascadia Mono", Consolas, ...;
```

这样**预览永远用同一款已知字体**，r 恒定 ≈0.602，从源头消灭"全角方块"与字体差异问题。

### 4.3 用户可调：比例滑块（`artRatio`）

预览控制条提供 **比例滑块（0.60 ~ 1.60）**，乘在 line-height 上：

- 往右拖 → 格子变高 → 画面变窄变修长（修正"横向拉伸"）
- 往左拖 → 画面变扁

实时生效，覆盖任何残余误差（含 `--stretch` 网格比例不符的场景）。

### 4.4 自动适配宽度（`renderArt`）

画面超出容器宽度时按比例缩小字号，保持比例不变，避免出现横向滚动条。

## 5. 给其他 AI 的红线

1. **不要**在预览区写死 `line-height`（如 1.2）；必须经 `measureGlyphRatio()` 校准，或使用内置 `"Art Mono"` 后仍保留校准逻辑。
2. **不要**从 `--mono` 字体栈里移除 `"Art Mono"`；也不要改动 `static/fonts/` 下的字体与许可证文件。
3. 新增预览 DOM 时保持 id/class 契约：`artPreview`、`art-wrap`、`ratioSlider`、`ratioVal`、`zoomInBtn`、`zoomOutBtn`（`app.js` 依赖）。
4. `artRatio`（滑块值）与 `artFontSize` 是全局状态，`resetResult()` 里必须复位（1.0 / 12）。
5. 判断"是否变形"别用肉眼猜，用公式：`格宽高比 = r / line-height`，目标值 1/2。
6. 若更换内置字体，必须先确认其 r 值、方块字符为半宽、许可证允许随包分发，并同步更新本文件与 `README.md`。

## 6. 调试速查

```bash
# 直接看 chafa 认为应该输出多少行（无 --size 时按 80x25 终端）
chafa --format ansi --polite on --relative off --optimize 0 --size 80x40 in.jpg | wc -l

# 检查某字体的 r 值（0.602 = DejaVu Sans Mono）
fc-match monospace
```

浏览器里验证：转一张 1:1 的图（如 512×512），预览画面应接近正方形；若明显扁/窄，调比例滑块直到视觉还原。
