#!/usr/bin/env python3
"""Render Website Demo Video for Paper 03: AnisoShift (1280x720 @ 24fps, 30.0s).

Uses real single-view RGB-D tabletop plans (Fig. 6) and 7-DoF Franka Panda
rollouts (Fig. 9) rasterized at 6x from AnisoShift paper PDF, plus exact
verified metrics from AnisoShift_Exploiting_Viewing-Ray_Asymmetry_for_Single-View_Tabletop_Push-to-Place.tex.
"""
import argparse
import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS = 24
DURATION = 30.0
TOTAL_FRAMES = int(FPS * DURATION)  # 720 frames

PAGE7_PNG = "/tmp/aniso_assets/hi6/page_07.png"
PAGE12_PNG = "/tmp/aniso_assets/hi6/page_12.png"

# Verified 6x crop boxes (3672 x 4752) with clean inward margin
FIG6_CROPS = {
    "nocs_s1_ours": (561, 343, 980, 657),   # NOCS S1 #0318 (AnisoShift: Safe 21 ms)
    "nocs_s1_base": (561, 719, 980, 1032),  # NOCS S1 #0318 (IsoRMS: Blocked)
    "nocs_s6_ours": (1001, 343, 1420, 657), # NOCS S6 #0412 (AnisoShift: Safe 35 ms)
    "nocs_s6_base": (1001, 719, 1420, 1032),# NOCS S6 #0412 (Det-LP: GT Clash)
}

FIG9_CROPS = {
    "franka_1": (459, 3488, 977, 3874),     # 1 Initial Clutter & Home Arm
    "franka_2": (1012, 3488, 1530, 3874),   # 2 7-DoF IK Push (0 Link Col.)
    "franka_3": (1565, 3488, 2083, 3874),   # 3 Retracted & Placed OK
}

BG_HEX = (7, 12, 22)
CARD_BG = (14, 23, 39, 236)
CARD_BORDER = (96, 158, 215, 65)
TEXT_MAIN = (242, 247, 255)
TEXT_SUB = (166, 184, 214)
TEXT_DIM = (118, 136, 168)
ACCENT_TEAL = (45, 212, 191)
ACCENT_BLUE = (96, 165, 250)
ACCENT_EMERALD = (52, 211, 153)
ACCENT_CORAL = (248, 113, 113)
ACCENT_AMBER = (251, 191, 36)


def load_font(kind, size):
    paths = {
        "sans": [
            "/System/Library/Fonts/SFNS.ttf",
            "/System/Library/Fonts/HelveticaNeue.ttc",
        ],
        "mono": [
            "/System/Library/Fonts/SFNSMono.ttf",
            "/System/Library/Fonts/Menlo.ttc",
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
    "hero": load_font("sans", 66),
    "h1": load_font("sans", 30),
    "h2": load_font("sans", 22),
    "body": load_font("sans", 17),
    "small": load_font("sans", 15),
    "caption": load_font("sans", 15),
    "mono_md": load_font("mono", 14),
    "mono_sm": load_font("mono", 12),
    "mono_xs": load_font("mono", 11),
    "kpi": load_font("sans", 46),
}


def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))


def ease_out_cubic(t):
    t = clamp(t)
    return 1.0 - (1.0 - t) ** 3


def ease_in_out_cubic(t):
    t = clamp(t)
    return 4 * t * t * t if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def lerp_rgb(c1, c2, t):
    t = clamp(t)
    return tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))


def make_base_bg():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.full((H, W), BG_HEX[0], dtype=np.float32)
    g = np.full((H, W), BG_HEX[1], dtype=np.float32)
    b = np.full((H, W), BG_HEX[2], dtype=np.float32)

    d1 = np.exp(-(((xx - W * 0.16) ** 2) / (520 ** 2) + ((yy - H * 0.16) ** 2) / (360 ** 2)))
    r += d1 * 12; g += d1 * 56; b += d1 * 88

    d2 = np.exp(-(((xx - W * 0.85) ** 2) / (500 ** 2) + ((yy - H * 0.86) ** 2) / (340 ** 2)))
    r += d2 * 14; g += d2 * 44; b += d2 * 82

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")

    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (120, 195, 240, 12)
    for x in range(0, W, 48):
        dr.line([(x, 0), (x, H)], fill=grid_col, width=1)
    for y in range(0, H, 48):
        dr.line([(0, y), (W, y)], fill=grid_col, width=1)
    return Image.alpha_composite(img, overlay)


