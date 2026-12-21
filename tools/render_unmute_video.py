#!/usr/bin/env python3
"""Render Website Demo Video for Paper 05: UNMUTE (1280x720 @ 24fps, 30.0s)."""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS = 24
DURATION = 30.0
TOTAL_FRAMES = int(FPS * DURATION)  # 720 frames

FIG_DIR = "/Users/chenguangxi/大创第五篇/paper/figures"
ASSETS_PATHS = {
    "signed": os.path.join(FIG_DIR, "fig1_signed.png"),
    "results": os.path.join(FIG_DIR, "fig4_unmute_results.png"),
    "pareto": os.path.join(FIG_DIR, "fig_pareto_readouts.png"),
    "mech": os.path.join(FIG_DIR, "fig_unmute_mechanism_col.png"),
}

BG_HEX = (11, 10, 24)
CARD_BG = (20, 18, 40, 236)
CARD_BORDER = (167, 139, 250, 72)
IVORY_BG = (249, 249, 253)
TEXT_MAIN = (245, 243, 255)
TEXT_SUB = (182, 178, 214)
TEXT_DIM = (128, 124, 164)
ACCENT_VIOLET = (167, 139, 250)
ACCENT_CYAN = (56, 189, 248)
ACCENT_EMERALD = (52, 211, 153)
ACCENT_AMBER = (251, 191, 36)


def load_font(kind, size):
    paths = {
        "sans": ["/System/Library/Fonts/SFNS.ttf", "/System/Library/Fonts/HelveticaNeue.ttc"],
        "mono": ["/System/Library/Fonts/SFNSMono.ttf", "/System/Library/Fonts/Menlo.ttc"],
    }[kind]
    for p in paths:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


FONTS = {
    "hero": load_font("sans", 66),
    "h1": load_font("sans", 29),
    "h2": load_font("sans", 22),
    "body": load_font("sans", 17),
    "small": load_font("sans", 15),
    "caption": load_font("sans", 15),
    "mono_md": load_font("mono", 14),
    "mono_sm": load_font("mono", 12),
    "mono_xs": load_font("mono", 11),
    "kpi": load_font("sans", 44),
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

    d1 = np.exp(-(((xx - W * 0.18) ** 2) / (520 ** 2) + ((yy - H * 0.16) ** 2) / (360 ** 2)))
    r += d1 * 48; g += d1 * 26; b += d1 * 88
    d2 = np.exp(-(((xx - W * 0.84) ** 2) / (500 ** 2) + ((yy - H * 0.84) ** 2) / (340 ** 2)))
    r += d2 * 14; g += d2 * 48; b += d2 * 82

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (167, 139, 250, 12)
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
    dr.rounded_rectangle([x, y, x + bw, y + bh], radius=radius, fill=bg, outline=border, width=1 if border else 0)
    dr.text((x + pad_x - tb[0], y + pad_y - tb[1]), text, font=font, fill=fg)
    return bw, bh


def draw_centered_text(dr, y, text, font, fill):
    tb = dr.textbbox((0, 0), text, font=font)
    tw = tb[2] - tb[0]
    dr.text(((W - tw) // 2 - tb[0], y - tb[1]), text, font=font, fill=fill)
    return tb[3] - tb[1]


def draw_hud(dr, tag_text, progress):
    dr.rectangle([0, 0, W, 54], fill=(13, 12, 28, 228))
    dr.line([(0, 54), (W, 54)], fill=(167, 139, 250, 55), width=1)
    dr.text((36, 19), "UNMUTE · PAPER 05", font=FONTS["mono_md"], fill=ACCENT_VIOLET)

    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 13), tag_text, FONTS["mono_sm"],
        fg=(240, 236, 255), bg=(36, 28, 68, 228), border=(167, 139, 250, 125),
        pad_x=14, pad_y=6
    )
    dr.text((W - 216, 19), "RESEARCH ARCHIVE · 2026", font=FONTS["mono_sm"], fill=TEXT_DIM)

    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_VIOLET)


