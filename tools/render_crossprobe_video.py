#!/usr/bin/env python3
"""Render Website Demo Video for Paper 07: CrossProbe (1280x720 @ 24fps, 30.0s)."""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS = 24
DURATION = 30.0
TOTAL_FRAMES = int(FPS * DURATION)  # 720 frames

BG_HEX = (10, 16, 26)
IVORY_BG = (250, 251, 253)
TEXT_MAIN = (242, 248, 255)
TEXT_SUB = (182, 204, 226)
TEXT_DIM = (124, 148, 174)
ACCENT_CYAN = (56, 189, 248)
ACCENT_TEAL = (45, 212, 191)
ACCENT_AMBER = (251, 191, 36)
ACCENT_VIOLET = (167, 139, 250)


def load_font(kind, size):
    paths = {
        "sans": [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
            "/System/Library/Fonts/SFNS.ttf",
        ],
        "regular": [
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
            "/System/Library/Fonts/SFNS.ttf",
        ],
        "mono": [
            "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
            "/usr/share/fonts/truetype/liberation/LiberationMono-Regular.ttf",
            "/System/Library/Fonts/SFNSMono.ttf",
        ],
    }[kind]
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


FONTS = {
    "hero": load_font("sans", 54),
    "h1": load_font("regular", 26),
    "h2": load_font("sans", 20),
    "body": load_font("regular", 16),
    "small": load_font("regular", 14),
    "caption": load_font("regular", 15),
    "mono_md": load_font("mono", 14),
    "mono_sm": load_font("mono", 12),
    "mono_xs": load_font("mono", 11),
    "kpi": load_font("sans", 42),
}


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease_out_cubic(t):
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def lerp_rgb(c1, c2, t):
    t = clamp(t)
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


def make_base_bg():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.full((H, W), BG_HEX[0], dtype=np.float32)
    g = np.full((H, W), BG_HEX[1], dtype=np.float32)
    b = np.full((H, W), BG_HEX[2], dtype=np.float32)

    d1 = np.exp(-(((xx - W * 0.16) ** 2) / (520 ** 2) + ((yy - H * 0.16) ** 2) / (360 ** 2)))
    r += d1 * 18; g += d1 * 58; b += d1 * 92
    d2 = np.exp(-(((xx - W * 0.84) ** 2) / (520 ** 2) + ((yy - H * 0.84) ** 2) / (350 ** 2)))
    r += d2 * 44; g += d2 * 30; b += d2 * 68

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (56, 189, 248, 12)
    for x in range(0, W, 48):
        dr.line([(x, 0), (x, H)], fill=grid_col, width=1)
    for y in range(0, H, 48):
        dr.line([(0, y), (W, y)], fill=grid_col, width=1)
    return Image.alpha_composite(img, overlay)


def round_mask(w, h, radius):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return m


def fit_contain_card(path, box_w, box_h, pad=10, bg=IVORY_BG):
    src = Image.open(path).convert("RGBA")
    inner_w, inner_h = box_w - pad * 2, box_h - pad * 2
    scale = min(inner_w / src.width, inner_h / src.height)
    nw, nh = max(1, int(round(src.width * scale))), max(1, int(round(src.height * scale)))
    resized = src.resize((nw, nh), Image.Resampling.LANCZOS)
    card = Image.new("RGBA", (box_w, box_h), (*bg, 255))
    ox = (box_w - nw) // 2
    oy = (box_h - nh) // 2
    card.paste(resized, (ox, oy), resized)
    return card