def round_mask(w, h, radius):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return m


def fit_crop(img, box, target_w, target_h):
    crop = img.crop(box)
    cw, ch = crop.size
    scale = max(target_w / cw, target_h / ch)
    nw, nh = int(round(cw * scale)), int(round(ch * scale))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    x0 = (nw - target_w) // 2
    y0 = (nh - target_h) // 2
    return resized.crop((x0, y0, x0 + target_w, y0 + target_h)).convert("RGBA")


def load_assets():
    p7 = Image.open(PAGE7_PNG).convert("RGB")
    p12 = Image.open(PAGE12_PNG).convert("RGB")
    out = {}
    for k, box in FIG6_CROPS.items():
        out[k] = fit_crop(p7, box, 560, 386)
    for k, box in FIG9_CROPS.items():
        out[k] = fit_crop(p12, box, 368, 274)
    return out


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
    dr.rectangle([0, 0, W, 54], fill=(8, 13, 25, 224))
    dr.line([(0, 54), (W, 54)], fill=(96, 165, 250, 46), width=1)
    dr.text((36, 19), "ANISOSHIFT · PAPER 03", font=FONTS["mono_md"], fill=ACCENT_TEAL)

    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 13), tag_text, FONTS["mono_sm"],
        fg=(228, 242, 255), bg=(20, 42, 66, 225), border=(45, 212, 191, 115),
        pad_x=14, pad_y=6
    )
    dr.text((W - 216, 19), "RESEARCH ARCHIVE · 2026", font=FONTS["mono_sm"], fill=TEXT_DIM)

    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_TEAL)


def draw_caption_bar(dr, text_en):
    y0 = H - 64
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(11, 19, 34, 234), outline=(96, 165, 250, 52), width=1)
    draw_centered_text(dr, y0 + 16, text_en, FONTS["caption"], (228, 238, 252))


def draw_wipe_stage(canvas, pos, stage_w, stage_h, base_img, ours_img, wipe_frac,
                    title, base_label, ours_label, mask_r):
    x0, y0 = pos
    dr = ImageDraw.Draw(canvas)

    card_top = y0 - 44
    dr.rounded_rectangle(
        [x0 - 12, card_top, x0 + stage_w + 12, y0 + stage_h + 12],
        radius=18, fill=CARD_BG, outline=CARD_BORDER, width=1
    )
    dr.text((x0 + 2, card_top + 14), title, font=FONTS["mono_sm"], fill=TEXT_MAIN)

    split_x = int(round(stage_w * clamp(wipe_frac, 0.04, 0.96)))
    comp = base_img.copy()
    if split_x > 0:
        comp.paste(ours_img.crop((0, 0, split_x, stage_h)), (0, 0))
    canvas.paste(comp, (x0, y0), mask_r)

    if split_x > 190:
        draw_pill(
            dr, (x0 + 12, y0 + 12), ours_label, FONTS["mono_xs"],
            fg=(235, 255, 250), bg=(10, 78, 72, 238), border=(45, 212, 191, 195),
            pad_x=10, pad_y=6, radius=8
        )
    if stage_w - split_x > 190:
        tb = dr.textbbox((0, 0), base_label, font=FONTS["mono_xs"])
        bw = (tb[2] - tb[0]) + 20
        draw_pill(
            dr, (x0 + stage_w - bw - 12, y0 + 12), base_label, FONTS["mono_xs"],
            fg=(255, 238, 238), bg=(115, 28, 36, 238), border=(248, 113, 113, 195),
            pad_x=10, pad_y=6, radius=8
        )

    bx = x0 + split_x
    dr.rectangle([bx - 4, y0, bx + 4, y0 + stage_h], fill=(45, 212, 191, 55))
    dr.line([(bx, y0), (bx, y0 + stage_h)], fill=(236, 255, 252, 245), width=2)

    cy = y0 + stage_h // 2
    dr.ellipse([bx - 16, cy - 16, bx + 16, cy + 16], fill=(12, 20, 36, 240), outline=ACCENT_TEAL, width=2)
    dr.polygon([(bx - 8, cy), (bx - 3, cy - 4), (bx - 3, cy + 4)], fill=TEXT_MAIN)
    dr.polygon([(bx + 8, cy), (bx + 3, cy - 4), (bx + 3, cy + 4)], fill=TEXT_MAIN)

    dr.rounded_rectangle([x0, y0, x0 + stage_w - 1, y0 + stage_h - 1], radius=12, outline=(255, 255, 255, 36), width=1)


