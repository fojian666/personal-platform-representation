#!/usr/bin/env python3
"""Subset the self-hosted webfonts to the glyphs the site actually uses.

Chinese : LXGW WenKai (SIL OFL 1.1, v1.530) — Regular (body) + Medium (display headings)
          -> site/assets/fonts/lxgw-wenkai-regular.woff2 / lxgw-wenkai-medium.woff2
          only non-ASCII glyphs (CJK ideographs + CJK punctuation) are kept; Latin stays with
          EB Garamond / JetBrains Mono / PingFang from the CSS stacks.
Display : Zhuque Fangsong (朱雀仿宋, SIL OFL 1.1, v0.212) — used for the Chinese hero title
          -> site/assets/fonts/zhuque-fangsong-regular.woff2
          subset to the characters of the zh <h1 class="hero-title-zh"> only (a few glyphs);
          the italic-looking slant is a 9deg CSS skew on .line-in, echoing EB Garamond Italic.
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
INPUTS = ("site/index.html", "site/assets/js/main.js", "server/login.html", "tools/i18n/en.html")
CJK_INPUTS = ("site/index.html", "site/assets/js/main.js", "server/login.html")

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
ZHUQUE_URL = "https://github.com/TrionesType/zhuque/releases/download/v0.212/ZhuqueFangsong-v0.212.zip"
ZHUQUE_ZIP = "ZhuqueFangsong-v0.212.zip"
ZHUQUE_CACHE = "zhuquefangsong-regular.ttf"
ZHUQUE_OUT = "zhuque-fangsong-regular.woff2"
DISPLAY_FALLBACK_TEXT = "新程共启科创同行"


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


def collect_display():
    """Characters of the Chinese hero title (keeps the subset tiny and always in sync with copy)."""
    with open(os.path.join(ROOT, "site", "index.html"), encoding="utf-8") as f:
        page = f.read()
    m = re.search(r'<h1[^>]*hero-title-zh[^>]*>(.*?)</h1>', page, re.S)
    raw = re.sub(r"<[^>]+>", "", m.group(1)) if m else DISPLAY_FALLBACK_TEXT
    chars = {ch for ch in raw if ch.strip()}
    return "".join(sorted(chars)) or DISPLAY_FALLBACK_TEXT


def ensure_zhuque_source():
    """Download the official release zip once and keep only the TTF we subset."""
    dst = os.path.join(CACHE_DIR, ZHUQUE_CACHE)
    if os.path.exists(dst):
        return dst
    zip_path = os.path.join(CACHE_DIR, ZHUQUE_ZIP)
    if not ensure_source(ZHUQUE_URL, zip_path):
        return None
    try:
        with zipfile.ZipFile(zip_path) as z:
            data = z.read("ZhuqueFangsong-Regular.ttf")
        tmp = dst + ".part"
        with open(tmp, "wb") as f:
            f.write(data)
        os.replace(tmp, dst)
        return dst
    except Exception as exc:
        print(f"    skipped {ZHUQUE_CACHE}: cannot extract source ({exc})")
        return None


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


def subset(tool, src, out, text, label):
    tmp = out + ".tmp.woff2"
    subprocess.run([
        tool, src, f"--text={text}", "--flavor=woff2", "--layout-features=*",
        "--no-hinting", "--output-file=" + tmp,
    ], check=True)
    os.replace(tmp, out)
    print(f"    {label}: {len(text)} glyphs -> {os.path.getsize(out) // 1024} KB ({os.path.relpath(out, ROOT)})")


def main():
    tool = shutil.which("pyftsubset")
    if not tool:
        print("    font subset skipped: pyftsubset not found (keeping existing woff2)")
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
    display = collect_display()
    src = ensure_zhuque_source()
    if src:
        subset(tool, src, os.path.join(OUT_DIR, ZHUQUE_OUT), display, f"Zhuque Fangsong {ZHUQUE_OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
