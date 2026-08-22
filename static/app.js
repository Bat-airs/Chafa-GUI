/* Chafa GUI 前端逻辑 */
"use strict";

const $ = (id) => document.getElementById(id);

/* ---------------- 状态 ---------------- */
let selectedFile = null;
let pollTimer = null;
let fullText = null;
let artRaw = "";      /* 原始 ANSI 文本（重新渲染用） */
let artFontSize = 12; /* 预览字号，可调 */
let artRatio = 1.0;   /* 单元格比例系数：1.0 = 标准 1:2（终端比例） */

const IMAGE_EXT = /\.(jpe?g|png|webp|gif|bmp|tiff?|avif|svg|qoi|xwd)$/i;

/* ---------------- 选项定义 ---------------- */
const SYMBOL_CHOICES = [
  ["block", "方块(默认)"],
  ["ascii", "纯ASCII"],
  ["ascii+block", "ASCII+方块"],
  ["block+border", "方块+边框"],
  ["braille", "盲文点阵"],
  ["all", "全部字符"],
];
const COLOR_CHOICES = [
  ["full", "全彩 24bit"],
  ["256", "256 色"],
  ["16", "16 色"],
  ["8", "8 色"],
  ["none", "无色(黑白)"],
];
const DITHER_CHOICES = [
  ["none", "无"],
  ["ordered", "有序抖动"],
  ["diffusion", "误差扩散"],
];
const SCALE_CHOICES = [
  ["", "默认"],
  ["max", "铺满视野(max)"],
  ["stretch", "强制铺满(stretch)"],
  ["1", "1.0"],
  ["2", "2.0"],
  ["4", "4.0"],
  ["8", "8.0"],
];
const BG_CHOICES = [
  ["", "默认(黑色)"],
  ["black", "纯黑"],
  ["white", "白色"],
  ["#0b0f14", "深蓝黑"],
  ["#111111", "炭黑"],
];

/* ---------------- 渲染选项 ---------------- */
function renderOptions() {
  const box = $("options");
  box.innerHTML = "";

  box.appendChild(optRow('<span class="tip" title="组成画面的字符集，纯ASCII 最复古">字符集</span>',
    selectControl("symbols", SYMBOL_CHOICES, "block")));
  box.appendChild(optRow('<span class="tip" title="输出颜色数">颜色模式</span>',
    selectControl("colors", COLOR_CHOICES, "full")));
  box.appendChild(optRow("宽度(列数)", inputControl("cols", 80, 10, 400)));
  box.appendChild(optRow("高度(行数)", inputControl("rows", 40, 5, 200)));
  box.appendChild(optRow('<span class="tip" title="画面背景色">背景色</span>',
    selectControl("bg", BG_CHOICES, "")));
  box.appendChild(optRow("抖动", selectControl("dither", DITHER_CHOICES, "none")));
  box.appendChild(optRow('<span class="tip" title="缩放比例，max=铺满给定行列">缩放</span>',
    selectControl("scale", SCALE_CHOICES, "")));

  box.appendChild(optRow("附加选项",
    checkboxRow([
      ["fg_only", "仅前景色"],
      ["invert", "反色"],
      ["animate", "允许动画(GIF/WebP)"],
    ])));
}

function optRow(labelHtml, controlEl) {
  const row = document.createElement("div");
  row.className = "opt-row";
  const lab = document.createElement("label");
  lab.innerHTML = labelHtml;
  row.appendChild(lab);
  row.appendChild(controlEl);
  return row;
}

function selectControl(name, choices, active) {
  const sel = document.createElement("select");
  sel.dataset.name = name;
  choices.forEach(([v, label]) => {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = label;
    sel.appendChild(o);
  });
  sel.value = active;
  return sel;
}

function inputControl(name, def, min, max) {
  const inp = document.createElement("input");
  inp.type = "number";
  inp.dataset.name = name;
  inp.value = def;
  inp.min = min;
  inp.max = max;
  return inp;
}