def wipe_curve(local_t, dur):
    u = clamp(local_t / dur)
    if u < 0.12:
        return 0.10
    elif u < 0.46:
        return 0.10 + 0.82 * ease_in_out_cubic((u - 0.12) / 0.34)
    elif u < 0.58:
        return 0.92
    elif u < 0.76:
        return 0.92 - 0.74 * ease_in_out_cubic((u - 0.58) / 0.18)
    elif u < 0.92:
        return 0.18 + 0.74 * ease_in_out_cubic((u - 0.76) / 0.16)
    return 0.92


def render_scene_1(base_bg, local_t):
    """0.0s - 4.0s: Title & Core Geometric Insight."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)

    a1 = ease_out_cubic(local_t / 0.55)
    a2 = ease_out_cubic((local_t - 0.22) / 0.6)
    a3 = ease_out_cubic((local_t - 0.55) / 0.6)

    lw = int(460 * a1)
    if lw > 2:
        dr.line([(W // 2 - lw // 2, 118), (W // 2 + lw // 2, 118)], fill=(45, 212, 191, 175), width=2)

    kicker = "RESEARCH ARCHIVE · PAPER 03 · SINGLE-VIEW PUSH-TO-PLACE DEMO"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    draw_pill(
        dr, ((W - kw) // 2, 140 + int((1 - a1) * 14)), kicker, FONTS["mono_sm"],
        fg=ACCENT_TEAL, bg=(14, 34, 52, int(225 * a1)), border=(45, 212, 191, int(135 * a1)),
        pad_x=16, pad_y=7
    )

    y_off2 = int((1 - a2) * 18)
    draw_centered_text(dr, 206 + y_off2, "AnisoShift", FONTS["hero"], lerp_rgb(BG_HEX, TEXT_MAIN, a2))
    draw_centered_text(
        dr, 294 + y_off2,
        "Exploiting Viewing-Ray Asymmetry for Single-View Tabletop Push-to-Place",
        FONTS["h1"], lerp_rgb(BG_HEX, (188, 212, 240), a2)
    )

    if a3 > 0.05:
        bx0, by0, bx1, by1 = 148, 356 + int((1 - a3) * 12), W - 148, 424 + int((1 - a3) * 12)
        dr.rounded_rectangle(
            [bx0, by0, bx1, by1], radius=12,
            fill=(14, 26, 44, int(232 * a3)), outline=(45, 212, 191, int(115 * a3)), width=1
        )
        draw_centered_text(
            dr, by0 + 13,
            "Insight: Single-view RGB-D rear error is 1.88×–4.50× wider than lateral silhouette error",
            FONTS["body"], lerp_rgb(BG_HEX, ACCENT_TEAL, a3)
        )
        draw_centered_text(
            dr, by0 + 39,
            "Ray-aligned three-sided margins guard occluded backs without blocking narrow visible corridors — in 13–62 ms.",
            FONTS["small"], lerp_rgb(BG_HEX, TEXT_SUB, a3)
        )

    badges = [
        ("NOCS E2E  80.25%", ACCENT_TEAL),
        ("Back / Lat  4.50×", ACCENT_BLUE),
        ("7-DoF Franka  +21.9 pp", ACCENT_AMBER),
        ("DAG Cuts Disturb.  −95%", ACCENT_EMERALD),
    ]
    widths = [(dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])[2] - dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])[0]) + 32 for txt, _ in badges]
    gap = 18
    total_w = sum(widths) + gap * (len(badges) - 1)
    cx = (W - total_w) // 2
    for idx, ((txt, col), bw) in enumerate(zip(badges, widths)):
        bi = ease_out_cubic((local_t - (0.95 + idx * 0.16)) / 0.45)
        if bi > 0.02:
            by = 462 + int((1 - bi) * 16)
            draw_pill(
                dr, (cx, by), txt, FONTS["mono_sm"],
                fg=lerp_rgb(BG_HEX, col, bi),
                bg=(14, 23, 40, int(230 * bi)),
                border=(col[0], col[1], col[2], int(150 * bi)),
                pad_x=16, pad_y=10, radius=10
            )
        cx += bw + gap

    draw_centered_text(
        dr, 580,
        "Real RGB-D Tabletops (HOPE-val & NOCS REAL275) · Monotonic Active-Set LP · 7-DoF Franka PyBullet",
        FONTS["mono_sm"], lerp_rgb(BG_HEX, TEXT_DIM, a3)
    )
    return img


def render_scene_2(base_bg, assets, mask_r, local_t, dur, progress):
    """4.0s - 11.5s: Real RGB-D Tabletop Wipe Comparison (Fig. 6)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "01 · REAL SINGLE-VIEW RGB-D MAKE-ROOM PLANS", progress)

    dr.text((48, 72), "1. Clear Room Through Visible Corridors — Avoid Hidden-Back Clashes", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 104), "Recorded NOCS RGB-D tabletops (±12 cm goal, LOSO q=0.95)  ·  Swipe compares Baselines vs. AnisoShift", font=FONTS["mono_sm"], fill=ACCENT_TEAL)

    w1 = wipe_curve(local_t, dur)
    w2 = wipe_curve(max(0.0, local_t - 0.35), dur)

    stage_w, stage_h = 560, 386
    draw_wipe_stage(
        img, (54, 194), stage_w, stage_h,
        assets["nocs_s1_base"], assets["nocs_s1_ours"], w1,
        title="NOCS S1 #0318 · PRESERVING NARROW VISIBLE CORRIDORS",
        base_label="IsoRMS: Corridor Blocked",
        ours_label="AnisoShift: Lateral Push OK (21 ms)",
        mask_r=mask_r
    )
    draw_wipe_stage(
        img, (666, 194), stage_w, stage_h,
        assets["nocs_s6_base"], assets["nocs_s6_ours"], w2,
        title="NOCS S6 #0412 · GUARDING SELF-OCCLUDED REARS",
        base_label="Det-LP: Occluded Rear Clash",
        ours_label="AnisoShift: Safe Clearance (35 ms)",
        mask_r=mask_r
    )

    draw_caption_bar(
        dr,
        "Left: Isotropic padding blocks narrow gaps; AnisoShift pushes laterally in 21 ms.  Right: Zero-margin Det-LP hits hidden rears; AnisoShift clears safely in 35 ms."
    )
    return img


