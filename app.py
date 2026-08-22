#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Chafa GUI 后端 (Flask)
跨平台：Windows / Linux
用法：python app.py [--port 5051] [--open]
"""
import argparse
import os
import re
import shlex
import shutil
import subprocess
import sys
import threading
import time
import uuid
import webbrowser

from flask import Flask, jsonify, render_template, request, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUT_DIR = os.path.join(BASE_DIR, "outputs")

for _d in (UPLOAD_DIR, OUTPUT_DIR):
    os.makedirs(_d, exist_ok=True)

CHAFA = shutil.which("chafa") or "/usr/bin/chafa"

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 512 * 1024 * 1024  # 上传上限 512MB

JOBS = {}
JOBS_LOCK = threading.Lock()

ANSI_RE = re.compile(r"\x1b\[[0-9;]*[A-Za-z]")


def build_cmd(p, in_path):
    """根据参数构造 chafa 命令（列表形式）。"""
    cmd = [CHAFA, "--format", "ansi", "--polite", "on",
           "--relative", "off", "--optimize", "0"]
    if p.get("symbols"):
        cmd += ["--symbols", p["symbols"]]
    if p.get("colors"):
        cmd += ["--colors", p["colors"]]
    if p.get("cols") and p.get("rows"):
        cmd += ["--size", "{}x{}".format(p["cols"], p["rows"])]
    if p.get("bg"):
        cmd += ["--bg", p["bg"]]
    if p.get("dither"):
        cmd += ["--dither", p["dither"]]
    if p.get("scale") == "stretch":
        cmd += ["--stretch"]
    elif p.get("scale"):
        cmd += ["--scale", p["scale"]]
    if p.get("fg_only") == "1":
        cmd += ["--fg-only"]
    if p.get("invert") == "1":
        cmd += ["--invert"]
    if p.get("animate") == "1":
        cmd += ["--animate", "on"]
    else:
        cmd += ["--animate", "off"]
    cmd.append(in_path)
    return cmd


def run_job(job_id):
    job = JOBS[job_id]
    cmd = job["cmd"]
    raw_path = job["out_path"]
    plain_path = job["plain_path"]
    job["status"] = "running"
    job["started"] = time.time()
    try:
        proc = subprocess.run(
            cmd, cwd=BASE_DIR, capture_output=True, text=True,
            encoding="utf-8", errors="replace", timeout=300,
        )
        out = proc.stdout
        if proc.returncode != 0:
            job["status"] = "error"
            job["error"] = "chafa 执行失败（退出码 %s）：%s" % (
                proc.returncode, (proc.stderr.strip() or "无错误信息")[:500])
            return
        if not out.strip():
            job["status"] = "error"
            job["error"] = "chafa 没有产生输出（文件可能无法解码）"
            return
        with open(raw_path, "w", encoding="utf-8") as f:
            f.write(out)
        plain = ANSI_RE.sub("", out)
        with open(plain_path, "w", encoding="utf-8") as f:
            f.write(plain)
        job["status"] = "done"
        job["output"] = os.path.basename(raw_path)
        job["plain_output"] = os.path.basename(plain_path)
        if proc.stderr.strip():
            job["log"].append(proc.stderr.strip()[:300])
    except subprocess.TimeoutExpired:
        job["status"] = "error"
        job["error"] = "chafa 执行超时（>300秒）"
    except Exception as e:  # noqa: BLE001
        job["status"] = "error"
        job["error"] = str(e)


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/convert")
def convert():
    f = request.files.get("file")
    if not f or not f.filename:
        return jsonify(error="请先选择文件"), 400

    src_ext = os.path.splitext(f.filename)[1].lower() or ".img"
    in_path = os.path.join(UPLOAD_DIR, uuid.uuid4().hex + src_ext)
    f.save(in_path)

    def _int(v, d):
        try:
            return int(v)
        except (TypeError, ValueError):
            return d

    p = {
        "symbols": request.form.get("symbols", "block"),
        "colors": request.form.get("colors", "full"),
        "cols": _int(request.form.get("cols"), 80),
        "rows": _int(request.form.get("rows"), 40),
        "bg": request.form.get("bg", "").strip(),
        "dither": request.form.get("dither", "none"),
        "scale": request.form.get("scale", "").strip(),
        "fg_only": request.form.get("fg_only", "0"),
        "invert": request.form.get("invert", "0"),
        "animate": request.form.get("animate", "0"),
    }

    job_id = uuid.uuid4().hex[:12]
    cmd = build_cmd(p, in_path)
    with JOBS_LOCK:
        JOBS[job_id] = {
            "id": job_id, "status": "queued", "progress": 0.0,
            "output": None, "plain_output": None, "error": None, "log": [],
            "cmd": cmd,
            "out_path": os.path.join(OUTPUT_DIR, job_id + ".txt"),
            "plain_path": os.path.join(OUTPUT_DIR, job_id + ".plain.txt"),
            "input_name": f.filename, "created": time.time(),
        }
        for k in list(JOBS):
            j = JOBS[k]
            if j["status"] in ("done", "error") and time.time() - j["created"] > 3600:
                JOBS.pop(k, None)
    threading.Thread(target=run_job, args=(job_id,), daemon=True).start()
    return jsonify(job_id=job_id)


@app.get("/api/status/<job_id>")
def status(job_id):
    job = JOBS.get(job_id)
    if not job:
        return jsonify(status="unknown"), 404
    return jsonify(
        status=job["status"],
        progress=job["progress"],
        output=job["output"],
        plain_output=job["plain_output"],
        error=job["error"],
        log=job["log"][-30:],
        cmd=" ".join(shlex.quote(x) for x in job["cmd"]),
    )


@app.get("/outputs/<name>")
def outputs(name):
    return send_from_directory(OUTPUT_DIR, name, as_attachment=request.args.get("dl") == "1")


@app.get("/uploads/<name>")
def uploads(name):
    return send_from_directory(UPLOAD_DIR, name)


def main():
    ap = argparse.ArgumentParser(description="Chafa GUI 后端")
    ap.add_argument("--port", type=int, default=5051)
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--open", action="store_true", help="启动后自动打开浏览器")
    args = ap.parse_args()

    url = "http://%s:%d" % (args.host, args.port)
    print("Chafa GUI 已启动: %s  (Ctrl+C 退出)" % url)
    if args.open:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()
    app.run(host=args.host, port=args.port, threaded=True, debug=False)


if __name__ == "__main__":
    main()
