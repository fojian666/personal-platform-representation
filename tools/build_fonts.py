#!/usr/bin/env python3
"""Subset the self-hosted Chinese display face (Huiwen Mincho, CC0) to the glyphs the site uses.

Source  : https://github.com/bosswnx/huiwenmincho-improved  (匯文明朝體.ttf, CC0-1.0)
Output  : site/assets/fonts/huiwen-mincho.woff2
Rule    : only non-ASCII glyphs (CJK ideographs + CJK punctuation) found in the pages and scripts.
          Latin stays with Newsreader / JetBrains Mono / PingFang from the CSS font stacks.
Engine  : pyftsubset (fonttools + brotli). Source font is cached in .fontcache/ (gitignored).
Run it after editing Chinese copy (deploy.sh does this automatically when pyftsubset exists).
"""
import os
import shutil
import subprocess
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_URL = "https://raw.githubusercontent.com/bosswnx/huiwenmincho-improved/main/%E5%8C%AF%E6%96%87%E6%98%8E%E6%9C%9D%E9%AB%94.ttf"
SRC = os.path.join(ROOT, ".fontcache", "huiwen-mincho-source.ttf")
OUT = os.path.join(ROOT, "site", "assets", "fonts", "huiwen-mincho.woff2")
INPUTS = ("site/index.html", "site/assets/js/main.js", "server/login.html")


def collect_chars():
    chars = set()
    for rel in INPUTS:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            chars.update(ch for ch in f.read() if ord(ch) > 0x7E and ch not in "\u200b\ufeff")
    return "".join(sorted(chars))


def download_source():
    os.makedirs(os.path.dirname(SRC), exist_ok=True)
    tmp = SRC + ".part"
    with urllib.request.urlopen(SRC_URL, timeout=60) as r, open(tmp, "wb") as f:
        shutil.copyfileobj(r, f)
    os.replace(tmp, SRC)


def main():
    tool = shutil.which("pyftsubset")
    if not tool:
        print("    font subset skipped: pyftsubset not found (keeping existing woff2)")
        return 0
    if not os.path.exists(SRC):
        try:
            print("    downloading Huiwen Mincho source (24 MB, cached afterwards) ...")
            download_source()
        except Exception as exc:
            print(f"    font subset skipped: cannot download source ({exc})")
            return 0
    text = collect_chars()
    out_dir = os.path.dirname(OUT)
    os.makedirs(out_dir, exist_ok=True)
    tmp = OUT + ".tmp.woff2"
    subprocess.run([
        tool, SRC, f"--text={text}", "--flavor=woff2", "--layout-features=*",
        "--no-hinting", "--desubroutinize", "--output-file=" + tmp,
    ], check=True)
    os.replace(tmp, OUT)
    print(f"    font subset: {len(text)} non-ASCII glyphs -> {os.path.getsize(OUT) // 1024} KB ({os.path.relpath(OUT, ROOT)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