def draw_pill(dr, xy, text, font, fg, bg, border=None, pad_x=14, pad_y=6, radius=999):
    x, y = xy
    tb = dr.textbbox((0, 0), text, font=font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    bw, bh = tw + pad_x * 2, th + pad_y * 2
    r_eff = min(radius, bh // 2)
    dr.rounded_rectangle([x, y, x + bw, y + bh], radius=r_eff, fill=bg, outline=border, width=1 if border else 0)
    dr.text((x + pad_x - tb[0], y + pad_y - tb[1]), text, font=font, fill=fg)
    return bw, bh


def draw_centered_text(dr, y, text, font, fill):
    tb = dr.textbbox((0, 0), text, font=font)
    tw = tb[2] - tb[0]
    dr.text(((W - tw) // 2 - tb[0], y - tb[1]), text, font=font, fill=fill)
    return tb[3] - tb[1]


def draw_hud(dr, tag_text, progress):
    dr.rectangle([0, 0, W, 54], fill=(12, 20, 34, 232))
    dr.line([(0, 54), (W, 54)], fill=(56, 189, 248, 60), width=1)
    dr.text((36, 19), "CROSSPROBE · PAPER 07", font=FONTS["mono_md"], fill=ACCENT_CYAN)

    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 13), tag_text, FONTS["mono_sm"],
        fg=(228, 246, 255), bg=(18, 42, 66, 232), border=(56, 189, 248, 130),
        pad_x=14, pad_y=6
    )
    dr.text((W - 216, 19), "RESEARCH ARCHIVE · 2026", font=FONTS["mono_sm"], fill=TEXT_DIM)

    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_CYAN)


def draw_caption_bar(dr, text_en):
    y0 = H - 62
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(14, 24, 38, 238), outline=(56, 189, 248, 62), width=1)
    draw_centered_text(dr, y0 + 15, text_en, FONTS["caption"], (228, 244, 255))


def paste_figure(canvas, fig_img, x, y, radius=14, border_col=(56, 189, 248, 140)):
    w, h = fig_img.size
    m = round_mask(w, h, radius)
    canvas.paste(fig_img, (x, y), m)
    dr = ImageDraw.Draw(canvas)
    dr.rounded_rectangle([x, y, x + w - 1, y + h - 1], radius=radius, outline=border_col, width=2)


def load_assets(fig_dir):
    return {
        "protocol": fit_contain_card(os.path.join(fig_dir, "fig1_protocol.png"), 1168, 430, pad=12),
        "main_roc": fit_contain_card(os.path.join(fig_dir, "fig2_main_roc.png"), 376, 512, pad=10),
        "ablation": fit_contain_card(os.path.join(fig_dir, "fig3_ablation.png"), 376, 512, pad=10),
        "robust": fit_contain_card(os.path.join(fig_dir, "fig4_robustness.png"), 726, 488, pad=10),
        "budget": fit_contain_card(os.path.join(fig_dir, "fig5_budget.png"), 456, 260, pad=10),
    }