def render_scene_3(base_bg, local_t, dur, progress):
    """11.5s - 19.0s: Polar Viewing-Ray Margin Kernel & Real RGB-D E2E Comparison."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "02 · VIEWING-RAY ASYMMETRY & REAL RGB-D E2E GAINS", progress)

    dr.text((48, 72), "2. Three-Sided Directional Ray Margin Cuts Kernel Area by 73.1% vs. IsoRMS", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 104), "Exact NOCS q=0.95 envelopes (Back 37.6 mm · Front 10.2 mm · Lateral 8.4 mm) and LOSO ±12 cm E2E success", font=FONTS["mono_sm"], fill=TEXT_SUB)

    # --- LEFT CARD: Polar Viewing-Ray Envelope Diagram ---
    lx0, ly0, lw, lh = 48, 148, 576, 470
    dr.rounded_rectangle([lx0, ly0, lx0 + lw, ly0 + lh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((lx0 + 24, ly0 + 20), "POLAR MARGIN KERNEL m_i(n; q=0.95) · NOCS (TABLE VII)", font=FONTS["mono_sm"], fill=ACCENT_BLUE)

    cx, cy = lx0 + lw // 2, ly0 + 242
    scale_px = 3.55  # 37.64 mm -> ~134 px
    u = ease_out_cubic(local_t / 1.8)

    # Grid rings (10, 20, 30, 40 mm)
    for mm in [10, 20, 30, 40]:
        rad = int(mm * scale_px)
        dr.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=(42, 58, 86), width=1)
    dr.line([(cx - 155, cy), (cx + 155, cy)], fill=(48, 64, 96), width=1)
    dr.line([(cx, cy - 155), (cx, cy + 155)], fill=(48, 64, 96), width=1)

    # IsoMax circle (37.64 mm)
    r_max = int(37.64 * scale_px * u)
    if r_max > 4:
        ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(ov)
        od.ellipse([cx - r_max, cy - r_max, cx + r_max, cy + r_max], fill=(248, 113, 113, 24), outline=(248, 113, 113, 165), width=2)
        # IsoRMS circle (27.27 mm)
        r_rms = int(27.27 * scale_px * u)
        od.ellipse([cx - r_rms, cy - r_rms, cx + r_rms, cy + r_rms], fill=(251, 191, 36, 26), outline=(251, 191, 36, 195), width=2)

        # AnisoShift piecewise-elliptical kernel: up = +r (Occluded Back 37.64), down = -r (Front 10.16), left/right = Lat 8.36
        pts = []
        for deg in range(0, 360, 4):
            rad_a = math.radians(deg)
            # In screen coords: up is -y (back +r), down is +y (front -r), right is +x (lat)
            d_par = -math.sin(rad_a)  # +1 at top (back), -1 at bottom (front)
            d_perp = math.cos(rad_a)
            m_par = 37.64 if d_par > 0 else 10.16
            m_val = math.sqrt((m_par * d_par) ** 2 + (8.36 * d_perp) ** 2) * scale_px * u
            pts.append((cx + m_val * d_perp, cy - m_val * d_par))
        od.polygon(pts, fill=(45, 212, 191, 95), outline=(45, 212, 191, 255))
        if len(pts) > 2:
            od.line(pts + [pts[0]], fill=(45, 212, 191, 255), width=3)
        img = Image.alpha_composite(img, ov)
        dr = ImageDraw.Draw(img)

    # Center object dot & camera direction
    dr.ellipse([cx - 6, cy - 6, cx + 6, cy + 6], fill=TEXT_MAIN)
    dr.text((cx - 82, ly0 + 54), "OCCLUDED REAR (+r): 37.6 mm", font=FONTS["mono_xs"], fill=ACCENT_TEAL)
    dr.text((cx - 72, cy + 148), "CAMERA FRONT (−r): 10.2 mm", font=FONTS["mono_xs"], fill=TEXT_SUB)
    dr.text((lx0 + 22, cy - 22), "LAT: 8.4 mm", font=FONTS["mono_xs"], fill=ACCENT_TEAL)
    dr.text((cx + 96, cy - 114), "IsoMax (37.6)", font=FONTS["mono_xs"], fill=ACCENT_CORAL)
    dr.text((cx + 76, cy - 68), "IsoRMS (27.3)", font=FONTS["mono_xs"], fill=ACCENT_AMBER)

    dr.rounded_rectangle([lx0 + 24, ly0 + lh - 64, lx0 + lw - 24, ly0 + lh - 18], radius=10, fill=(10, 17, 32, 238), outline=(45, 212, 191, 90), width=1)
    dr.text((lx0 + 38, ly0 + lh - 49), "Kernel Area: −73.1% vs. IsoRMS  ·  +37.8 mm Lateral Corridor Window", font=FONTS["mono_xs"], fill=ACCENT_TEAL)

    # --- RIGHT CARD: Real RGB-D LOSO ±12 cm E2E Bar Chart (Table II) ---
    rx0, ry0, rw, rh = 656, 148, 576, 470
    dr.rounded_rectangle([rx0, ry0, rx0 + rw, ry0 + rh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((rx0 + 24, ry0 + 20), "NOCS REAL275 LOSO E2E SUCCESS (±12 cm, TABLE II)", font=FONTS["mono_sm"], fill=ACCENT_BLUE)

    bars = [
        ("AnisoShift (Ours)", 80.25, "97.9% Safe · 0.058m", ACCENT_TEAL),
        ("Det-LP (no margin)", 71.50, "81.0% Safe (clashes)", TEXT_DIM),
        ("IsoRMS (q=0.95)",   70.25, "0.112m disp",         ACCENT_AMBER),
        ("Gaussian-CC",       67.50, "0.120m disp",         ACCENT_BLUE),
        ("IsoMax (q=0.95)",   61.00, "0.137m disp",         ACCENT_CORAL),
        ("W-DRO (CVaR)",      55.75, "0.196m disp",         (180, 130, 240)),
    ]
    bar_u = ease_out_cubic((local_t - 0.3) / 1.7)
    bx_start = rx0 + 178
    bar_max_w = 290
    y_cursor = ry0 + 68
    row_h = 50

    for label, pct, note, col in bars:
        is_ours = label.startswith("AnisoShift")
        dr.text((rx0 + 24, y_cursor + 6), label, font=FONTS["mono_xs"], fill=TEXT_MAIN if is_ours else TEXT_SUB)
        dr.rounded_rectangle([bx_start, y_cursor + 4, bx_start + bar_max_w, y_cursor + 26], radius=6, fill=(24, 34, 54))
        cur_w = max(8, int(bar_max_w * (pct / 100.0) * bar_u))
        dr.rounded_rectangle([bx_start, y_cursor + 4, bx_start + cur_w, y_cursor + 26], radius=6, fill=col)
        dr.text((bx_start + bar_max_w + 12, y_cursor + 6), f"{pct * bar_u:.2f}%", font=FONTS["mono_sm"], fill=col if is_ours else TEXT_MAIN)
        dr.text((bx_start + 2, y_cursor + 30), note, font=FONTS["mono_xs"], fill=TEXT_DIM)
        y_cursor += row_h

    dr.rounded_rectangle([rx0 + 24, ry0 + rh - 64, rx0 + rw - 24, ry0 + rh - 18], radius=10, fill=(10, 17, 32, 238), outline=(96, 165, 250, 90), width=1)
    dr.text((rx0 + 38, ry0 + rh - 49), "Dense HOPE (15–21 obj.): 20.67% vs. 14.67% IsoRMS / 1.33% Det-LP", font=FONTS["mono_xs"], fill=ACCENT_BLUE)

    draw_caption_bar(
        dr,
        "Ray-aligned margins dominate IsoRMS on 100.0% of all 10,956 real object pairs, lifting NOCS E2E by +19.25 pp over IsoMax (+24.50 pp over W-DRO)."
    )
    return img


def render_scene_4(base_bg, assets, mask_r, local_t, dur, progress):
    """19.0s - 25.5s: 7-DoF Franka Emika Panda Execution & Swept-DAG Safety (Fig. 9)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "03 · 7-DoF FRANKA PANDA ROLLOUT & SWEPT-DAG SAFETY", progress)

    dr.text((48, 72), "3. Acyclic Swept-Footprint Ordering & 7-DoF Franka Panda Execution", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 104), "PyBullet 7-DoF Franka (12×1.5 cm rod, torque-limited IK, target drop-off) · NOCS scene_3 #0256", font=FONTS["mono_sm"], fill=ACCENT_TEAL)

    stages = [
        ("franka_1", "STEP 1 · INITIAL CLUTTER", "Home Arm · Single-View Hulls"),
        ("franka_2", "STEP 2 · 7-DoF IK PUSH", "Lateral Corridor · 0 Link Col."),
        ("franka_3", "STEP 3 · PLACED OK", "Retracted · Target Drop-Off"),
    ]
    # Active stage highlights sequentially across 6.5s
    active_idx = min(2, int(local_t / (dur / 3.0)))
    card_w, card_h = 368, 274
    gap = 28
    sx = (W - (card_w * 3 + gap * 2)) // 2
    sy = 186

    for idx, (key, title, sub) in enumerate(stages):
        x0 = sx + idx * (card_w + gap)
        is_active = (idx <= active_idx)
        is_current = (idx == active_idx)
        bd_col = (45, 212, 191, 225) if is_current else ((96, 165, 250, 120) if is_active else (70, 90, 120, 60))
        dr.rounded_rectangle(
            [x0 - 10, sy - 42, x0 + card_w + 10, sy + card_h + 36],
            radius=16, fill=CARD_BG, outline=bd_col, width=2 if is_current else 1
        )
        dr.text((x0, sy - 28), title, font=FONTS["mono_sm"], fill=ACCENT_TEAL if is_current else TEXT_MAIN)
        img.paste(assets[key], (x0, sy), mask_r)
        dr.rounded_rectangle([x0, sy, x0 + card_w - 1, sy + card_h - 1], radius=12, outline=(255, 255, 255, 45), width=1)
        dr.text((x0, sy + card_h + 10), sub, font=FONTS["mono_xs"], fill=TEXT_SUB if is_active else TEXT_DIM)

    # Bottom KPI strip (verified Table IV, XIV, XV numbers)
    kpis = [
        ("79.7% vs. 57.8%", "Franka Common-64 (+21.9 pp vs IsoRMS)", ACCENT_TEAL),
        ("100.0% (64/64)", "Arm & Wrist Zero-Collision Clearance", ACCENT_BLUE),
        ("46.0% Top Strict", "100-Scene Franka (+21 pp vs W-DRO)", ACCENT_AMBER),
        ("−93% to −95%", "Swept-DAG Batch Disturbance Cut", ACCENT_EMERALD),
    ]
    kw, kh = 282, 86
    kgap = 18
    kx0 = (W - (kw * 4 + kgap * 3)) // 2
    ky0 = 540
    for idx, (val, desc, col) in enumerate(kpis):
        ki = ease_out_cubic((local_t - (0.4 + idx * 0.25)) / 0.6)
        kx = kx0 + idx * (kw + kgap)
        dr.rounded_rectangle(
            [kx, ky0, kx + kw, ky0 + kh], radius=12,
            fill=(14, 23, 39, int(235 * ki)),
            outline=(col[0], col[1], col[2], int(120 * ki)), width=1
        )
        dr.text((kx + 16, ky0 + 14), val, font=FONTS["h2"], fill=lerp_rgb(BG_HEX, col, ki))
        dr.text((kx + 16, ky0 + 52), desc, font=FONTS["mono_xs"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ki))

    draw_caption_bar(
        dr,
        "Swept-footprint topological ordering cuts batch disturbances from 1,688–1,843 down to 93–112, lifting 7-DoF Franka strict success by +21.9 pp over IsoRMS."
    )
    return img


