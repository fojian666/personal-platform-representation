#!/usr/bin/env python3
"""Render Website Demo Video for Paper 06: Relief / Protocol Dependence (1280x720 @ 24fps, 30.0s)."""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS = 24
DURATION = 30.0
TOTAL_FRAMES = int(FPS * DURATION)  # 720 frames

FIG_DIR = "/Users/chenguangxi/大创第六篇/paper/figures_zh"
ASSETS_PATHS = {
    "overview": os.path.join(FIG_DIR, "fig1_overview_v3.png"),
    "asym": os.path.join(FIG_DIR, "fig2_asymmetry_ci_subtypes_col.png"),
    "gran": os.path.join(FIG_DIR, "fig3_mod1_granularity_col.png"),
    "closure": os.path.join(FIG_DIR, "fig4_beyond_threshold_and_closure_arial.png"),
    "robust": os.path.join(FIG_DIR, "fig5_robustness_2x2.png"),
}

BG_HEX = (18, 10, 16)
CARD_BG = (30, 18, 28, 236)
CARD_BORDER = (251, 113, 133, 72)
IVORY_BG = (252, 249, 250)
TEXT_MAIN = (255, 244, 246)
TEXT_SUB = (214, 182, 192)
TEXT_DIM = (158, 126, 138)
ACCENT_ROSE = (251, 113, 133)
ACCENT_AMBER = (251, 191, 36)
ACCENT_TEAL = (45, 212, 191)
ACCENT_BLUE = (96, 165, 250)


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
    "hero": load_font("sans", 56),
    "h1": load_font("sans", 28),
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
    r += d1 * 72; g += d1 * 22; b += d1 * 40
    d2 = np.exp(-(((xx - W * 0.84) ** 2) / (500 ** 2) + ((yy - H * 0.84) ** 2) / (340 ** 2)))
    r += d2 * 56; g += d2 * 38; b += d2 * 16

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (251, 113, 133, 11)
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
    dr.rectangle([0, 0, W, 54], fill=(22, 12, 20, 228))
    dr.line([(0, 54), (W, 54)], fill=(251, 113, 133, 55), width=1)
    dr.text((36, 19), "RELIEF PROTOCOL · PAPER 06", font=FONTS["mono_md"], fill=ACCENT_ROSE)

    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 13), tag_text, FONTS["mono_sm"],
        fg=(255, 238, 242), bg=(64, 24, 38, 228), border=(251, 113, 133, 125),
        pad_x=14, pad_y=6
    )
    dr.text((W - 216, 19), "RESEARCH ARCHIVE · 2026", font=FONTS["mono_sm"], fill=TEXT_DIM)

    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_ROSE)


def draw_caption_bar(dr, text_en):
    y0 = H - 62
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(24, 14, 22, 236), outline=(251, 113, 133, 58), width=1)
    draw_centered_text(dr, y0 + 15, text_en, FONTS["caption"], (252, 236, 240))


def paste_figure(canvas, fig_img, x, y, radius=14, border_col=(251, 113, 133, 135)):
    w, h = fig_img.size
    m = round_mask(w, h, radius)
    canvas.paste(fig_img, (x, y), m)
    dr = ImageDraw.Draw(canvas)
    dr.rounded_rectangle([x, y, x + w - 1, y + h - 1], radius=radius, outline=border_col, width=2)