def render_scene_1(base_bg, local_t):
    """0.0s - 4.0s: Title & Core Insight."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)

    a1 = ease_out_cubic(local_t / 0.55)
    a2 = ease_out_cubic((local_t - 0.22) / 0.6)
    a3 = ease_out_cubic((local_t - 0.55) / 0.6)
    a4 = ease_out_cubic((local_t - 0.95) / 0.6)

    lw = int(460 * a1)
    if lw > 2:
        dr.line([(W // 2 - lw // 2, 112), (W // 2 + lw // 2, 112)], fill=(56, 189, 248, 190), width=2)

    kicker = "RESEARCH ARCHIVE · PAPER 07 · MULTI-AGENT NLP & PROVENANCE"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    draw_pill(
        dr, ((W - kw) // 2, 134 + int((1 - a1) * 14)), kicker, FONTS["mono_sm"],
        fg=ACCENT_CYAN, bg=(16, 40, 64, int(230 * a1)), border=(56, 189, 248, int(145 * a1)),
        pad_x=16, pad_y=7
    )

    y_off2 = int((1 - a2) * 18)
    draw_centered_text(dr, 198 + y_off2, "Same Facts, Same Source?", FONTS["hero"], lerp_rgb(BG_HEX, TEXT_MAIN, a2))
    draw_centered_text(
        dr, 276 + y_off2,
        "Multi-Agent Cross-Probing for Textual Dependence under Restricted Access",
        FONTS["h1"], lerp_rgb(BG_HEX, (186, 226, 250), a2)
    )

    if a3 > 0.05:
        bx0, by0, bx1, by1 = 112, 342 + int((1 - a3) * 12), W - 112, 418 + int((1 - a3) * 12)
        dr.rounded_rectangle(
            [bx0, by0, bx1, by1], radius=12,
            fill=(16, 28, 44, int(238 * a3)), outline=(56, 189, 248, int(130 * a3)), width=1
        )
        draw_centered_text(
            dr, by0 + 14,
            "Insight: Reciprocal probing of 4 concrete non-headline details separates rewrites from independent coverage",
            FONTS["body"], lerp_rgb(BG_HEX, ACCENT_CYAN, a3)
        )
        draw_centered_text(
            dr, by0 + 42,
            "One-round 8-call protocol tested across 9 open-weight configs (8 checkpoints, 5 model families) under siloed text access.",
            FONTS["small"], lerp_rgb(BG_HEX, TEXT_SUB, a3)
        )

    badges = [
        ("9/9 vs Passive (+6.61 pp)", ACCENT_CYAN),
        ("9/9 vs AlignScore (+8.71 pp)", ACCENT_TEAL),
        ("82.27% Primary AUROC", ACCENT_AMBER),
        ("8-Call Fixed Budget", ACCENT_VIOLET),
    ]
    if a4 > 0.05:
        total_w = 0
        widths = []
        for label, _ in badges:
            tb = dr.textbbox((0, 0), label, font=FONTS["mono_sm"])
            bw = (tb[2] - tb[0]) + 28
            widths.append(bw)
            total_w += bw
        gap = 14
        total_w += gap * (len(badges) - 1)
        x = (W - total_w) // 2
        y = 468 + int((1 - a4) * 14)
        for (label, col), bw in zip(badges, widths):
            draw_pill(
                dr, (x, y), label, FONTS["mono_sm"],
                fg=lerp_rgb(BG_HEX, col, a4),
                bg=(16, 30, 48, int(230 * a4)),
                border=(col[0], col[1], col[2], int(140 * a4)),
                pad_x=14, pad_y=8
            )
            x += bw + gap

    draw_caption_bar(dr, "CrossProbe: Formalizing Restricted-Access Provenance Probing for Multi-Agent Text Auditing")
    return img


def render_scene_2(base_bg, assets, local_t, dur, prog):
    """4.0s - 11.5s: Protocol Overview (Figure 1)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "01 · RESTRICTED-ACCESS CROSSPROBE PROTOCOL", prog)

    a = ease_out_cubic(local_t / 0.65)
    y_off = int((1 - a) * 20)
    draw_centered_text(
        dr, 72 + y_off,
        "Siloed Local Agents · Public Summary + 4 Concrete Details · 8 Reciprocal Verification Calls",
        FONTS["h2"], lerp_rgb(BG_HEX, TEXT_MAIN, a)
    )

    paste_figure(img, assets["protocol"], 56, 118 + y_off, radius=14, border_col=(56, 189, 248, int(155 * a)))

    # Bottom strip pills
    a2 = ease_out_cubic((local_t - 0.8) / 0.6)
    if a2 > 0.05:
        pills = [
            ("Private Article <= 768 tok", ACCENT_CYAN),
            ("No Raw Text Centralization", ACCENT_TEAL),
            ("4 Concrete Non-Headline Slots", ACCENT_AMBER),
            ("Zero Extra Training", ACCENT_VIOLET),
        ]
        x = 56
        y = 570 + int((1 - a2) * 10)
        for text, col in pills:
            bw, _ = draw_pill(
                dr, (x, y), text, FONTS["mono_sm"],
                fg=lerp_rgb(BG_HEX, col, a2), bg=(16, 30, 48, int(230 * a2)),
                border=(col[0], col[1], col[2], int(130 * a2)), pad_x=14, pad_y=7
            )
            x += bw + 14

    draw_caption_bar(dr, "Each agent keeps its article private and cross-verifies peer-extracted concrete details under a fixed 8-call budget.")
    return img


