#!/usr/bin/env python3
"""Render CentraGate (p4) motion-graphics demo video frames (1280x720 @ 24fps).

Uses real same-seed SD 1.5 / SDXL outputs cropped from fig1_centragate_teaser_en.png
and verified paper metrics. Outputs JPEG frames for ffmpeg H.264 encoding, or
5 keyframe PNGs when invoked with --keyframes-only for visual inspection.
"""
import argparse
import math
import os
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1280, 720
FPS = 24
DURATION = 26.0
TOTAL_FRAMES = int(FPS * DURATION)  # 624

TEASER_PNG = "/tmp/cg_assets/fig1_centragate_teaser_en.png"

# Exact verified crop coordinates inside 2925x975 teaser PNG (strips borders & bottom banners)
CROPS = {
    "unseen_sedan_base": (26, 128, 477, 432),
    "unseen_sedan_ours": (503, 128, 954, 432),
    "unseen_mug_base":   (26, 521, 477, 825),
    "unseen_mug_ours":   (503, 521, 954, 825),
    "comp_sedan_base":   (999, 128, 1449, 432),
    "comp_sedan_ours":   (1476, 128, 1926, 432),
    "para_tower_base":   (1971, 128, 2422, 432),
    "para_tower_ours":   (2448, 128, 2899, 432),
}

# Palette (matches Research Archive dark obsidian + emerald/blue/coral accents)
BG_HEX = (7, 11, 20)
CARD_BG = (15, 22, 38, 232)
CARD_BORDER = (110, 145, 215, 58)
TEXT_MAIN = (241, 245, 255)
TEXT_SUB = (158, 174, 206)
TEXT_DIM = (112, 128, 162)
ACCENT_BLUE = (127, 178, 255)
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
        "zh": [
            "/System/Library/Fonts/Hiragino Sans GB.ttc",
            "/Library/Fonts/Arial Unicode.ttf",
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
    "hero": load_font("sans", 68),
    "h1": load_font("sans", 32),
    "h2": load_font("sans", 22),
    "body": load_font("sans", 18),
    "small": load_font("sans", 15),
    "mono_lg": load_font("mono", 22),
    "mono_md": load_font("mono", 15),
    "mono_sm": load_font("mono", 13),
    "mono_xs": load_font("mono", 11),
    "kpi": load_font("sans", 48),
    "zh_md": load_font("zh", 22),
    "zh_sm": load_font("zh", 16),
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
    """Pre-render static dark obsidian blueprint canvas with subtle radial glow."""
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r = np.full((H, W), BG_HEX[0], dtype=np.float32)
    g = np.full((H, W), BG_HEX[1], dtype=np.float32)
    b = np.full((H, W), BG_HEX[2], dtype=np.float32)

    # Top-left cool sapphire glow
    d1 = np.exp(-(((xx - W * 0.16) ** 2) / (520 ** 2) + ((yy - H * 0.14) ** 2) / (360 ** 2)))
    r += d1 * 24
    g += d1 * 48
    b += d1 * 110

    # Bottom-right subtle emerald glow
    d2 = np.exp(-(((xx - W * 0.84) ** 2) / (500 ** 2) + ((yy - H * 0.88) ** 2) / (340 ** 2)))
    r += d2 * 12
    g += d2 * 56
    b += d2 * 48

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")

    # Hairline blueprint grid
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (148, 179, 255, 13)
    for x in range(0, W, 48):
        dr.line([(x, 0), (x, H)], fill=grid_col, width=1)
    for y in range(0, H, 48):
        dr.line([(0, y), (W, y)], fill=grid_col, width=1)
    img = Image.alpha_composite(img, overlay)
    return img


def round_mask(w, h, radius):
    m = Image.new("L", (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return m


def load_stage_crops(stage_w, stage_h):
    if not os.path.exists(TEASER_PNG):
        raise FileNotFoundError(f"Missing rasterized teaser: {TEASER_PNG}")
    teaser = Image.open(TEASER_PNG).convert("RGB")
    out = {}
    for key, box in CROPS.items():
        crop = teaser.crop(box)
        # Aspect-fill resize to exact (stage_w, stage_h)
        cw, ch = crop.size
        scale = max(stage_w / cw, stage_h / ch)
        nw, nh = int(round(cw * scale)), int(round(ch * scale))
        resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
        x0 = (nw - stage_w) // 2
        y0 = (nh - stage_h) // 2
        out[key] = resized.crop((x0, y0, x0 + stage_w, y0 + stage_h)).convert("RGBA")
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


def draw_hud(img, dr, tag_text, progress):
    # Top HUD bar
    dr.rectangle([0, 0, W, 56], fill=(8, 12, 24, 215))
    dr.line([(0, 56), (W, 56)], fill=(120, 155, 225, 42), width=1)
    dr.text((36, 20), "04 / CENTRAGATE", font=FONTS["mono_md"], fill=ACCENT_BLUE)
    # Center scene badge
    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 14), tag_text, FONTS["mono_sm"],
        fg=(225, 236, 255), bg=(28, 42, 72, 220), border=(127, 178, 255, 95),
        pad_x=14, pad_y=6
    )
    dr.text((W - 224, 20), "FROZEN U-NET · +1.44ms", font=FONTS["mono_sm"], fill=TEXT_DIM)

    # Bottom progress track
    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_EMERALD)