def load_assets():
    return {
        "overview": fit_contain_card(ASSETS_PATHS["overview"], 1168, 396, pad=10),
        "asym": fit_contain_card(ASSETS_PATHS["asym"], 370, 480, pad=10),
        "gran": fit_contain_card(ASSETS_PATHS["gran"], 370, 480, pad=10),
        "closure": fit_contain_card(ASSETS_PATHS["closure"], 674, 260, pad=10),
        "robust": fit_contain_card(ASSETS_PATHS["robust"], 480, 476, pad=10),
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
        dr.line([(W // 2 - lw // 2, 116), (W // 2 + lw // 2, 116)], fill=(251, 113, 133, 180), width=2)

    kicker = "RESEARCH ARCHIVE · PAPER 06 · NLP & EMOTION EVALUATION"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    draw_pill(
        dr, ((W - kw) // 2, 138 + int((1 - a1) * 14)), kicker, FONTS["mono_sm"],
        fg=ACCENT_ROSE, bg=(54, 20, 34, int(228 * a1)), border=(251, 113, 133, int(140 * a1)),
        pad_x=16, pad_y=7
    )

    y_off2 = int((1 - a2) * 18)
    draw_centered_text(dr, 202 + y_off2, "How You Ask Changes What You Measure", FONTS["hero"], lerp_rgb(BG_HEX, TEXT_MAIN, a2))
    draw_centered_text(
        dr, 284 + y_off2,
        "Protocol Dependence in Large Language Model Relief Judgments",
        FONTS["h1"], lerp_rgb(BG_HEX, (242, 202, 212), a2)
    )

    if a3 > 0.05:
        bx0, by0, bx1, by1 = 128, 348 + int((1 - a3) * 12), W - 128, 420 + int((1 - a3) * 12)
        dr.rounded_rectangle(
            [bx0, by0, bx1, by1], radius=12,
            fill=(34, 18, 28, int(235 * a3)), outline=(251, 113, 133, int(125 * a3)), width=1
        )
        draw_centered_text(
            dr, by0 + 13,
            "Insight: Same story, same 6-emotion vocabulary — only changing binary (M1) to fine-grained (M2) flips relief judgments",
            FONTS["body"], lerp_rgb(BG_HEX, ACCENT_ROSE, a3)
        )
        draw_centered_text(
            dr, by0 + 40,
            "Four-stage behavioral diagnostic across VCB-150 minimal pairs, structured fact elicitation, crowd-enVENT (1,200) & EBS.",
            FONTS["small"], lerp_rgb(BG_HEX, TEXT_SUB, a3)
        )

    badges = [
        ("VCB-150 Minimal Pairs", ACCENT_ROSE),
        ("+23.3 to +40.0 pp M1→M2", ACCENT_AMBER),
        ("0 / 20–22 Fact-Closed Err.", ACCENT_TEAL),
        ("crowd-enVENT + EBS", ACCENT_BLUE),
    ]
    widths = [(dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])[2] - dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])[0]) + 30 for txt, _ in badges]
    gap = 16
    total_w = sum(widths) + gap * (len(badges) - 1)
    cx = (W - total_w) // 2
    for idx, ((txt, col), bw) in enumerate(zip(badges, widths)):
        bi = ease_out_cubic((local_t - (0.95 + idx * 0.16)) / 0.45)
        if bi > 0.02:
            by = 462 + int((1 - bi) * 16)
            draw_pill(
                dr, (cx, by), txt, FONTS["mono_sm"],
                fg=lerp_rgb(BG_HEX, col, bi),
                bg=(30, 18, 28, int(232 * bi)),
                border=(col[0], col[1], col[2], int(150 * bi)),
                pad_x=15, pad_y=10, radius=10
            )
        cx += bw + gap

    draw_centered_text(
        dr, 580,
        "4 Core Models + Phi-4-14B + OLMo-2 Alignment Trajectory · 13-Emotion & Paraphrase Robustness",
        FONTS["mono_sm"], lerp_rgb(BG_HEX, TEXT_DIM, a3)
    )
    return img


def render_scene_2(base_bg, assets, local_t, dur, progress):
    """4.0s - 11.5s: Four-Stage Behavioral Protocol Overview (Fig. 1)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "01 · FOUR-STAGE BEHAVIORAL PROTOCOL DIAGNOSTIC", progress)

    dr.text((56, 68), "1. Isolating Readout Dependence from World-Knowledge Failure", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((56, 98), "Same surface-negative event, contrasting prior state -> 4 behavioral modules separate capability from protocol", font=FONTS["mono_sm"], fill=ACCENT_ROSE)

    paste_figure(img, assets["overview"], 56, 130, radius=14, border_col=(251, 113, 133, 145))
    dr = ImageDraw.Draw(img)

    stages = [
        ("EXP 1 · BASELINE", "Binary & CoT drop to 0–50%", "on NEG-CANCEL relief items", ACCENT_ROSE),
        ("MOD 1 · M1 → M2", "Same 6 emotions; fine-grained", "lifts accuracy +23–40 pp", ACCENT_AMBER),
        ("MOD 2 · CLOSURE", "Structured facts yield 0/20–22", "final polarity errors", ACCENT_TEAL),
        ("MOD 3 · EXTERNAL", "crowd-enVENT (1,200) & EBS", "(150×5) external validation", ACCENT_BLUE),
    ]
    active = min(3, int(local_t / (dur / 4.0)))
    cw, ch, gap = 278, 96, 18
    sx, sy = 56, 542
    for idx, (title, line1, line2, col) in enumerate(stages):
        is_cur = (idx == active)
        x = sx + idx * (cw + gap)
        dr.rounded_rectangle(
            [x, sy, x + cw, sy + ch], radius=12,
            fill=(44, 22, 34, 240) if is_cur else (26, 16, 24, 224),
            outline=(col[0], col[1], col[2], 225 if is_cur else 65),
            width=2 if is_cur else 1
        )
        dr.text((x + 14, sy + 14), title, font=FONTS["mono_sm"], fill=col if is_cur else TEXT_MAIN)
        dr.text((x + 14, sy + 44), line1, font=FONTS["mono_xs"], fill=TEXT_SUB if is_cur else TEXT_DIM)
        dr.text((x + 14, sy + 62), line2, font=FONTS["mono_xs"], fill=TEXT_SUB if is_cur else TEXT_DIM)

    draw_caption_bar(
        dr,
        "VCB-150 holds the negative event fixed across 30 scenarios × 5 conditions (150 items) to isolate valence cancellation."
    )
    return img


def render_scene_3(base_bg, assets, local_t, dur, progress):
    """11.5s - 19.0s: Valence Asymmetry (Fig. 2) & M1->M2 Granularity Jump (Fig. 3)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "02 · VALENCE ASYMMETRY & M1→M2 GRANULARITY JUMP", progress)

    dr.text((48, 68), "2. Controls Saturate (83–100%), NEG-CANCEL Collapses — M2 Recovers It", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 98), "Left: VCB-150 subtype asymmetry (Fig. 2)  ·  Center: M1 binary vs. M2 fine-grained (Fig. 3)  ·  Right: Key findings", font=FONTS["mono_sm"], fill=TEXT_SUB)

    paste_figure(img, assets["asym"], 48, 134, radius=14, border_col=(251, 113, 133, 130))
    paste_figure(img, assets["gran"], 434, 134, radius=14, border_col=(251, 191, 36, 130))
    dr = ImageDraw.Draw(img)

    rx0, ry0, rw, rh = 824, 134, 408, 480
    dr.rounded_rectangle([rx0, ry0, rx0 + rw, ry0 + rh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((rx0 + 22, ry0 + 20), "KEY DIAGNOSTIC FINDINGS", font=FONTS["mono_sm"], fill=ACCENT_ROSE)

    items = [
        ("83.3%–100%", "Four control conditions near ceiling", ACCENT_BLUE),
        ("0%–50%", "NEG-CANCEL under Binary & CoT", ACCENT_ROSE),
        ("+23.3 to +40.0 pp", "M1→M2 lift on 3/4 core models", ACCENT_AMBER),
        ("0 Item Regressions", "On NEG-CANCEL from M1 to M2", ACCENT_TEAL),
    ]
    y_cur = ry0 + 68
    for idx, (val, desc, col) in enumerate(items):
        ci = ease_out_cubic((local_t - idx * 0.25) / 0.55)
        dr.rounded_rectangle(
            [rx0 + 20, y_cur, rx0 + rw - 20, y_cur + 84], radius=12,
            fill=(24, 14, 22, int(236 * ci)),
            outline=(col[0], col[1], col[2], int(125 * ci)), width=1
        )
        dr.text((rx0 + 36, y_cur + 14), val, font=FONTS["h2"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((rx0 + 36, y_cur + 48), desc, font=FONTS["mono_xs"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))
        y_cur += 98

    draw_caption_bar(
        dr,
        "Holding story, definition, and 6-emotion vocabulary constant, fine-grained emotion readout (M2) unlocks latent relief recognition."
    )
    return img


def render_scene_4(base_bg, assets, local_t, dur, progress):
    """19.0s - 25.5s: Structured Fact Closure (Fig. 4) & Robustness (Fig. 5)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "03 · STRUCTURED FACT CLOSURE & MULTI-FAMILY ROBUSTNESS", progress)

    dr.text((48, 68), "3. Fact Closure Eliminates Polarity Errors & Holds Across Families", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 98), "Left: Structured PriorState/EventEffect closure (Fig. 4)  ·  Right: Phi-4, OLMo-2, paraphrase & 13-emotion checks", font=FONTS["mono_sm"], fill=ACCENT_TEAL)

    paste_figure(img, assets["closure"], 48, 134, radius=14, border_col=(45, 212, 191, 135))
    paste_figure(img, assets["robust"], 748, 134, radius=14, border_col=(96, 165, 250, 135))
    dr = ImageDraw.Draw(img)

    # Bottom-left 2x2 KPI grid under Fig. 4
    kpis = [
        ("0 / 20–22", "Final polarity errors when facts correct", ACCENT_TEAL),
        ("1,200 Items", "crowd-enVENT external validation", ACCENT_BLUE),
        ("150 × 5", "EBS external relief-event benchmark", ACCENT_AMBER),
        ("Phi-4 & OLMo-2", "4th family + SFT→DPO→Instruct trace", ACCENT_ROSE),
    ]
    cw, ch, gx, gy = 328, 96, 18, 16
    sx, sy = 48, 408
    for idx, (val, desc, col) in enumerate(kpis):
        ki = ease_out_cubic((local_t - (0.3 + idx * 0.2)) / 0.5)
        r_i, c_i = divmod(idx, 2)
        kx = sx + c_i * (cw + gx)
        ky = sy + r_i * (ch + gy)
        dr.rounded_rectangle(
            [kx, ky, kx + cw, ky + ch], radius=12,
            fill=(30, 18, 28, int(238 * ki)),
            outline=(col[0], col[1], col[2], int(125 * ki)), width=1
        )
        dr.text((kx + 18, ky + 14), val, font=FONTS["h2"], fill=lerp_rgb(BG_HEX, col, ki))
        dr.text((kx + 18, ky + 54), desc, font=FONTS["mono_xs"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ki))

    draw_caption_bar(
        dr,
        "When structured intermediate facts (PriorState & EventEffect) are right, all three improved models make 0/20–22 final polarity errors."
    )
    return img


def render_scene_5(base_bg, local_t, progress):
    """25.5s - 30.0s: Verified Performance Summary."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "04 · VERIFIED DIAGNOSTIC SUMMARY", progress)

    draw_centered_text(dr, 86, "How You Ask Changes What You Measure", FONTS["h1"], TEXT_MAIN)
    draw_centered_text(dr, 128, "VCB-150 Minimal Pairs · M1/M2 Readout Contrast · Structured Closure · External Validation", FONTS["mono_sm"], TEXT_SUB)

    cards = [
        ("0%–50%", "BINARY & CoT FAILURE ON RELIEF", "Controls saturate at 83.3%–100%, yet NEG-CANCEL collapses", ACCENT_ROSE),
        ("+23–40 pp", "M1 BINARY → M2 FINE-GRAINED LIFT", "3/4 core models recover with 0 NEG-CANCEL item regressions", ACCENT_AMBER),
        ("0 / 20–22", "STRUCTURED FACT-CLOSED ERRORS", "Zero final polarity mistakes once intermediate facts are right", ACCENT_TEAL),
        ("1,200 + 150", "EXTERNAL & CROSS-FAMILY CHECKS", "crowd-enVENT, EBS, Phi-4-14B, OLMo-2 trajectory & 13-emotion", ACCENT_BLUE),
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
            fill=(30, 18, 28, int(238 * ci)),
            outline=(col[0], col[1], col[2], int(130 * ci)), width=1
        )
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(230 * ci)))
        dr.text((cx + 40, cy + 24), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 92), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 122), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(
        dr,
        "How You Ask Changes What You Measure: Protocol Dependence in LLM Relief Judgments  ·  Research Archive Paper 06"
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
    ap.add_argument("--out-dir", default="/tmp/p6_web_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    assets = load_assets()

    if args.keyframes_only:
        samples = [
            ("p6_kf1_title.png", int(2.6 * FPS)),
            ("p6_kf2_overview.png", int(7.2 * FPS)),
            ("p6_kf3_asym.png", int(16.0 * FPS)),
            ("p6_kf4_closure.png", int(23.5 * FPS)),
            ("p6_kf5_summary.png", int(28.5 * FPS)),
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
            print(f"P6 Rendered {fidx + 1}/{TOTAL_FRAMES}")


if __name__ == "__main__":
    main()
