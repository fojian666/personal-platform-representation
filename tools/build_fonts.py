#!/usr/bin/env python3
"""Subset the self-hosted webfonts to the glyphs the site actually uses.

Chinese : LXGW WenKai (SIL OFL 1.1, v1.530) — Regular (body) + Medium (display headings)
          -> site/assets/fonts/lxgw-wenkai-regular.woff2 / lxgw-wenkai-medium.woff2
          only non-ASCII glyphs (CJK ideographs + CJK punctuation) are kept; Latin stays with
          EB Garamond / SF Pro / PingFang from the CSS stacks.
Latin   : EB Garamond variable (SIL OFL 1.1) — Roman + Italic (wght 400..800)
          -> site/assets/fonts/ebgaramond-roman.woff2 / ebgaramond-italic.woff2
          every non-CJK character used by the pages and scripts (ASCII, punctuation, symbols).

Engine  : pyftsubset (fonttools + brotli). Source fonts are cached in .fontcache/ (gitignored).
Run it after editing copy (deploy.sh does this automatically when pyftsubset exists).
"""
import os
import re
import shutil
import subprocess
import sys
import urllib.request
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE_DIR = os.path.join(ROOT, ".fontcache")
OUT_DIR = os.path.join(ROOT, "site", "assets", "fonts")
INPUTS = ("site/index.html", "site/assets/js/archive-data.js", "site/assets/js/main.js", "site/assets/js/method-lab.js", "server/login.html", "tools/i18n/en.html")
CJK_INPUTS = ("site/index.html", "site/assets/js/archive-data.js", "site/assets/js/main.js", "site/assets/js/method-lab.js", "server/login.html")

WENKAI_BASE = "https://github.com/lxgw/LxgwWenKai/releases/download/v1.530"
WENKAI_FONTS = (
    # remote asset, cached source, output woff2
    ("LXGWWenKai-Regular.ttf", "lxgwwenkai-regular.ttf", "lxgw-wenkai-regular.woff2"),
    ("LXGWWenKai-Medium.ttf", "lxgwwenkai-medium.ttf", "lxgw-wenkai-medium.woff2"),
)
EBG_BASE = "https://github.com/google/fonts/raw/main/ofl/ebgaramond"
EBG_FONTS = (
    ("EBGaramond%5Bwght%5D.ttf", "ebgaramond-roman.ttf", "ebgaramond-roman.woff2"),
    ("EBGaramond-Italic%5Bwght%5D.ttf", "ebgaramond-italic.ttf", "ebgaramond-italic.woff2"),
)


def collect(chars, files):
    for rel in files:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            chars.update(ch for ch in f.read() if ch not in "\u200b\ufeff")
    return chars


def collect_cjk():
    chars = set()
    for rel in CJK_INPUTS:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            chars.update(ch for ch in f.read() if ord(ch) > 0x7E and ch not in "\u200b\ufeff")
    return "".join(sorted(chars))


def collect_latin():
    chars = set()
    for rel in INPUTS:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            chars.update(ch for ch in f.read() if ord(ch) < 0x2E80 and ch not in "\u200b\ufeff")
    return "".join(sorted(chars))


def ensure_source(url, dst):
    if os.path.exists(dst):
        return True
    try:
        print(f"    downloading {os.path.basename(dst)} (cached afterwards) ...")
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        tmp = dst + ".part"
        with urllib.request.urlopen(url, timeout=120) as r, open(tmp, "wb") as f:
            shutil.copyfileobj(r, f)
        os.replace(tmp, dst)
        return True
    except Exception as exc:
        print(f"    skipped {os.path.basename(dst)}: cannot download source ({exc})")
        return False


def _find_subset_cmd():
    """Find a Python interpreter or pyftsubset binary with both fontTools and brotli."""
    candidates = [sys.executable, "/opt/homebrew/bin/python3", "/usr/local/bin/python3", "/usr/bin/python3"]
    seen = set()
    for py in candidates:
        if not py or py in seen or not os.path.isfile(py) or not os.access(py, os.X_OK):
            continue
        seen.add(py)
        probe = subprocess.run(
            [py, "-c", "import fontTools.subset, brotli"],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        if probe.returncode == 0:
            return [py, "-m", "fontTools.subset"]
    return None


def subset(cmd_prefix, src, out, text, label):
    import tempfile
    tmp = out + ".tmp.woff2"
    with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".txt", delete=False) as tf:
        tf.write(text)
        txt_path = tf.name
    try:
        subprocess.run(
            cmd_prefix + [
                src, f"--text-file={txt_path}", "--flavor=woff2", "--layout-features=*",
                "--no-hinting", "--output-file=" + tmp,
            ],
            check=True,
        )
        os.replace(tmp, out)
    finally:
        for p in (txt_path, tmp):
            if os.path.exists(p) and p != out:
                try:
                    os.unlink(p)
                except OSError:
                    pass
    print(f"    {label}: {len(text)} glyphs -> {os.path.getsize(out) // 1024} KB ({os.path.relpath(out, ROOT)})")


def main():
    tool = _find_subset_cmd()
    if not tool:
        print("    font subset skipped: fontTools+brotli not available in local Python (keeping existing woff2)")
        return 0
    os.makedirs(OUT_DIR, exist_ok=True)
    cjk = collect_cjk()
    for remote, cache_name, out_name in WENKAI_FONTS:
        src = os.path.join(CACHE_DIR, cache_name)
        if not ensure_source(f"{WENKAI_BASE}/{remote}", src):
            continue
        subset(tool, src, os.path.join(OUT_DIR, out_name), cjk, f"WenKai {out_name}")
    latin = collect_latin()
    for remote, cache_name, out_name in EBG_FONTS:
        src = os.path.join(CACHE_DIR, cache_name)
        if not ensure_source(f"{EBG_BASE}/{remote}", src):
            continue
        subset(tool, src, os.path.join(OUT_DIR, out_name), latin, f"EB Garamond {out_name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