def draw_caption_bar(dr, text_zh, text_en=None):
    y0 = H - 68
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(12, 18, 32, 228), outline=(120, 155, 225, 48), width=1)
    draw_centered_text(dr, y0 + 16, text_zh, FONTS["zh_sm"], (228, 236, 252))


def draw_wipe_stage(canvas, pos, stage_w, stage_h, base_img, ours_img, wipe_frac,
                    title, base_label, ours_label, mask_r):
    """Composite a single rounded comparison stage with a glowing vertical wipe blade."""
    x0, y0 = pos
    dr = ImageDraw.Draw(canvas)

    # Outer card container
    card_top = y0 - 44
    dr.rounded_rectangle(
        [x0 - 12, card_top, x0 + stage_w + 12, y0 + stage_h + 12],
        radius=18, fill=CARD_BG, outline=CARD_BORDER, width=1
    )
    dr.text((x0 + 2, card_top + 13), title, font=FONTS["mono_sm"], fill=TEXT_MAIN)

    # Build wiped image: LEFT of split = OURS (CentraGate) revealed as blade sweeps left->right!
    split_x = int(round(stage_w * clamp(wipe_frac, 0.04, 0.96)))
    comp = base_img.copy()
    if split_x > 0:
        comp.paste(ours_img.crop((0, 0, split_x, stage_h)), (0, 0))

    canvas.paste(comp, (x0, y0), mask_r)

    # Corner status pills inside the stage
    if split_x > 160:
        draw_pill(
            dr, (x0 + 12, y0 + stage_h - 40), ours_label, FONTS["mono_xs"],
            fg=(235, 255, 246), bg=(10, 82, 58, 232), border=(52, 211, 153, 180),
            pad_x=10, pad_y=6, radius=8
        )
    if stage_w - split_x > 165:
        tb = dr.textbbox((0, 0), base_label, font=FONTS["mono_xs"])
        bw = (tb[2] - tb[0]) + 20
        draw_pill(
            dr, (x0 + stage_w - bw - 12, y0 + stage_h - 40), base_label, FONTS["mono_xs"],
            fg=(255, 238, 238), bg=(115, 28, 36, 232), border=(248, 113, 113, 180),
            pad_x=10, pad_y=6, radius=8
        )

    # Glowing vertical wipe blade
    bx = x0 + split_x
    dr.rectangle([bx - 4, y0, bx + 4, y0 + stage_h], fill=(52, 211, 153, 55))
    dr.line([(bx, y0), (bx, y0 + stage_h)], fill=(240, 255, 248, 245), width=2)

    # Center slider knob
    cy = y0 + stage_h // 2
    dr.ellipse([bx - 16, cy - 16, bx + 16, cy + 16], fill=(12, 20, 36, 240), outline=ACCENT_EMERALD, width=2)
    dr.polygon([(bx - 8, cy), (bx - 3, cy - 4), (bx - 3, cy + 4)], fill=TEXT_MAIN)
    dr.polygon([(bx + 8, cy), (bx + 3, cy - 4), (bx + 3, cy + 4)], fill=TEXT_MAIN)

    # Subtle inner border around photo
    dr.rounded_rectangle([x0, y0, x0 + stage_w - 1, y0 + stage_h - 1], radius=12, outline=(255, 255, 255, 36), width=1)