function checkboxRow(items) {
  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.flexDirection = "column";
  wrap.style.gap = "6px";
  items.forEach(([name, label]) => {
    const lab = document.createElement("label");
    lab.className = "checkbox-row";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.dataset.name = name;
    lab.appendChild(cb);
    lab.appendChild(document.createTextNode(label));
    wrap.appendChild(lab);
  });
  return wrap;
}

function collectParams() {
  const p = {};
  document.querySelectorAll("select[data-name]").forEach((el) => { p[el.dataset.name] = el.value; });
  document.querySelectorAll("input[data-name]").forEach((el) => {
    p[el.dataset.name] = el.type === "checkbox" ? (el.checked ? "1" : "0") : el.value;
  });
  return p;
}

/* ---------------- 文件选择 ---------------- */
function setupDropzone() {
  const dz = $("dropzone");
  const input = $("fileInput");
  dz.onclick = () => input.click();
  input.onchange = () => { if (input.files[0]) setFile(input.files[0]); };
  dz.ondragover = (e) => { e.preventDefault(); dz.classList.add("dragover"); };
  dz.ondragleave = () => dz.classList.remove("dragover");
  dz.ondrop = (e) => {
    e.preventDefault();
    dz.classList.remove("dragover");
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
  };
}

function setFile(f) {
  if (!IMAGE_EXT.test(f.name)) {
    alert("请选择图片文件（jpg/png/webp/gif/bmp/svg/avif/tiff）");
    return;
  }
  selectedFile = f;
  const sizeMB = (f.size / 1048576).toFixed(1);
  $("fileInfo").textContent = `${f.name}  (${sizeMB} MB)`;
  $("fileInfo").classList.add("has-file");
  const thumb = $("thumb");
  if (/\.(gif|webp)$/i.test(f.name)) {
    thumb.hidden = true; /* 动图预览跳过 */
  } else {
    thumb.src = URL.createObjectURL(f);
    thumb.hidden = false;
  }
  $("convertBtn").disabled = false;
}

/* ---------------- 转换流程 ---------------- */
async function convert() {
  if (!selectedFile) return;
  const params = collectParams();
  const btn = $("convertBtn");
  btn.disabled = true;
  resetResult();

  const fd = new FormData();
  fd.append("file", selectedFile);
  Object.entries(params).forEach(([k, v]) => fd.append(k, v));

  $("progressArea").hidden = false;
  $("barFill").style.width = "0%";
  $("progressPct").textContent = "0%";
  setStatus("正在提交任务…", false);
  $("logBox").textContent = "";

  try {
    const resp = await fetch("/api/convert", { method: "POST", body: fd });
    const data = await resp.json();
    if (!resp.ok || !data.job_id) throw new Error(data.error || "提交失败");
    poll(data.job_id);
  } catch (e) {
    setStatus("错误：" + e.message, true);
    btn.disabled = false;
  }
}

function poll(jobId) {
  clearInterval(pollTimer);
  pollTimer = setInterval(async () => {
    try {
      const resp = await fetch("/api/status/" + jobId);
      const j = await resp.json();
      if (j.status === "running" || j.status === "queued") {
        setStatus(j.status === "queued" ? "排队中…" : "转换中…", false);
        $("barFill").style.width = "60%";
        $("progressPct").textContent = "60%";
        if (j.log && j.log.length) $("logBox").textContent = j.log.slice(-10).join("\n");
      } else if (j.status === "done") {
        clearInterval(pollTimer);
        setStatus("完成 ✓", false);
        $("barFill").style.width = "100%";
        $("progressPct").textContent = "100%";
        showResult(j);
        $("convertBtn").disabled = false;
      } else if (j.status === "error") {
        clearInterval(pollTimer);
        setStatus("失败：" + (j.error || "未知错误"), true);
        $("barFill").style.width = "0%";
        $("progressPct").textContent = "0%";
        if (j.log && j.log.length) $("logBox").textContent = j.log.slice(-10).join("\n");
        $("convertBtn").disabled = false;
      }
    } catch (e) {
      clearInterval(pollTimer);
      setStatus("状态查询失败：" + e.message, true);
      $("convertBtn").disabled = false;
    }
  }, 500);
}

