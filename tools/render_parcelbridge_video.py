#!/usr/bin/env python3
"""Render Website Demo Video for Paper 01: ParcelBridge-CA (1280x720 @ 24fps, 30.0s)."""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS = 24
DURATION = 30.0
TOTAL_FRAMES = int(FPS * DURATION)  # 720 frames

BASE_DIR = "/Users/chenguangxi/大学生创新创业大赛/成果工作区/01_论文/论文工程"
ASSETS_PATHS = {
    "arch": os.path.join(BASE_DIR, "figures/fig1_architecture_en.png"),
    "areas": os.path.join(BASE_DIR, "figures_v2/fig1_six_study_areas_zh.png"),
    "aus_sea": os.path.join(BASE_DIR, "figures_v2/fig5_aus_sea_wide_zh.png"),
    "sankey": os.path.join(BASE_DIR, "figures_v2/fig6_staten_dual_sankey_zh.png"),
}

BG_HEX = (8, 14, 20)
CARD_BG = (15, 25, 35, 236)
CARD_BORDER = (52, 211, 153, 68)
IVORY_BG = (248, 250, 252)
TEXT_MAIN = (242, 248, 245)
TEXT_SUB = (168, 192, 184)
TEXT_DIM = (116, 140, 134)
ACCENT_EMERALD = (52, 211, 153)
ACCENT_TEAL = (45, 212, 191)
ACCENT_AMBER = (251, 191, 36)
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
    "hero": load_font("sans", 64),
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

    d1 = np.exp(-(((xx - W * 0.16) ** 2) / (520 ** 2) + ((yy - H * 0.16) ** 2) / (360 ** 2)))
    r += d1 * 10; g += d1 * 64; b += d1 * 56
    d2 = np.exp(-(((xx - W * 0.85) ** 2) / (500 ** 2) + ((yy - H * 0.86) ** 2) / (340 ** 2)))
    r += d2 * 44; g += d2 * 42; b += d2 * 18

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (110, 220, 185, 11)
    for x in range(0, W, 48):
        dr.line([(x, 0), (x, H)], fill=grid_col, width=1)
    for y in range(0, H, 48):
        dr.line([(0, y), (W, y)], fill=grid_col, width=1)
    return Image.alpha_composite(img, overlay)


def round_mask(w, h, radius):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return m


def fit_contain_card(path, box_w, box_h, pad=12, bg=IVORY_BG):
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
    dr.rectangle([0, 0, W, 54], fill=(9, 16, 22, 226))
    dr.line([(0, 54), (W, 54)], fill=(52, 211, 153, 52), width=1)
    dr.text((36, 19), "PARCELBRIDGE-CA · PAPER 01", font=FONTS["mono_md"], fill=ACCENT_EMERALD)

    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 13), tag_text, FONTS["mono_sm"],
        fg=(230, 252, 244), bg=(18, 48, 42, 225), border=(52, 211, 153, 120),
        pad_x=14, pad_y=6
    )
    dr.text((W - 216, 19), "RESEARCH ARCHIVE · 2026", font=FONTS["mono_sm"], fill=TEXT_DIM)

    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_EMERALD)


def draw_caption_bar(dr, text_en):
    y0 = H - 62
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(12, 21, 29, 236), outline=(52, 211, 153, 55), width=1)
    draw_centered_text(dr, y0 + 15, text_en, FONTS["caption"], (228, 242, 236))


def paste_figure(canvas, fig_img, x, y, radius=14, border_col=(52, 211, 153, 125)):
    w, h = fig_img.size
    m = round_mask(w, h, radius)
    canvas.paste(fig_img, (x, y), m)
    dr = ImageDraw.Draw(canvas)
    dr.rounded_rectangle([x, y, x + w - 1, y + h - 1], radius=radius, outline=border_col, width=2)