def render_scene_3(base_bg, assets, local_t, dur, prog):
    """11.5s - 19.0s: Main ROC & Component Sensitivity (Figures 2 & 3)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "02 · PRIMARY RANKING & MECHANISM ABLATION", prog)

    a1 = ease_out_cubic(local_t / 0.6)
    a2 = ease_out_cubic((local_t - 0.35) / 0.6)
    a3 = ease_out_cubic((local_t - 0.7) / 0.6)

    paste_figure(img, assets["main_roc"], 44, 78 + int((1 - a1) * 18), radius=14, border_col=(56, 189, 248, int(150 * a1)))
    paste_figure(img, assets["ablation"], 444, 78 + int((1 - a2) * 18), radius=14, border_col=(45, 212, 191, int(150 * a2)))

    # Right insight column
    rx, rw = 846, 390
    cards = [
        ("82.27% AUROC", "PRIMARY QWEN2.5-7B (BF16)", "Outperforms LLM Judge (71.20%), AlignScore (71.84%) & Generic (70.23%) on Main Test (N=97).", ACCENT_CYAN),
        ("EXTRACTOR > VERIFIER", "2x2 ROLE SWAP FINDING", "Swapping Q2.5-7B and OLMo-7B shows extraction quality dominates verifier choice.", ACCENT_TEAL),
        ("VALID-SLOT COVERAGE", "MECHANISM DRIVER", "Concrete non-headline slots carry the provenance signal; generic probes lose specificity.", ACCENT_AMBER),
    ]
    cy = 88
    for idx, (head, tag, desc, col) in enumerate(cards):
        ci = ease_out_cubic((local_t - 0.5 - idx * 0.25) / 0.55)
        y = cy + idx * 168 + int((1 - ci) * 14)
        dr.rounded_rectangle(
            [rx, y, rx + rw, y + 148], radius=14,
            fill=(16, 28, 44, int(236 * ci)), outline=(col[0], col[1], col[2], int(130 * ci)), width=1
        )
        dr.text((rx + 18, y + 16), tag, font=FONTS["mono_xs"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((rx + 18, y + 38), head, font=FONTS["h2"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        # Wrap desc to 2-3 lines
        words = desc.split(" ")
        lines, cur = [], ""
        for w in words:
            cand = (cur + " " + w).strip()
            if dr.textbbox((0, 0), cand, font=FONTS["small"])[2] <= rw - 36:
                cur = cand
            else:
                lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
        for li, line in enumerate(lines[:3]):
            dr.text((rx + 18, y + 74 + li * 21), line, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(dr, "Figure 2 & Figure 3: CrossProbe lifts primary ranking to 82.27% AUROC; extraction quality drives performance.")
    return img


def render_scene_4(base_bg, assets, local_t, dur, prog):
    """19.0s - 25.5s: 9-Config Robustness & Probe Budget (Figures 4 & 5)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "03 · NINE-CONFIG ROBUSTNESS & EXTERNAL TRANSFER", prog)

    a1 = ease_out_cubic(local_t / 0.6)
    a2 = ease_out_cubic((local_t - 0.35) / 0.6)
    a3 = ease_out_cubic((local_t - 0.7) / 0.6)

    paste_figure(img, assets["robust"], 44, 88 + int((1 - a1) * 16), radius=14, border_col=(56, 189, 248, int(150 * a1)))
    paste_figure(img, assets["budget"], 788, 88 + int((1 - a2) * 16), radius=14, border_col=(251, 191, 36, int(145 * a2)))

    # Bottom right external transfer summary card
    bx, by, bw, bh = 788, 368 + int((1 - a3) * 14), 456, 208
    dr.rounded_rectangle(
        [bx, by, bx + bw, by + bh], radius=14,
        fill=(16, 28, 44, int(238 * a3)), outline=(45, 212, 191, int(135 * a3)), width=1
    )
    dr.text((bx + 20, by + 16), "CROSS-MODEL & EXTERNAL SUMMARY", font=FONTS["mono_xs"], fill=lerp_rgb(BG_HEX, ACCENT_TEAL, a3))
    bullets = [
        "9/9 runs beat train-selected passive (+6.61 pp avg)",
        "9/9 runs beat same-disclosure AlignScore (+8.71 pp)",
        "8/9 runs beat matched generic probing (+9.36 pp)",
        "Primary Ext-Det: 96.63% TPR (86/89) · Ext-Unl: 94.74%",
        "Strict merge gate: only 1/9 underpowered pass",
    ]
    for i, b in enumerate(bullets):
        dr.text((bx + 20, by + 46 + i * 29), "• " + b, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_MAIN if i < 3 else TEXT_SUB, a3))

    draw_caption_bar(dr, "Consistent ranking gains across 8 open-weight checkpoints (5 families), while strict automatic merging remains unreliable.")
    return img


