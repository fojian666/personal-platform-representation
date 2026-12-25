#!/usr/bin/env python3
"""Build the runtime translation table for the single-page bilingual site.

Inputs : site/index.html (Chinese base; DOM structure is the key source)
         tools/i18n/en.html (English reference page; keep it updated when copy changes)
Output : site/assets/js/i18n-data.js  (window.ARCHIVE_I18N)

How it works: the two pages share an almost identical DOM. Elements are addressed by
their child-index path from <body> (e.g. "2.0.1"), so no attributes are injected into
the HTML. Each entry stores only what differs between languages:
  - text  : element.textContent replacement (leaf elements)
  - texts : direct-text / tail slots (mixed content such as "查看详情 " + <svg>)
  - html  : innerHTML replacement (blocks whose child markup differs, e.g. hero lines)
  - attrs : translatable attributes (alt, aria-label, title, placeholder)
Dynamic subtrees written by main.js are skipped: #modal, #paperCounter, #loaderCount,
#motionToggle, [data-scramble], [data-count], .cursor, scripts/styles.
"""
import json
import os
import re
import sys
from lxml import html as LH

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ZH_PATH = os.path.join(ROOT, "site", "index.html")
EN_PATH = os.path.join(ROOT, "tools", "i18n", "en.html")
OUT_PATH = os.path.join(ROOT, "site", "assets", "js", "i18n-data.js")
ATTR_NAMES = ("alt", "aria-label", "title", "placeholder")
SKIP_IDS = {"modal", "paperCounter", "motionToggle", "loaderCount", "loaderBar"}
SKIP_TAGS = {"script", "style", "noscript", "head", "title", "meta", "link", "template"}


def tag(el):
    return el.tag.split("}")[-1].lower() if isinstance(el.tag, str) else ""


def elems(el):
    return [c for c in el if isinstance(c.tag, str)]


def norm(s):
    return re.sub(r"\s+", " ", s or "").strip()


def skip(el):
    if tag(el) in SKIP_TAGS:
        return True
    if el.get("id") in SKIP_IDS:
        return True
    if el.get("data-scramble") is not None or el.get("data-count") is not None:
        return True
    if "cursor" in (el.get("class") or "").split():
        return True
    return False


def inner_html(el):
    parts = [el.text or ""]
    for c in elems(el):
        parts.append(LH.tostring(c, encoding="unicode", with_tail=True))
    return "".join(parts)


def head_value(root, xpath):
    found = root.xpath(xpath)
    return found[0] if found else None


def main():
    za = LH.parse(ZH_PATH).getroot()
    zb = LH.parse(EN_PATH).getroot()
    entries = []
    stats = {"text": 0, "texts": 0, "html": 0, "attrs": 0}
    warnings = []

    def add(path, zh, en, kind):
        entries.append({"path": path, "tag": kind[0], "zh": zh, "en": en})
        stats[kind[1]] += 1

    def walk(a, b, path, idx):
        ta, tb = tag(a), tag(b)
        if ta != tb:
            warnings.append(f"tag mismatch at {path}: {ta} vs {tb}")
            return
        if skip(a):
            return
        ca, cb = elems(a), elems(b)
        # a) structural mismatch -> whole innerHTML swap (warn so drift is caught in CI/deploy)
        if [tag(c) for c in ca] != [tag(c) for c in cb]:
            warnings.append(
                f"structure mismatch -> html fallback at {path}: "
                f"{[tag(c) for c in ca]} vs {[tag(c) for c in cb]}"
            )
            add(path, {"html": inner_html(a)}, {"html": inner_html(b)}, (ta, "html"))
            return
        zh, en = {}, {}
        # b) leaf: plain element.text
        if not ca:
            if norm(a.text) != norm(b.text):
                zh["text"] = a.text or ""
                en["text"] = b.text or ""
        else:
            # c) mixed content: compare direct text + tails slot by slot
            za_slots = [a.text] + [c.tail for c in ca]
            zb_slots = [b.text] + [c.tail for c in cb]
            if any(norm(x) != norm(y) for x, y in zip(za_slots, zb_slots)):
                zh["texts"] = [x or "" for x in za_slots]
                en["texts"] = [y or "" for y in zb_slots]
        # d) attributes
        attrs_zh, attrs_en = {}, {}
        for k in ATTR_NAMES:
            va, vb = a.get(k), b.get(k)
            if va != vb and (va is not None or vb is not None):
                attrs_zh[k] = va
                attrs_en[k] = vb
        if attrs_zh:
            zh["attrs"] = attrs_zh
            en["attrs"] = attrs_en
        if zh:
            kinds = []
            if "html" in zh: kinds.append("html")
            if "text" in zh: kinds.append("text")
            if "texts" in zh: kinds.append("texts")
            if "attrs" in zh: kinds.append("attrs")
            entries.append({"path": path, "tag": ta, "zh": zh, "en": en})
            for k in kinds:
                stats[k] += 1
        # e) recurse children
        for i, (x, y) in enumerate(zip(ca, cb)):
            walk(x, y, f"{path}.{i}" if path else str(i), idx + 1)

    body_a, body_b = za.find("body"), zb.find("body")
    top_a = [c for c in elems(body_a) if tag(c) not in SKIP_TAGS]
    top_b = [c for c in elems(body_b) if tag(c) not in SKIP_TAGS]
    if [tag(c) for c in top_a] != [tag(c) for c in top_b]:
        warnings.append(
            "top-level body elements differ (non-script): "
            f"{[tag(c) for c in top_a]} vs {[tag(c) for c in top_b]}"
        )
    for i, (x, y) in enumerate(zip(elems(body_a), elems(body_b))):
        walk(x, y, str(i), 0)

    def head_pair(xpath_zh, xpath_en=None):
        a = head_value(za, xpath_zh)
        b = head_value(zb, xpath_en or xpath_zh)
        return [a, b]

    title_a = (za.xpath("//title/text()") or [""])[0]
    title_b = (zb.xpath("//title/text()") or [""])[0]
    desc_a = (za.xpath("//meta[@name='description']/@content") or [""])[0]
    desc_b = (zb.xpath("//meta[@name='description']/@content") or [""])[0]
    ogt_a = (za.xpath("//meta[@property='og:title']/@content") or [""])[0]
    ogt_b = (zb.xpath("//meta[@property='og:title']/@content") or [""])[0]
    ogd_a = (za.xpath("//meta[@property='og:description']/@content") or [""])[0]
    ogd_b = (zb.xpath("//meta[@property='og:description']/@content") or [""])[0]
    mca_a = (za.xpath("//button[contains(@class,'modal-close')]/@aria-label") or [""])[0]
    mca_b = (zb.xpath("//button[contains(@class,'modal-close')]/@aria-label") or [""])[0]

    data = {
        "meta": {
            "title": {"zh": title_a, "en": title_b},
            "description": {"zh": desc_a, "en": desc_b},
            "ogTitle": {"zh": ogt_a, "en": ogt_b},
            "ogDescription": {"zh": ogd_a, "en": ogd_b},
            "modalCloseAria": {"zh": mca_a, "en": mca_b},
        },
        "entries": entries,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write("/* Generated by tools/build_i18n.py - do not edit by hand. */\n")
        f.write("window.ARCHIVE_I18N = ")
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        f.write(";\n")
    print(f"entries={len(entries)} stats={stats} bytes={os.path.getsize(OUT_PATH)}")
    for w in warnings:
        print("WARN", w)
    if warnings:
        print(f"FAILED: {len(warnings)} i18n reference warning(s) - fix tools/i18n/en.html structure")
        sys.exit(1)


if __name__ == "__main__":
    main()