def render_scene_5(base_bg, local_t, progress):
    """25.5s - 30.0s: Verified Performance Summary."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "04 · VERIFIED PERFORMANCE SUMMARY", progress)

    draw_centered_text(dr, 86, "AnisoShift · Geometry-First Single-View Push-to-Place", FONTS["h1"], TEXT_MAIN)
    draw_centered_text(dr, 128, "Real RGB-D (HOPE & NOCS) · Unmasked Depth Clustering · 7-DoF Franka Simulation", FONTS["mono_sm"], TEXT_SUB)

    cards = [
        ("+19.25 pp", "REAL RGB-D E2E GAIN (NOCS ±12 cm)", "80.25% E2E (97.9% Safe) vs. 61.00% IsoMax & 55.75% W-DRO", ACCENT_TEAL),
        ("38–62 ms", "REAL-TIME ACTIVE-SET LP SOLVER", "42× faster than 2 s MILP · 9.1× less displacement than CP-SAT", ACCENT_BLUE),
        ("+21.9 pp", "7-DoF FRANKA STRICT EXECUTION", "79.7% vs. 57.8% IsoRMS (N=64) · 46.0% top on 100 rand scenes", ACCENT_AMBER),
        ("−95% / 3.5×", "SWEPT-DAG & FARKAS DUAL RANKING", "Cuts batch disturbances 93–95% · 3.5× Random reveal recovery", ACCENT_EMERALD),
    ]
    cw, ch = 564, 180
    gap_x, gap_y = 32, 24
    sx = (W - (cw * 2 + gap_x)) // 2
    sy = 180

    for idx, (val, title, sub, col) in enumerate(cards):
        ci = ease_out_cubic((local_t - idx * 0.14) / 0.5)
        r_idx, c_idx = divmod(idx, 2)
        cx = sx + c_idx * (cw + gap_x)
        cy = sy + r_idx * (ch + gap_y) + int((1 - ci) * 16)
        dr.rounded_rectangle(
            [cx, cy, cx + cw, cy + ch], radius=16,
            fill=(14, 23, 39, int(238 * ci)),
            outline=(col[0], col[1], col[2], int(130 * ci)), width=1
        )
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(230 * ci)))
        dr.text((cx + 40, cy + 24), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 92), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 122), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(
        dr,
        "AnisoShift: Exploiting Viewing-Ray Asymmetry for Single-View Tabletop Push-to-Place  ·  Research Archive Paper 03"
    )
    return img


def render_frame(frame_idx, base_bg, assets, mask_wipe, mask_franka):
    t = frame_idx / FPS
    prog = frame_idx / max(1, TOTAL_FRAMES - 1)
    if t < 4.0:
        img = render_scene_1(base_bg, t)
    elif t < 11.5:
        img = render_scene_2(base_bg, assets, mask_wipe, t - 4.0, 7.5, prog)
    elif t < 19.0:
        img = render_scene_3(base_bg, t - 11.5, 7.5, prog)
    elif t < 25.5:
        img = render_scene_4(base_bg, assets, mask_franka, t - 19.0, 6.5, prog)
    else:
        img = render_scene_5(base_bg, t - 25.5, prog)
    return img.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default="/tmp/aniso_web_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    assets = load_assets()
    mask_wipe = round_mask(560, 386, 12)
    mask_franka = round_mask(368, 274, 12)

    if args.keyframes_only:
        samples = [
            ("aniso_kf1_title.png", int(2.6 * FPS)),
            ("aniso_kf2_rgbd.png", int(7.2 * FPS)),
            ("aniso_kf3_polar.png", int(16.0 * FPS)),
            ("aniso_kf4_franka.png", int(24.0 * FPS)),
            ("aniso_kf5_summary.png", int(28.5 * FPS)),
        ]
        for fname, fidx in samples:
            im = render_frame(fidx, base_bg, assets, mask_wipe, mask_franka)
            outp = os.path.join(args.out_dir, fname)
            im.save(outp)
            print("Saved keyframe:", outp)
        return

    for fidx in range(TOTAL_FRAMES):
        im = render_frame(fidx, base_bg, assets, mask_wipe, mask_franka)
        im.save(os.path.join(args.out_dir, f"frame_{fidx:04d}.jpg"), quality=93, subsampling=0)
        if fidx % 120 == 0 or fidx == TOTAL_FRAMES - 1:
            print(f"Aniso Rendered {fidx + 1}/{TOTAL_FRAMES}")


if __name__ == "__main__":
    main()