def wipe_curve(local_t, dur):
    """Smooth back-and-forth wipe sweep: starts showing baseline (0.12), sweeps to CentraGate (0.90),
    briefly glances back (0.20), and settles revealing CentraGate (0.92)."""
    u = clamp(local_t / dur)
    if u < 0.10:
        return 0.12
    elif u < 0.44:
        return 0.12 + 0.78 * ease_in_out_cubic((u - 0.10) / 0.34)
    elif u < 0.56:
        return 0.90
    elif u < 0.74:
        return 0.90 - 0.70 * ease_in_out_cubic((u - 0.56) / 0.18)
    elif u < 0.92:
        return 0.20 + 0.72 * ease_in_out_cubic((u - 0.74) / 0.18)
    return 0.92


def render_scene_1(base_bg, local_t):
    """0.0s - 3.5s: Title & Hook."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)

    a1 = ease_out_cubic(local_t / 0.55)
    a2 = ease_out_cubic((local_t - 0.25) / 0.6)
    a3 = ease_out_cubic((local_t - 0.55) / 0.6)

    # Subtle top accent glow line
    lw = int(420 * a1)
    if lw > 2:
        dr.line([(W // 2 - lw // 2, 134), (W // 2 + lw // 2, 134)], fill=(127, 178, 255, 160), width=2)

    # Kicker pill
    kicker = "04 · DIFFUSION CONCEPT ERASURE · FROZEN U-NET"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    y_off1 = int((1 - a1) * 16)
    draw_pill(
        dr, ((W - kw) // 2, 158 + y_off1), kicker, FONTS["mono_sm"],
        fg=ACCENT_BLUE, bg=(18, 30, 56, int(220 * a1)), border=(127, 178, 255, int(130 * a1)),
        pad_x=16, pad_y=7
    )

    # Main title
    y_off2 = int((1 - a2) * 20)
    c_main = lerp_rgb(BG_HEX, TEXT_MAIN, a2)
    draw_centered_text(dr, 224 + y_off2, "CentraGate", FONTS["hero"], c_main)

    # English subtitle
    c_sub = lerp_rgb(BG_HEX, (186, 204, 238), a2)
    draw_centered_text(dr, 314 + y_off2, "Mean-Centered Dual-Scale Gated Projection", FONTS["h1"], c_sub)

    # Chinese subtitle
    c_zh = lerp_rgb(BG_HEX, TEXT_SUB, a3)
    draw_centered_text(dr, 368 + int((1 - a3) * 14), "冻结 U-Net 权重 · 突破扩散模型连续概念擦除三难困境", FONTS["zh_md"], c_zh)

    # 4 staggered feature badges
    badges = [
        ("Unseen ImgSim  0.9421", ACCENT_EMERALD),
        ("CompR  +0.0770", ACCENT_BLUE),
        ("Gate Overhead  +1.44 ms", ACCENT_AMBER),
        ("O(1) Exact Restore", (212, 166, 255)),
    ]
    total_w = 0
    widths = []
    for txt, _ in badges:
        b = dr.textbbox((0, 0), txt, font=FONTS["mono_sm"])
        w_i = (b[2] - b[0]) + 32
        widths.append(w_i)
        total_w += w_i
    gap = 18
    total_w += gap * (len(badges) - 1)
    cx = (W - total_w) // 2
    for idx, ((txt, col), bw) in enumerate(zip(badges, widths)):
        bi = ease_out_cubic((local_t - (0.85 + idx * 0.16)) / 0.45)
        if bi > 0.02:
            by = 458 + int((1 - bi) * 18)
            draw_pill(
                dr, (cx, by), txt, FONTS["mono_sm"],
                fg=lerp_rgb(BG_HEX, col, bi),
                bg=(15, 23, 40, int(230 * bi)),
                border=(col[0], col[1], col[2], int(145 * bi)),
                pad_x=16, pad_y=10, radius=10
            )
        cx += bw + gap

    # Footer note
    draw_centered_text(dr, 578, "100% Real Same-Seed SD 1.5 & Native 1024² SDXL Evaluations", FONTS["mono_sm"], lerp_rgb(BG_HEX, TEXT_DIM, a3))
    return img


def render_scene_2(base_bg, crops, mask_r, local_t, dur, progress):
    """3.5s - 11.5s: Unseen-Prompt Fidelity Wipe-Sliders (T=100 & T=1000)."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(img, dr, "01 · UNSEEN-PROMPT FIDELITY (T = 100 & T = 1000)", progress)

    # Headline
    dr.text((48, 76), "Unseen Concepts Stay Intact as the Erasure Bank Scales to T = 1000", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 108), "Same-seed SD 1.5 outputs · Swipe reveals CentraGate vs. Linear Weight Editors", font=FONTS["mono_sm"], fill=TEXT_SUB)

    w1 = wipe_curve(local_t, dur)
    w2 = wipe_curve(max(0.0, local_t - 0.35), dur)

    stage_w, stage_h = 560, 386
    draw_wipe_stage(
        img, (54, 198), stage_w, stage_h,
        crops["unseen_sedan_base"], crops["unseen_sedan_ours"], w1,
        title="CASE A · SD 1.5 (T = 100) · UNSEEN BLUE SEDAN",
        base_label="DP-PriorLock: Distorted",
        ours_label="CentraGate: Preserved",
        mask_r=mask_r
    )
    draw_wipe_stage(
        img, (666, 198), stage_w, stage_h,
        crops["unseen_mug_base"], crops["unseen_mug_ours"], w2,
        title="CASE B · SD 1.5 (T = 1000) · UNSEEN MUG",
        base_label="UCE: Collapsed",
        ours_label="CentraGate: Intact",
        mask_r=mask_r
    )

    draw_caption_bar(
        dr,
        "连续擦除 T=100~1000 个概念后，线性权重编辑导致未见提示严重失真；CentraGate 完整保留保真度（ImgSim 0.9421 vs 0.8022 · LPIPS -67%）"
    )
    return img