def render_scene_5(base_bg, local_t, prog):
    """25.5s - 30.0s: Key Takeaways & Summary KPIs."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "04 · KEY RESULTS & TAKEAWAY", prog)

    a0 = ease_out_cubic(local_t / 0.5)
    draw_centered_text(
        dr, 86 + int((1 - a0) * 14),
        "Separate Factual Corroboration, Pairwise Ranking & Automated Merge Decisions",
        FONTS["h1"], lerp_rgb(BG_HEX, TEXT_MAIN, a0)
    )

    cards = [
        ("70.92%", "9-CONFIG MACRO AUROC", "+6.61 pp vs passive (9/9) · +8.71 pp vs AlignScore (9/9)", ACCENT_CYAN),
        ("82.27%", "PRIMARY QWEN2.5-7B (BF16)", "Main Test (N=97): beats LLM Judge 71.20% & Generic 70.23%", ACCENT_TEAL),
        ("96.63%", "EXTERNAL DETECTED RECALL", "86/89 on Ext-Det & 94.74% AUROC on Ext-Unl (primary)", ACCENT_AMBER),
        ("1 / 9", "STRICT MERGE GATE PASSES", "Deploy CrossProbe as a triage layer, not unsupervised merging", ACCENT_VIOLET),
    ]
    cw, ch, gap_x, gap_y = 564, 180, 32, 24
    sx = (W - (cw * 2 + gap_x)) // 2
    sy = 166
    for idx, (val, title, sub, col) in enumerate(cards):
        ci = ease_out_cubic((local_t - idx * 0.14) / 0.5)
        r_idx, c_idx = divmod(idx, 2)
        cx = sx + c_idx * (cw + gap_x)
        cy = sy + r_idx * (ch + gap_y) + int((1 - ci) * 16)
        dr.rounded_rectangle(
            [cx, cy, cx + cw, cy + ch], radius=16,
            fill=(16, 28, 44, int(240 * ci)),
            outline=(col[0], col[1], col[2], int(135 * ci)), width=1
        )
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(235 * ci)))
        dr.text((cx + 40, cy + 22), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 88), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 120), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(dr, "Same Facts, Same Source? Multi-Agent Cross-Probing under Restricted Access  ·  Research Archive Paper 07")
    return img


def render_frame(frame_idx, base_bg, assets):
    t = frame_idx / FPS
    prog = frame_idx / max(1, TOTAL_FRAMES - 1)
    if t < 4.0:
        img = render_scene_1(base_bg, t)
    elif t < 11.5:
        img = render_scene_2(base_bg, assets, t - 4.0, 7.5, prog)
    elif t < 19.0:
        img = render_scene_3(base_bg, assets, t - 11.5, 7.5, prog)
    elif t < 25.5:
        img = render_scene_4(base_bg, assets, t - 19.0, 6.5, prog)
    else:
        img = render_scene_5(base_bg, t - 25.5, prog)
    return img.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--fig-dir", default="/working_dir/c_978301a462791ada/p7_figs")
    ap.add_argument("--out-dir", default="/working_dir/c_978301a462791ada/p7_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    assets = load_assets(args.fig_dir)

    if args.keyframes_only:
        samples = [
            ("p7_kf1_title.png", int(2.6 * FPS)),
            ("p7_kf2_protocol.png", int(7.5 * FPS)),
            ("p7_kf3_ablation.png", int(16.0 * FPS)),
            ("p7_kf4_robust.png", int(22.5 * FPS)),
            ("p7_kf5_summary.png", int(28.5 * FPS)),
        ]
        for fname, fidx in samples:
            outp = os.path.join(args.out_dir, fname)
            render_frame(fidx, base_bg, assets).save(outp)
            print("Saved keyframe:", outp)
        return

    for fidx in range(TOTAL_FRAMES):
        im = render_frame(fidx, base_bg, assets)
        im.save(os.path.join(args.out_dir, f"frame_{fidx:04d}.jpg"), quality=92, subsampling=0)
        if fidx % 120 == 0 or fidx == TOTAL_FRAMES - 1:
            print(f"P7 Rendered {fidx + 1}/{TOTAL_FRAMES}")


if __name__ == "__main__":
    main()
