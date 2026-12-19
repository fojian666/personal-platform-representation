#!/usr/bin/env python3
"""Subset the self-hosted Chinese face (LXGW WenKai, SIL OFL 1.1) to the glyphs the site uses.

Sources : https://github.com/lxgw/LxgwWenKai/releases/tag/v1.530
          LXGWWenKai-Regular.ttf (body) + LXGWWenKai-Medium.ttf (display headings)
Outputs : site/assets/fonts/lxgw-wenkai-regular.woff2
          site/assets/fonts/lxgw-wenkai-medium.woff2
Rule    : only non-ASCII glyphs (CJK ideographs + CJK punctuation) found in the pages and scripts.
          Latin stays with Newsreader / JetBrains Mono / PingFang from the CSS font stacks.
Engine  : pyftsubset (fonttools + brotli). Source fonts are cached in .fontcache/ (gitignored).
Run it after editing Chinese copy (deploy.sh does this automatically when pyftsubset exists).
"""
import os
import shutil
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_URL = "https://github.com/lxgw/LxgwWenKai/releases/download/v1.530"
CACHE_DIR = os.path.join(ROOT, ".fontcache")
OUT_DIR = os.path.join(ROOT, "site", "assets", "fonts")
FONTS = (
    # remote asset, cached source, output woff2 (body 400 / display 500)
    ("LXGWWenKai-Regular.ttf", "lxgwwenkai-regular.ttf", "lxgw-wenkai-regular.woff2"),
    ("LXGWWenKai-Medium.ttf", "lxgwwenkai-medium.ttf", "lxgw-wenkai-medium.woff2"),
)
INPUTS = ("site/index.html", "site/assets/js/main.js", "server/login.html")


def collect_chars():
    chars = set()
    for rel in INPUTS:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            chars.update(ch for ch in f.read() if ord(ch) > 0x7E and ch not in "\u200b\ufeff")
    return "".join(sorted(chars))


def download(url, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = dst + ".part"
    with urllib.request.urlopen(url, timeout=90) as r, open(tmp, "wb") as f:
        shutil.copyfileobj(r, f)
    os.replace(tmp, dst)


def main():
    tool = shutil.which("pyftsubset")
    if not tool:
        print("    font subset skipped: pyftsubset not found (keeping existing woff2)")
        return 0
    text = collect_chars()
    os.makedirs(OUT_DIR, exist_ok=True)
    for remote, cache_name, out_name in FONTS:
        src = os.path.join(CACHE_DIR, cache_name)
        out = os.path.join(OUT_DIR, out_name)
        if not os.path.exists(src):
            try:
                print(f"    downloading {remote} (25 MB, cached afterwards) ...")
                download(f"{BASE_URL}/{remote}", src)
            except Exception as exc:
                print(f"    font subset skipped for {out_name}: cannot download source ({exc})")
                continue
        tmp = out + ".tmp.woff2"
        subprocess.run([
            tool, src, f"--text={text}", "--flavor=woff2", "--layout-features=*",
            "--no-hinting", "--desubroutinize", "--output-file=" + tmp,
        ], check=True)
        os.replace(tmp, out)
        print(f"    font subset: {len(text)} non-ASCII glyphs -> {os.path.getsize(out) // 1024} KB ({os.path.relpath(out, ROOT)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