function setStatus(text, isError) {
  const el = $("statusText");
  el.textContent = text;
  el.className = isError ? "error" : "";
}

/* ---------------- ANSI → HTML ---------------- */
const BASIC_COLORS = ["#000", "#a00", "#0a0", "#a50", "#00a", "#a0a", "#0aa", "#aaa",
                      "#555", "#f55", "#5f5", "#ff5", "#55f", "#f5f", "#5ff", "#fff"];

function xterm256(n) {
  if (n < 16) return BASIC_COLORS[n];
  if (n < 232) {
    n -= 16;
    const v = (c) => (c === 0 ? "00" : (55 + c * 40).toString(16).padStart(2, "0"));
    return "#" + v(Math.floor(n / 36)) + v(Math.floor((n % 36) / 6)) + v(n % 6);
  }
  const g = (8 + (n - 232) * 10).toString(16).padStart(2, "0");
  return "#" + g + g + g;
}

function ansiToHtml(text) {
  const esc = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let html = "", fg = null, bg = null, open = false;
  const re = /\x1b\[([0-9;]*)m/g;
  let last = 0, m;
  const close = () => { if (open) { html += "</span>"; open = false; } };
  const apply = () => {
    close();
    const parts = [];
    if (fg) parts.push("color:" + fg);
    if (bg) parts.push("background-color:" + bg);
    if (parts.length) { html += '<span style="' + parts.join(";") + '">'; open = true; }
  };
  while ((m = re.exec(esc)) !== null) {
    html += esc.slice(last, m.index);
    last = m.index + m[0].length;
    const codes = m[1] ? m[1].split(";").map(Number) : [0];
    let i = 0;
    while (i < codes.length) {
      const c = codes[i];
      if (c === 0) { fg = null; bg = null; i++; }
      else if (c >= 30 && c <= 37) { fg = BASIC_COLORS[c - 30]; i++; }
      else if (c >= 90 && c <= 97) { fg = BASIC_COLORS[c - 90 + 8]; i++; }
      else if (c >= 40 && c <= 47) { bg = BASIC_COLORS[c - 40]; i++; }
      else if (c >= 100 && c <= 107) { bg = BASIC_COLORS[c - 100 + 8]; i++; }
      else if ((c === 38 || c === 48) && codes[i + 1] === 5) {
        const col = xterm256(codes[i + 2]);
        if (c === 38) fg = col; else bg = col;
        i += 3;
      } else if ((c === 38 || c === 48) && codes[i + 1] === 2) {
        const col = "rgb(" + codes[i + 2] + "," + codes[i + 3] + "," + codes[i + 4] + ")";
        if (c === 38) fg = col; else bg = col;
        i += 5;
      } else i++;
    }
    apply();
  }
  html += esc.slice(last);
  close();
  return html;
}

/* ---------------- 结果展示 ---------------- */

/* 实测当前等宽字体一个字符格的宽高比（glyph 宽 / 字号） */
function measureGlyphRatio(fontSize) {
  const fam = getComputedStyle($("artPreview")).fontFamily;
  const span = document.createElement("span");
  span.textContent = "M";
  span.style.cssText =
    "position:absolute;visibility:hidden;white-space:nowrap;" +
    "font-family:" + fam + ";font-size:" + fontSize + "px;";
  document.body.appendChild(span);
  const w = span.offsetWidth;
  document.body.removeChild(span);
  return w / fontSize;
}

/* 渲染字符画：按字体实际比例校准行高（保持 1:2 格子，避免被压扁），并自动适配容器宽度 */
function renderArt() {
  const pre = $("artPreview");
  pre.innerHTML = ansiToHtml(artRaw);
  const applySize = (px) => {
    pre.style.fontSize = px + "px";
    /* 行高 = 2 × 字符宽 × 比例系数；比例系数 >1 让格子变高（修正横向拉伸） */
    pre.style.lineHeight = (2 * measureGlyphRatio(px) * artRatio).toFixed(3);
  };
  applySize(artFontSize);
  const wrap = pre.closest(".art-wrap");
  if (wrap && pre.scrollWidth > wrap.clientWidth - 30) {
    const scale = (wrap.clientWidth - 30) / pre.scrollWidth;
    const ns = Math.max(6, Math.floor(artFontSize * scale));
    if (ns !== artFontSize) { artFontSize = ns; applySize(artFontSize); }
  }
}

function zoomArt(delta) {
  artFontSize = Math.min(24, Math.max(6, artFontSize + delta));
  renderArt();
}

function setArtRatio(v) {
  artRatio = v;
  const val = $("ratioVal");
  if (val) val.textContent = v.toFixed(2);
  renderArt();
}

/* 预览控制条：字号 A−/A+ + 单元格比例滑块（修正横向拉伸/压扁） */
function setupArtControls() {
  const wrap = document.querySelector(".art-wrap");
  if (!wrap) return;
  const row = document.createElement("div");
  row.className = "art-controls";
  row.innerHTML =
    '<span class="ctl-label">预览</span>' +
    '<button class="btn small" id="zoomOutBtn" type="button" title="缩小预览字号">A−</button>' +
    '<button class="btn small" id="zoomInBtn" type="button" title="放大预览字号">A+</button>' +
    '<span class="ctl-label" title="调整字符格高宽比：画面偏宽(横向拉伸)时往右拖，偏窄时往左拖">比例</span>' +
    '<input type="range" id="ratioSlider" min="0.6" max="1.6" step="0.05" value="1.0">' +
    '<span class="ctl-label" id="ratioVal">1.00</span>';
  wrap.insertBefore(row, wrap.firstChild);

  $("zoomOutBtn").onclick = () => zoomArt(-2);
  $("zoomInBtn").onclick = () => zoomArt(2);
  $("ratioSlider").oninput = (e) => setArtRatio(parseFloat(e.target.value));
}

function showResult(j) {
  const rawUrl = "/outputs/" + encodeURIComponent(j.output);
  const plainUrl = "/outputs/" + encodeURIComponent(j.plain_output);
  $("resultArea").hidden = false;
  $("emptyHint").hidden = true;
  $("progressArea").hidden = true;
  $("resultTitle").textContent = "转换结果 — " + j.input_name;
  $("cmdBox").textContent = j.cmd;

  $("downloadBtn").href = rawUrl + "?dl=1";
  $("downloadBtn").hidden = false;
  $("plainDownloadBtn").href = plainUrl + "?dl=1";
  $("plainDownloadBtn").hidden = false;

  fetch(rawUrl).then((r) => r.text()).then((t) => {
    artRaw = t;
    renderArt();
  }).catch(() => { $("artPreview").textContent = "渲染失败"; });

  fetch(plainUrl).then((r) => r.text()).then((t) => {
    fullText = t;
    $("copyBtn").hidden = false;
  }).catch(() => {});
}

function resetResult() {
  $("resultArea").hidden = true;
  $("progressArea").hidden = true;
  $("emptyHint").hidden = false;
  $("copyBtn").hidden = true;
  $("downloadBtn").hidden = true;
  $("plainDownloadBtn").hidden = true;
  $("artPreview").innerHTML = "";
  artRaw = "";
  artFontSize = 12;
  artRatio = 1.0;
  const slider = $("ratioSlider");
  if (slider) slider.value = "1.0";
  const rv = $("ratioVal");
  if (rv) rv.textContent = "1.00";
  fullText = null;
  clearInterval(pollTimer);
}

/* ---------------- 复制文本 ---------------- */
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.top = "-9999px";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, ta.value.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}

function setupCopy() {
  $("copyBtn").onclick = async () => {
    if (fullText === null) { $("copyBtn").textContent = "文本未就绪"; return; }
    const ok = await copyText(fullText);
    const old = $("copyBtn").textContent;
    $("copyBtn").textContent = ok ? "已复制 ✓" : "复制失败，请手动选择文本";
    setTimeout(() => { $("copyBtn").textContent = old; }, 2000);
  };
}

/* ---------------- 初始化 ---------------- */
renderOptions();
setupDropzone();
setupCopy();
setupArtControls();
$("convertBtn").onclick = convert;