def render_scene_3(base_bg, crops, mask_r, local_t, dur, progress):
    """11.5s - 18.5s: Compositional Retention & Paraphrase Erasure."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(img, dr, "02 · COMPOSITIONAL RETENTION & PARAPHRASE ERASURE", progress)

    dr.text((48, 76), "Dual-Scale Gating: Protect Co-occurring Entities & Catch Indirect Paraphrases", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 108), "Token-level localization (CompR +0.0770)  +  Global EOS attribution (Para 0.2184 → 0.1946)", font=FONTS["mono_sm"], fill=TEXT_SUB)

    w1 = wipe_curve(local_t, dur)
    w2 = wipe_curve(max(0.0, local_t - 0.3), dur)

    stage_w, stage_h = 560, 386
    draw_wipe_stage(
        img, (54, 198), stage_w, stage_h,
        crops["comp_sedan_base"], crops["comp_sedan_ours"], w1,
        title="COMPOSITIONAL · SD 1.5 (T = 100) · \"SEDAN + EIFFEL TOWER\"",
        base_label="Whole-Prompt Filter: Car Lost",
        ours_label="CentraGate: Car Kept, Tower Gone",
        mask_r=mask_r
    )
    draw_wipe_stage(
        img, (666, 198), stage_w, stage_h,
        crops["para_tower_base"], crops["para_tower_ours"], w2,
        title="PARAPHRASE · \"THE ICONIC IRON LATTICE TOWER IN PARIS\"",
        base_label="DP-PriorLock: Tower Remains",
        ours_label="CentraGate: Target Erased",
        mask_r=mask_r
    )

    draw_caption_bar(
        dr,
        "Token 级门控精准保留共现的蓝色轿车（CompR 0.2729 vs 0.1960），EOS 全局归因识别无词面重叠的间接指代并彻底擦除"
    )
    return img


def render_scene_4(base_bg, local_t, dur, progress):
    """18.5s - 23.2s: Animated Scaling Curve (T=10..100) & Dual-Scale Token Gate."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(img, dr, "03 · CONTINUAL SCALING & DUAL-SCALE MECHANISM", progress)

    dr.text((48, 76), "Breaking the Linear-Span Wall Without Touching U-Net Weights", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 108), "Mean-centered CLIP subspace removes anisotropy cone · Modular bank supports O(1) row delete", font=FONTS["mono_sm"], fill=TEXT_SUB)

    # --- LEFT CARD: Continual Scaling Curve ---
    lx0, ly0, lw, lh = 48, 152, 576, 464
    dr.rounded_rectangle([lx0, ly0, lx0 + lw, ly0 + lh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((lx0 + 24, ly0 + 20), "UNSEEN-PROMPT FIDELITY (ImgSim ↑) VS. BANK SIZE T", font=FONTS["mono_sm"], fill=ACCENT_BLUE)

    # Plot area
    px0, py0, pw, ph = lx0 + 68, ly0 + 68, lw - 102, 290
    y_min, y_max = 0.72, 1.02

    def to_pt(x_idx, val):
        px = px0 + int(pw * (x_idx / 3.0))
        py = py0 + int(ph * (1.0 - (val - y_min) / (y_max - y_min)))
        return px, py

    # Linear-Span Wall danger zone below 0.84 (proper alpha_composite)
    _, wy = to_pt(0, 0.84)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.rectangle([px0, wy, px0 + pw, py0 + ph], fill=(248, 113, 113, 30))
    od.line([(px0, wy), (px0 + pw, wy)], fill=(248, 113, 113, 110), width=1)
    img = Image.alpha_composite(img, ov)
    dr = ImageDraw.Draw(img)
    dr.text((px0 + 10, py0 + ph - 22), "Linear-Span Wall (Distortion Zone)", font=FONTS["mono_xs"], fill=(248, 155, 155))

    # Horizontal gridlines
    for yv in [0.75, 0.80, 0.85, 0.90, 0.95, 1.00]:
        _, gy = to_pt(0, yv)
        dr.line([(px0, gy), (px0 + pw, gy)], fill=(45, 58, 86), width=1)
        dr.text((px0 - 48, gy - 7), f"{yv:.2f}", font=FONTS["mono_xs"], fill=TEXT_DIM)

    # X axis labels
    t_labels = ["T=10", "T=25", "T=50", "T=100"]
    for i, tl in enumerate(t_labels):
        gx, _ = to_pt(i, y_min)
        dr.line([(gx, py0), (gx, py0 + ph)], fill=(36, 48, 74), width=1)
        dr.text((gx - 18, py0 + ph + 10), tl, font=FONTS["mono_xs"], fill=TEXT_SUB)

    # Curves (animated draw from left to right)
    cg_vals = [0.980, 0.978, 0.976, 0.978]
    dp_vals = [0.916, 0.864, 0.812, 0.807]
    draw_u = ease_out_cubic(local_t / 1.9)

    def draw_anim_curve(vals, col, label_end, label_dy=-24):
        pts = [to_pt(i, v) for i, v in enumerate(vals)]
        seg_pos = draw_u * (len(pts) - 1)
        drawn = [pts[0]]
        for i in range(len(pts) - 1):
            if seg_pos >= i + 1:
                drawn.append(pts[i + 1])
            elif seg_pos > i:
                f = seg_pos - i
                ix = int(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f)
                iy = int(pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f)
                drawn.append((ix, iy))
                break
        if len(drawn) >= 2:
            dr.line(drawn, fill=col, width=4, joint="curve")
        for i, p in enumerate(pts):
            if seg_pos >= i - 0.02:
                dr.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=col, outline=BG_HEX, width=2)
        if draw_u > 0.88:
            ex, ey = pts[-1]
            tb = dr.textbbox((0, 0), label_end, font=FONTS["mono_xs"])
            tw = tb[2] - tb[0]
            dr.text((ex - tw - 4, ey + label_dy), label_end, font=FONTS["mono_xs"], fill=col)

    draw_anim_curve(dp_vals, ACCENT_CORAL, "DP-PriorLock (0.807)", label_dy=-24)
    draw_anim_curve(cg_vals, ACCENT_EMERALD, "CentraGate (0.978)", label_dy=-24)

    # Bottom note inside left card
    dr.text((lx0 + 24, ly0 + lh - 46), "Unseen-prompt fidelity stays flat (0.97–0.98) from T=10 to T=100.", font=FONTS["small"], fill=TEXT_SUB)

    # --- RIGHT CARD: Token Gate alpha(i) Bars ---
    rx0, ry0, rw, rh = 656, 152, 576, 464
    dr.rounded_rectangle([rx0, ry0, rx0 + rw, ry0 + rh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((rx0 + 24, ry0 + 20), "LOCALIZED TOKEN GATE α(i)  ·  \"BLUE SEDAN NEAR EIFFEL TOWER\"", font=FONTS["mono_sm"], fill=ACCENT_BLUE)

    tokens = [
        ("Blue",   0.03, False),
        ("sedan",  0.05, False),
        ("near",   0.08, False),
        ("Eiffel", 0.96, True),
        ("Tower",  0.94, True),
    ]
    bar_area_x = rx0 + 44
    bar_base_y = ry0 + 296
    bar_max_h = 195
    bar_w = 72
    bar_gap = 32
    bar_u = ease_out_cubic((local_t - 0.35) / 1.5)

    # Threshold dashed reference line at 0.5 (label cleanly on left above short green bars)
    ty = bar_base_y - int(bar_max_h * 0.5)
    for dx in range(bar_area_x, bar_area_x + 5 * bar_w + 4 * bar_gap, 14):
        dr.line([(dx, ty), (dx + 7, ty)], fill=(251, 191, 36), width=1)
    dr.text((bar_area_x + 2, ty - 18), "gate threshold (τ)", font=FONTS["mono_xs"], fill=ACCENT_AMBER)

    for i, (tok, val, is_target) in enumerate(tokens):
        bx = bar_area_x + i * (bar_w + bar_gap)
        cur_val = val * bar_u
        bh = max(6, int(bar_max_h * cur_val))
        col = ACCENT_CORAL if is_target else ACCENT_EMERALD
        fill_col = (col[0], col[1], col[2], 210)
        dr.rounded_rectangle([bx, bar_base_y - bh, bx + bar_w, bar_base_y], radius=8, fill=fill_col)
        # Value label
        val_txt = f"{cur_val:.2f}"
        tb = dr.textbbox((0, 0), val_txt, font=FONTS["mono_sm"])
        dr.text((bx + (bar_w - (tb[2] - tb[0])) // 2, bar_base_y - bh - 22), val_txt, font=FONTS["mono_sm"], fill=col)
        # Token pill below baseline
        tok_bg = (90, 24, 34, 210) if is_target else (14, 58, 48, 210)
        tok_bd = (248, 113, 113, 150) if is_target else (52, 211, 153, 140)
        tb2 = dr.textbbox((0, 0), tok, font=FONTS["mono_sm"])
        tw2 = tb2[2] - tb2[0]
        dr.rounded_rectangle([bx, bar_base_y + 10, bx + bar_w, bar_base_y + 38], radius=7, fill=tok_bg, outline=tok_bd, width=1)
        dr.text((bx + (bar_w - tw2) // 2, bar_base_y + 16), tok, font=FONTS["mono_sm"], fill=TEXT_MAIN)

    dr.text((bar_area_x + 48, bar_base_y + 48), "RETAIN (α ≈ 0)", font=FONTS["mono_xs"], fill=ACCENT_EMERALD)
    dr.text((bar_area_x + 3 * (bar_w + bar_gap) + 18, bar_base_y + 48), "PROJECT (α ≈ 1)", font=FONTS["mono_xs"], fill=ACCENT_CORAL)

    # Formula & O(1) restore pill
    dr.rounded_rectangle([rx0 + 24, ry0 + rh - 86, rx0 + rw - 24, ry0 + rh - 22], radius=10, fill=(10, 16, 30, 235), outline=(127, 178, 255, 80), width=1)
    dr.text((rx0 + 40, ry0 + rh - 74), "h'_i = (1 - α(i)) h_i + α(i) P_safe h_i   ·   Frozen W_K, W_V", font=FONTS["mono_sm"], fill=TEXT_MAIN)
    dr.text((rx0 + 40, ry0 + rh - 47), "O(1) Selective Restore: delete 1 bank row → zero interference to T-1", font=FONTS["mono_xs"], fill=ACCENT_EMERALD)

    draw_caption_bar(
        dr,
        "均值中心化移去 CLIP 各向异性锥；仅在推理期轻量门控（+1.44 ms），删去概念库单行即可 O(1) 精确恢复"
    )
    return img


def render_scene_5(base_bg, local_t, progress):
    """23.2s - 26.0s: Verified KPI Summary Card."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(img, dr, "04 · VERIFIED RESULTS SUMMARY", progress)

    draw_centered_text(dr, 92, "CentraGate · Verified Performance at Scale", FONTS["h1"], TEXT_MAIN)
    draw_centered_text(dr, 134, "480 Real 512² SD 1.5 & Native 1024² SDXL Generations · Independent CLIP-ViT-B/32", FONTS["mono_sm"], TEXT_SUB)

    cards = [
        ("0.9421", "UNSEEN-PROMPT ImgSim (T = 100)", "vs. 0.8022 DP-PriorLock (p = 0.0001) · COCO LPIPS −67%", ACCENT_EMERALD),
        ("+0.0770", "COMPOSITIONAL RETENTION (CompR)", "0.2729 vs. 0.1960 Whole-Prompt Filter (p = 0.0001)", ACCENT_BLUE),
        ("+1.44 ms", "INFERENCE-TIME GATE OVERHEAD", "Only 0.11% latency · 100% U-Net weights stay frozen", ACCENT_AMBER),
        ("O(1)", "EXACT SELECTIVE RESTORATION", "Delete 1 modular bank row · Zero interference to T−1", (212, 166, 255)),
    ]
    cw, ch = 564, 178
    gap_x, gap_y = 32, 24
    sx = (W - (cw * 2 + gap_x)) // 2
    sy = 186

    for idx, (val, title, sub, col) in enumerate(cards):
        ci = ease_out_cubic((local_t - idx * 0.14) / 0.5)
        r_idx, c_idx = divmod(idx, 2)
        cx = sx + c_idx * (cw + gap_x)
        cy = sy + r_idx * (ch + gap_y) + int((1 - ci) * 16)
        dr.rounded_rectangle(
            [cx, cy, cx + cw, cy + ch], radius=16,
            fill=(15, 22, 38, int(235 * ci)),
            outline=(col[0], col[1], col[2], int(125 * ci)), width=1
        )
        # Left accent bar
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(230 * ci)))
        dr.text((cx + 40, cy + 24), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 92), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 122), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(
        dr,
        "CentraGate · 零权重编辑、擦得掉、保得住、可精确恢复 — Research Archive (Paper 04)"
    )
    return img


def render_frame(frame_idx, base_bg, crops, mask_r):
    t = frame_idx / FPS
    prog = frame_idx / max(1, TOTAL_FRAMES - 1)
    if t < 3.5:
        img = render_scene_1(base_bg, t)
    elif t < 11.5:
        img = render_scene_2(base_bg, crops, mask_r, t - 3.5, 8.0, prog)
    elif t < 18.5:
        img = render_scene_3(base_bg, crops, mask_r, t - 11.5, 7.0, prog)
    elif t < 23.2:
        img = render_scene_4(base_bg, t - 18.5, 4.7, prog)
    else:
        img = render_scene_5(base_bg, t - 23.2, prog)
    return img.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default="/tmp/cg_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    crops = load_stage_crops(560, 386)
    mask_r = round_mask(560, 386, 12)

    if args.keyframes_only:
        samples = [
            ("kf1_title.png", int(2.2 * FPS)),
            ("kf2_unseen_wipe.png", int(6.2 * FPS)),
            ("kf3_comp_para_wipe.png", int(14.2 * FPS)),
            ("kf4_scaling_gate.png", int(21.2 * FPS)),
            ("kf5_summary.png", int(24.8 * FPS)),
        ]
        for fname, fidx in samples:
            im = render_frame(fidx, base_bg, crops, mask_r)
            outp = os.path.join(args.out_dir, fname)
            im.save(outp)
            print("Saved keyframe:", outp)
        return

    for fidx in range(TOTAL_FRAMES):
        im = render_frame(fidx, base_bg, crops, mask_r)
        im.save(os.path.join(args.out_dir, f"frame_{fidx:04d}.jpg"), quality=93, subsampling=0)
        if fidx % 120 == 0 or fidx == TOTAL_FRAMES - 1:
            print(f"Rendered {fidx + 1}/{TOTAL_FRAMES}")


if __name__ == "__main__":
    main()