def load_assets():
    return {
        "arch": fit_contain_card(ASSETS_PATHS["arch"], 1168, 396, pad=10),
        "areas": fit_contain_card(ASSETS_PATHS["areas"], 612, 434, pad=10),
        "aus_sea": fit_contain_card(ASSETS_PATHS["aus_sea"], 1168, 372, pad=10),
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
        dr.line([(W // 2 - lw // 2, 116), (W // 2 + lw // 2, 116)], fill=(52, 211, 153, 180), width=2)

    kicker = "RESEARCH ARCHIVE · PAPER 01 · SPATIAL SIMULATION & GIS"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    draw_pill(
        dr, ((W - kw) // 2, 138 + int((1 - a1) * 14)), kicker, FONTS["mono_sm"],
        fg=ACCENT_EMERALD, bg=(14, 38, 34, int(228 * a1)), border=(52, 211, 153, int(140 * a1)),
        pad_x=16, pad_y=7
    )

    y_off2 = int((1 - a2) * 18)
    draw_centered_text(dr, 204 + y_off2, "ParcelBridge-CA", FONTS["hero"], lerp_rgb(BG_HEX, TEXT_MAIN, a2))
    draw_centered_text(
        dr, 290 + y_off2,
        "Scale Alignment & Signal Transmission for Planning-Text-Driven Land-Use CA",
        FONTS["h1"], lerp_rgb(BG_HEX, (192, 226, 214), a2)
    )

    if a3 > 0.05:
        bx0, by0, bx1, by1 = 132, 354 + int((1 - a3) * 12), W - 132, 424 + int((1 - a3) * 12)
        dr.rounded_rectangle(
            [bx0, by0, bx1, by1], radius=12,
            fill=(14, 28, 34, int(235 * a3)), outline=(52, 211, 153, int(120 * a3)), width=1
        )
        draw_centered_text(
            dr, by0 + 13,
            "Insight: Land-use change is written in permits before it appears on satellite imagery",
            FONTS["body"], lerp_rgb(BG_HEX, ACCENT_EMERALD, a3)
        )
        draw_centered_text(
            dr, by0 + 39,
            "Local Qwen3-4B extracts intent while deterministic PostGIS enforces projection, scale alignment & 0.95√s_c calibration.",
            FONTS["small"], lerp_rgb(BG_HEX, TEXT_SUB, a3)
        )

    badges = [
        ("Staten Island +153.6% FoM", ACCENT_EMERALD),
        ("Melbourne 0.3035 FoM", ACCENT_TEAL),
        ("Austin +143%–243% Type-FoM", ACCENT_AMBER),
        ("6 Study Areas · 3 Continents", ACCENT_BLUE),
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
                bg=(15, 26, 36, int(232 * bi)),
                border=(col[0], col[1], col[2], int(150 * bi)),
                pad_x=15, pad_y=10, radius=10
            )
        cx += bw + gap

    draw_centered_text(
        dr, 580,
        "Local Qwen3-4B · Deterministic PostGIS · Multi-Class FLUS-CA · 112/112 Claims Traced to Raw JSON",
        FONTS["mono_sm"], lerp_rgb(BG_HEX, TEXT_DIM, a3)
    )
    return img


def render_scene_2(base_bg, assets, local_t, dur, progress):
    """4.0s - 11.5s: Traceable Pipeline Architecture (Fig. 1)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "01 · TRACEABLE SEMANTIC–SPATIAL PIPELINE", progress)

    dr.text((56, 68), "1. Separate Semantic Extraction from Deterministic GIS Alignment", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((56, 98), "Qwen3-4B quotes raw permits; PostGIS owns coordinates, redlines, carrier scale & zero-weight fallback", font=FONTS["mono_sm"], fill=ACCENT_EMERALD)

    paste_figure(img, assets["arch"], 56, 130, radius=14, border_col=(52, 211, 153, 145))
    dr = ImageDraw.Draw(img)

    # Animated 3-stage active pipeline strip below architecture
    stages = [
        ("01 · SEMANTIC EXTRACTION", "Local Qwen3-4B parses permits;", "skips LLM when statutory codes exist", ACCENT_EMERALD),
        ("02 · SCALE ALIGNMENT", "Parcel binding for fine patches vs.", "150 m buffer for contiguous growth", ACCENT_TEAL),
        ("03 · 0.95√s_c CALIBRATION", "Square-root inertia bridge unlocks", "peripheral parcels in FLUS-CA", ACCENT_AMBER),
    ]
    active = min(2, int(local_t / (dur / 3.0)))
    cw, ch, gap = 376, 96, 20
    sx, sy = 56, 542
    for idx, (title, line1, line2, col) in enumerate(stages):
        is_cur = (idx == active)
        x = sx + idx * (cw + gap)
        dr.rounded_rectangle(
            [x, sy, x + cw, sy + ch], radius=12,
            fill=(16, 30, 38, 240) if is_cur else (13, 21, 30, 224),
            outline=(col[0], col[1], col[2], 225 if is_cur else 65),
            width=2 if is_cur else 1
        )
        dr.text((x + 16, sy + 14), title, font=FONTS["mono_sm"], fill=col if is_cur else TEXT_MAIN)
        dr.text((x + 16, sy + 42), line1, font=FONTS["mono_xs"], fill=TEXT_SUB if is_cur else TEXT_DIM)
        dr.text((x + 16, sy + 60), line2, font=FONTS["mono_xs"], fill=TEXT_SUB if is_cur else TEXT_DIM)

    draw_caption_bar(
        dr,
        "Any failed GIS check zeros out text weights automatically — preventing hallucinated coordinates from ever reaching the CA grid."
    )
    return img


def render_scene_3(base_bg, assets, local_t, dur, progress):
    """11.5s - 19.0s: Six Study Areas & Cross-City FoM Gains."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "02 · SIX STUDY AREAS ACROSS THREE CONTINENTS", progress)

    dr.text((48, 68), "2. Unified Evaluation Across Six Cities & Diverse Growth Regimes", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 98), "Staten Island · Melbourne · Austin · Seattle · Lianyungang · Nanjing — same protocol, zero per-city retuning", font=FONTS["mono_sm"], fill=TEXT_SUB)

    # Left: Real 6 study areas figure
    paste_figure(img, assets["areas"], 48, 134, radius=14, border_col=(52, 211, 153, 125))
    dr = ImageDraw.Draw(img)

    # Right: Verified cross-city gain bars
    rx0, ry0, rw, rh = 684, 134, 548, 434
    dr.rounded_rectangle([rx0, ry0, rx0 + rw, ry0 + rh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((rx0 + 24, ry0 + 20), "VERIFIED CA PERFORMANCE GAINS (RAW JSON LEDGER)", font=FONTS["mono_sm"], fill=ACCENT_EMERALD)

    bars = [
        ("Staten Island (Binary + Qwen)", "+153.6%", 0.94, "Base ParcelBridge +145.9% FoM", ACCENT_EMERALD),
        ("Austin (Multi-Class Type-FoM)", "+243.3%", 1.00, "+143.4% to +243.3% (1,000 Markov)", ACCENT_AMBER),
        ("Melbourne (Binary CA FoM)",     "0.3035",  0.76, "Surpasses per-pixel LLM-CA baseline", ACCENT_TEAL),
        ("Lianyungang (Post-Skip)",       "+35.4%",  0.56, "District summary TOST equiv. p=0.0017", ACCENT_BLUE),
    ]
    bu = ease_out_cubic((local_t - 0.25) / 1.6)
    y_cur = ry0 + 68
    for label, val, frac, sub, col in bars:
        dr.text((rx0 + 24, y_cur), label, font=FONTS["mono_sm"], fill=TEXT_MAIN)
        dr.text((rx0 + rw - 108, y_cur), val, font=FONTS["mono_md"], fill=col)
        dr.rounded_rectangle([rx0 + 24, y_cur + 24, rx0 + rw - 24, y_cur + 42], radius=6, fill=(24, 38, 48))
        bw = max(10, int((rw - 48) * frac * bu))
        dr.rounded_rectangle([rx0 + 24, y_cur + 24, rx0 + 24 + bw, y_cur + 42], radius=6, fill=col)
        dr.text((rx0 + 24, y_cur + 48), sub, font=FONTS["mono_xs"], fill=TEXT_DIM)
        y_cur += 80

    dr.rounded_rectangle([rx0 + 24, ry0 + rh - 54, rx0 + rw - 24, ry0 + rh - 16], radius=10, fill=(11, 20, 28, 240), outline=(52, 211, 153, 95), width=1)
    dr.text((rx0 + 38, ry0 + rh - 42), "Diagnostic Gate: E[R] & patch scale decide carrier before simulation", font=FONTS["mono_xs"], fill=ACCENT_EMERALD)

    draw_caption_bar(
        dr,
        "ParcelBridge-CA matches spatial carrier to patch scale: statutory parcels for fragmented infill, 150 m buffers for contiguous expansion."
    )
    return img


def render_scene_4(base_bg, assets, local_t, dur, progress):
    """19.0s - 25.5s: Spatial Signal Transfer (Austin & Seattle) + KPI Strip."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "03 · SPATIAL SIGNAL TRANSFER & MULTI-CLASS CALIBRATION", progress)

    dr.text((56, 68), "3. Observed vs. Simulated Growth & Square-Root Inertia Bridge", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((56, 98), "Austin & Seattle multi-city alignment — 0.95√s_c lifts approved peripheral parcels over background inertia", font=FONTS["mono_sm"], fill=ACCENT_TEAL)

    paste_figure(img, assets["aus_sea"], 56, 130, radius=14, border_col=(45, 212, 191, 135))
    dr = ImageDraw.Draw(img)

    kpis = [
        ("0.95√s_c", "Zero-Retune Inertia Bridge", ACCENT_EMERALD),
        ("p = 0.0017", "TOST Equivalence Diagnostic", ACCENT_BLUE),
        ("112 / 112", "Claims Traced to Raw JSON", ACCENT_AMBER),
        ("14 Packs", "Patent + SW Copyright V1.0", ACCENT_TEAL),
    ]
    kw, kh, kgap = 278, 86, 18
    kx0 = (W - (kw * 4 + kgap * 3)) // 2
    ky0 = 526
    for idx, (val, desc, col) in enumerate(kpis):
        ki = ease_out_cubic((local_t - (0.35 + idx * 0.22)) / 0.55)
        kx = kx0 + idx * (kw + kgap)
        dr.rounded_rectangle(
            [kx, ky0, kx + kw, ky0 + kh], radius=12,
            fill=(15, 25, 35, int(238 * ki)),
            outline=(col[0], col[1], col[2], int(125 * ki)), width=1
        )
        dr.text((kx + 18, ky0 + 14), val, font=FONTS["h2"], fill=lerp_rgb(BG_HEX, col, ki))
        dr.text((kx + 18, ky0 + 52), desc, font=FONTS["mono_xs"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ki))

    draw_caption_bar(
        dr,
        "In multi-class FLUS-CA, 0.95√s_c calibration bridges background persistence across cities without per-city hyperparameter tuning."
    )
    return img


def render_scene_5(base_bg, local_t, progress):
    """25.5s - 30.0s: Verified Performance Summary."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "04 · VERIFIED PERFORMANCE SUMMARY", progress)

    draw_centered_text(dr, 86, "ParcelBridge-CA · Traceable Planning-Text Land-Use Simulation", FONTS["h1"], TEXT_MAIN)
    draw_centered_text(dr, 128, "Six Study Areas · Three Continents · Local Qwen3-4B + Deterministic PostGIS", FONTS["mono_sm"], TEXT_SUB)

    cards = [
        ("+153.6%", "STATEN ISLAND BINARY CA FoM", "Base ParcelBridge +145.9%; +Qwen3-4B reaches +153.6% ceiling", ACCENT_EMERALD),
        ("0.3035", "MELBOURNE BINARY CA FoM", "Surpasses per-pixel LLM-CA baseline with deterministic GIS", ACCENT_TEAL),
        ("+143%–243%", "AUSTIN MULTI-CLASS TYPE-FoM", "0.95√s_c calibration across zero-gap & 1,000-round Markov", ACCENT_AMBER),
        ("112 / 112", "FULL AUDIT & DIAGNOSTIC GATES", "TOST p=0.0017 detects coarse summary; +35.4% after skip", ACCENT_BLUE),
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
            fill=(15, 25, 35, int(238 * ci)),
            outline=(col[0], col[1], col[2], int(130 * ci)), width=1
        )
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(230 * ci)))
        dr.text((cx + 40, cy + 24), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 92), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 122), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(
        dr,
        "ParcelBridge-CA: Scale Alignment & Signal Transmission in Planning-Text Land-Use Simulation  ·  Research Archive Paper 01"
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
    ap.add_argument("--out-dir", default="/tmp/p1_web_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    assets = load_assets()

    if args.keyframes_only:
        samples = [
            ("p1_kf1_title.png", int(2.6 * FPS)),
            ("p1_kf2_arch.png", int(7.2 * FPS)),
            ("p1_kf3_cities.png", int(16.0 * FPS)),
            ("p1_kf4_transfer.png", int(23.5 * FPS)),
            ("p1_kf5_summary.png", int(28.5 * FPS)),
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
            print(f"P1 Rendered {fidx + 1}/{TOTAL_FRAMES}")


if __name__ == "__main__":
    main()