def draw_caption_bar(dr, text_en):
    y0 = H - 62
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(17, 15, 34, 236), outline=(167, 139, 250, 58), width=1)
    draw_centered_text(dr, y0 + 15, text_en, FONTS["caption"], (236, 234, 252))


def paste_figure(canvas, fig_img, x, y, radius=14, border_col=(167, 139, 250, 135)):
    w, h = fig_img.size
    m = round_mask(w, h, radius)
    canvas.paste(fig_img, (x, y), m)
    dr = ImageDraw.Draw(canvas)
    dr.rounded_rectangle([x, y, x + w - 1, y + h - 1], radius=radius, outline=border_col, width=2)


def load_assets():
    return {
        "signed": fit_contain_card(ASSETS_PATHS["signed"], 1168, 396, pad=10),
        "results": fit_contain_card(ASSETS_PATHS["results"], 700, 434, pad=10),
        "pareto": fit_contain_card(ASSETS_PATHS["pareto"], 452, 434, pad=10),
        "mech": fit_contain_card(ASSETS_PATHS["mech"], 420, 480, pad=10),
    }


def render_scene_1(base_bg, local_t):
    """0.0s - 4.0s: Title & Core Insight."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)

    a1 = ease_out_cubic(local_t / 0.55)
    a2 = ease_out_cubic((local_t - 0.22) / 0.6)
    a3 = ease_out_cubic((local_t - 0.55) / 0.6)

    lw = int(460 * a1)
    if lw > 2:
        dr.line([(W // 2 - lw // 2, 116), (W // 2 + lw // 2, 116)], fill=(167, 139, 250, 180), width=2)

    kicker = "RESEARCH ARCHIVE · PAPER 05 · NLP & MECHANISTIC INTERVENTION"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    draw_pill(
        dr, ((W - kw) // 2, 138 + int((1 - a1) * 14)), kicker, FONTS["mono_sm"],
        fg=ACCENT_VIOLET, bg=(30, 22, 58, int(228 * a1)), border=(167, 139, 250, int(140 * a1)),
        pad_x=16, pad_y=7
    )

    y_off2 = int((1 - a2) * 18)
    draw_centered_text(dr, 204 + y_off2, "UNMUTE", FONTS["hero"], lerp_rgb(BG_HEX, TEXT_MAIN, a2))
    draw_centered_text(
        dr, 290 + y_off2,
        "Beyond the Threshold: Unmuting Sarcasm in LLMs via Sparse MLP Masks",
        FONTS["h1"], lerp_rgb(BG_HEX, (214, 206, 248), a2)
    )

    if a3 > 0.05:
        bx0, by0, bx1, by1 = 132, 354 + int((1 - a3) * 12), W - 132, 424 + int((1 - a3) * 12)
        dr.rounded_rectangle(
            [bx0, by0, bx1, by1], radius=12,
            fill=(22, 19, 44, int(235 * a3)), outline=(167, 139, 250, int(125 * a3)), width=1
        )
        draw_centered_text(
            dr, by0 + 13,
            "Insight: Instruction tuning sharpens sarcasm ranking yet shifts decision thresholds downward",
            FONTS["body"], lerp_rgb(BG_HEX, ACCENT_VIOLET, a3)
        )
        draw_centered_text(
            dr, by0 + 39,
            "A single fixed last-layer sparse MLP mask — built from 128 unlabeled prompts — rescues +45,530 strict flips with 0 weight edits.",
            FONTS["small"], lerp_rgb(BG_HEX, TEXT_SUB, a3)
        )

    badges = [
        ("+45,530 Net Rescues", ACCENT_VIOLET),
        ("+6.59 pp Bal. Acc", ACCENT_CYAN),
        ("128 Unlabeled Prompts", ACCENT_EMERALD),
        ("1.10× vs Residual Steering", ACCENT_AMBER),
    ]
    widths = [(dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])[2] - dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])[0]) + 30 for txt, _ in badges]
    gap = 16
    total_w = sum(widths) + gap * (len(badges) - 1)
    cx = (W - total_w) // 2
    for idx, ((txt, col), bw) in enumerate(zip(badges, widths)):
        bi = ease_out_cubic((local_t - (0.95 + idx * 0.16)) / 0.45)
        if bi > 0.02:
            by = 464 + int((1 - bi) * 16)
            draw_pill(
                dr, (cx, by), txt, FONTS["mono_sm"],
                fg=lerp_rgb(BG_HEX, col, bi),
                bg=(20, 18, 42, int(232 * bi)),
                border=(col[0], col[1], col[2], int(150 * bi)),
                pad_x=15, pad_y=10, radius=10
            )
        cx += bw + gap

    draw_centered_text(
        dr, 580,
        "10 Checkpoints · 3 Sarcasm Benchmarks · Zero Weight Updates · 4-bit NF4 Compatible",
        FONTS["mono_sm"], lerp_rgb(BG_HEX, TEXT_DIM, a3)
    )
    return img


def render_scene_2(base_bg, assets, local_t, dur, progress):
    """4.0s - 11.5s: Signed Activation-Weighted Readout Projection (Fig. 1)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "01 · SIGNED ACTIVATION-WEIGHTED READOUT PROJECTION", progress)

    dr.text((56, 68), "1. Pinpoint & Correct Threshold Shift Without Touching Weights", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((56, 98), "128 unlabeled prompts determine shift sign -> rank last-layer MLP units -> freeze one sparse mask", font=FONTS["mono_sm"], fill=ACCENT_VIOLET)

    paste_figure(img, assets["signed"], 56, 130, radius=14, border_col=(167, 139, 250, 145))
    dr = ImageDraw.Draw(img)

    stages = [
        ("01 · UNLABELED SIGN CHECK", "128 unlabeled prompts detect", "score-shift direction automatically", ACCENT_VIOLET),
        ("02 · SIGNED MLP RANKING", "Activation-weighted readout projection", "orders last-layer MLP units", ACCENT_CYAN),
        ("03 · FIXED SPARSE MASK", "Input-invariant mask works in", "plaintext, 4-bit NF4 & task labels", ACCENT_EMERALD),
    ]
    active = min(2, int(local_t / (dur / 3.0)))
    cw, ch, gap = 376, 96, 20
    sx, sy = 56, 542
    for idx, (title, line1, line2, col) in enumerate(stages):
        is_cur = (idx == active)
        x = sx + idx * (cw + gap)
        dr.rounded_rectangle(
            [x, sy, x + cw, sy + ch], radius=12,
            fill=(28, 22, 54, 240) if is_cur else (18, 16, 36, 224),
            outline=(col[0], col[1], col[2], 225 if is_cur else 65),
            width=2 if is_cur else 1
        )
        dr.text((x + 16, sy + 14), title, font=FONTS["mono_sm"], fill=col if is_cur else TEXT_MAIN)
        dr.text((x + 16, sy + 42), line1, font=FONTS["mono_xs"], fill=TEXT_SUB if is_cur else TEXT_DIM)
        dr.text((x + 16, sy + 60), line2, font=FONTS["mono_xs"], fill=TEXT_SUB if is_cur else TEXT_DIM)

    draw_caption_bar(
        dr,
        "No fine-tuning, no labeled calibration set per checkpoint — one fixed sparse MLP mask nudges shifted decision scores back across threshold."
    )
    return img


def render_scene_3(base_bg, assets, local_t, dur, progress):
    """11.5s - 19.0s: Cross-Checkpoint Results & Pareto Readout Sensitivity."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "02 · CROSS-CHECKPOINT RESCUES & READOUT PARETO", progress)

    dr.text((48, 68), "2. +45,530 Strict Net Rescues Across 10 Checkpoints & 3 Benchmarks", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 98), "Left: Strict net flip gains across model families  ·  Right: Transparent Pareto trade-off across readout protocols", font=FONTS["mono_sm"], fill=TEXT_SUB)

    paste_figure(img, assets["results"], 48, 134, radius=14, border_col=(167, 139, 250, 130))
    paste_figure(img, assets["pareto"], 780, 134, radius=14, border_col=(56, 189, 248, 130))
    dr = ImageDraw.Draw(img)

    # Subtle animated highlight pill over active panel
    hl_left = (local_t < dur * 0.5)
    if hl_left:
        draw_pill(dr, (64, 148), "ACTIVE · 10-CHECKPOINT RESCUE SUMMARY", FONTS["mono_xs"],
                  fg=(245, 242, 255), bg=(54, 34, 108, 232), border=(167, 139, 250, 210), pad_x=10, pad_y=5, radius=8)
    else:
        draw_pill(dr, (796, 148), "ACTIVE · READOUT PROTOCOL PARETO", FONTS["mono_xs"],
                  fg=(235, 250, 255), bg=(16, 62, 92, 232), border=(56, 189, 248, 210), pad_x=10, pad_y=5, radius=8)

    draw_caption_bar(
        dr,
        "UNMUTE raises balanced accuracy by +6.59 pp (total acc −1.14 pp) and explicitly characterizes readout-protocol dependence rather than overclaiming."
    )
    return img


def render_scene_4(base_bg, assets, local_t, dur, progress):
    """19.0s - 25.5s: Mechanistic Dissection & Residual Steering Comparison."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "03 · MECHANISTIC DISSECTION & BASELINE COMPARISON", progress)

    dr.text((48, 68), "3. Last-Layer MLP Mechanism & 1.10× Gain Over Residual Steering", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 98), "Left: Mechanistic readout circuit  ·  Right: Verified metrics across plaintext, 4-bit NF4 & task-label prompts", font=FONTS["mono_sm"], fill=ACCENT_CYAN)

    paste_figure(img, assets["mech"], 48, 134, radius=14, border_col=(167, 139, 250, 130))
    dr = ImageDraw.Draw(img)

    rx0, ry0, rw, rh = 496, 134, 736, 480
    dr.rounded_rectangle([rx0, ry0, rx0 + rw, ry0 + rh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((rx0 + 28, ry0 + 22), "VERIFIED INTERVENTION PROFILE (10 CHECKPOINTS)", font=FONTS["mono_sm"], fill=ACCENT_VIOLET)

    rows = [
        ("Net Strict Flips (Total)", "+45,530", 0.96, "Summed across 10 checkpoints & 3 benchmarks", ACCENT_VIOLET),
        ("vs. Residual Steering",    "1.10×",   0.88, "Higher net rescue volume with sparse MLP mask", ACCENT_CYAN),
        ("Balanced Accuracy Gain",   "+6.59 pp", 0.78, "Conditional recovery (total accuracy −1.14 pp)", ACCENT_EMERALD),
        ("Calibration Requirement",  "128",     0.64, "Unlabeled prompts only — zero weight updates", ACCENT_AMBER),
    ]
    bu = ease_out_cubic((local_t - 0.25) / 1.5)
    y_cur = ry0 + 72
    for label, val, frac, note, col in rows:
        dr.text((rx0 + 28, y_cur), label, font=FONTS["mono_md"], fill=TEXT_MAIN)
        dr.text((rx0 + rw - 132, y_cur), val, font=FONTS["h2"], fill=col)
        dr.rounded_rectangle([rx0 + 28, y_cur + 30, rx0 + rw - 28, y_cur + 48], radius=6, fill=(32, 28, 58))
        bw = max(12, int((rw - 56) * frac * bu))
        dr.rounded_rectangle([rx0 + 28, y_cur + 30, rx0 + 28 + bw, y_cur + 48], radius=6, fill=col)
        dr.text((rx0 + 28, y_cur + 56), note, font=FONTS["mono_xs"], fill=TEXT_DIM)
        y_cur += 88

    dr.rounded_rectangle([rx0 + 28, ry0 + rh - 56, rx0 + rw - 28, ry0 + rh - 18], radius=10, fill=(14, 13, 30, 240), outline=(56, 189, 248, 95), width=1)
    dr.text((rx0 + 42, ry0 + rh - 44), "Scope discipline: framed as conditional readout recovery, not unconditional universal gain.", font=FONTS["mono_xs"], fill=ACCENT_CYAN)

    draw_caption_bar(
        dr,
        "Sparse last-layer MLP masking outperforms Residual Steering by 1.10× in net strict rescues while remaining completely weight-free."
    )
    return img


def render_scene_5(base_bg, local_t, progress):
    """25.5s - 30.0s: Verified Performance Summary."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "04 · VERIFIED PERFORMANCE SUMMARY", progress)

    draw_centered_text(dr, 86, "UNMUTE · Unmuting Sarcasm via Sparse MLP Masks", FONTS["h1"], TEXT_MAIN)
    draw_centered_text(dr, 128, "Zero Weight Updates · 128 Unlabeled Prompts · 10 Checkpoints · 3 Sarcasm Benchmarks", FONTS["mono_sm"], TEXT_SUB)

    cards = [
        ("+45,530", "NET STRICT RESCUE FLIPS", "Total net corrected sarcasm flips across 10 checkpoints", ACCENT_VIOLET),
        ("+6.59 pp", "BALANCED ACCURACY RECOVERY", "Substantial recall recovery (total accuracy −1.14 pp)", ACCENT_CYAN),
        ("128 Prompts", "UNLABELED CALIBRATION ONLY", "Determines shift sign & sparse MLP mask with 0 labels", ACCENT_EMERALD),
        ("1.10×", "VS. RESIDUAL STEERING BASELINE", "Exceeds Residual Steering across plaintext & 4-bit NF4", ACCENT_AMBER),
    ]
    cw, ch, gap_x, gap_y = 564, 180, 32, 24
    sx = (W - (cw * 2 + gap_x)) // 2
    sy = 180
    for idx, (val, title, sub, col) in enumerate(cards):
        ci = ease_out_cubic((local_t - idx * 0.14) / 0.5)
        r_idx, c_idx = divmod(idx, 2)
        cx = sx + c_idx * (cw + gap_x)
        cy = sy + r_idx * (ch + gap_y) + int((1 - ci) * 16)
        dr.rounded_rectangle(
            [cx, cy, cx + cw, cy + ch], radius=16,
            fill=(20, 18, 40, int(238 * ci)),
            outline=(col[0], col[1], col[2], int(130 * ci)), width=1
        )
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(230 * ci)))
        dr.text((cx + 40, cy + 24), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 92), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 122), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(
        dr,
        "UNMUTE: Beyond the Threshold — Unmuting Sarcasm in LLMs via Sparse MLP Masks  ·  Research Archive Paper 05"
    )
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
    ap.add_argument("--out-dir", default="/tmp/p5_web_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    assets = load_assets()

    if args.keyframes_only:
        samples = [
            ("p5_kf1_title.png", int(2.6 * FPS)),
            ("p5_kf2_signed.png", int(7.2 * FPS)),
            ("p5_kf3_results.png", int(16.0 * FPS)),
            ("p5_kf4_mech.png", int(23.5 * FPS)),
            ("p5_kf5_summary.png", int(28.5 * FPS)),
        ]
        for fname, fidx in samples:
            outp = os.path.join(args.out_dir, fname)
            render_frame(fidx, base_bg, assets).save(outp)
            print("Saved keyframe:", outp)
        return

    for fidx in range(TOTAL_FRAMES):
        im = render_frame(fidx, base_bg, assets)
        im.save(os.path.join(args.out_dir, f"frame_{fidx:04d}.jpg"), quality=93, subsampling=0)
        if fidx % 120 == 0 or fidx == TOTAL_FRAMES - 1:
            print(f"P5 Rendered {fidx + 1}/{TOTAL_FRAMES}")


if __name__ == "__main__":
    main()
