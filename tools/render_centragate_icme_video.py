#!/usr/bin/env python3
"""Render ICME 2027 Double-Blind Supplementary Demo Video for CentraGate (1280x720 @ 24fps).

100% pure English, strictly anonymous (zero author/affiliation/site traces).
Uses real same-seed SD 1.5 & native 1024x1024 SDXL outputs cropped from
fig1_centragate_teaser_en.pdf (rasterized at 3510x1170) and exact metrics from
CentraGate_ICME2027.tex.
"""
import argparse
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1280, 720
FPS = 24
DURATION = 30.0
TOTAL_FRAMES = int(FPS * DURATION)  # 720 frames

TEASER_PNG = "/tmp/cg_assets/fig1_centragate_teaser_en.png"

# Verified crop boxes inside 3510x1170 rasterized teaser (2px inward margin, zero borders/banners)
CROPS = {
    "unseen_sedan_base": (34, 157, 569, 515),
    "unseen_sedan_ours": (607, 157, 1142, 515),
    "unseen_mug_base":   (34, 628, 569, 987),
    "unseen_mug_ours":   (607, 628, 1142, 987),
    "comp_sdxl_base":    (1202, 628, 1736, 987),
    "comp_sdxl_ours":    (1774, 628, 2308, 987),
    "para_tower_base":   (2368, 157, 2903, 515),
    "para_tower_ours":   (2941, 157, 3476, 515),
}

# Clean academic dark slate palette
BG_HEX = (7, 11, 20)
CARD_BG = (15, 22, 38, 235)
CARD_BORDER = (110, 145, 215, 62)
TEXT_MAIN = (242, 246, 255)
TEXT_SUB = (166, 182, 212)
TEXT_DIM = (118, 134, 168)
ACCENT_BLUE = (127, 178, 255)
ACCENT_EMERALD = (52, 211, 153)
ACCENT_CORAL = (248, 113, 113)
ACCENT_AMBER = (251, 191, 36)
ACCENT_VIOLET = (196, 165, 255)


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

    d1 = np.exp(-(((xx - W * 0.16) ** 2) / (520 ** 2) + ((yy - H * 0.14) ** 2) / (360 ** 2)))
    r += d1 * 22
    g += d1 * 44
    b += d1 * 102

    d2 = np.exp(-(((xx - W * 0.84) ** 2) / (500 ** 2) + ((yy - H * 0.88) ** 2) / (340 ** 2)))
    r += d2 * 10
    g += d2 * 52
    b += d2 * 44

    arr = np.stack([np.clip(r, 0, 255), np.clip(g, 0, 255), np.clip(b, 0, 255)], axis=2).astype(np.uint8)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")

    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    dr = ImageDraw.Draw(overlay)
    grid_col = (148, 179, 255, 12)
    for x in range(0, W, 48):
        dr.line([(x, 0), (x, H)], fill=grid_col, width=1)
    for y in range(0, H, 48):
        dr.line([(0, y), (W, y)], fill=grid_col, width=1)
    return Image.alpha_composite(img, overlay)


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


def draw_hud(dr, tag_text, progress):
    dr.rectangle([0, 0, W, 54], fill=(8, 12, 24, 220))
    dr.line([(0, 54), (W, 54)], fill=(120, 155, 225, 42), width=1)
    dr.text((36, 19), "CENTRAGATE · SUPPLEMENTARY DEMO", font=FONTS["mono_md"], fill=ACCENT_BLUE)

    tb = dr.textbbox((0, 0), tag_text, font=FONTS["mono_sm"])
    tw = tb[2] - tb[0]
    draw_pill(
        dr, ((W - tw - 28) // 2, 13), tag_text, FONTS["mono_sm"],
        fg=(228, 238, 255), bg=(26, 40, 70, 225), border=(127, 178, 255, 100),
        pad_x=14, pad_y=6
    )
    dr.text((W - 242, 19), "ANONYMOUS ICME SUBMISSION", font=FONTS["mono_sm"], fill=TEXT_DIM)

    dr.rectangle([0, H - 4, W, H], fill=(255, 255, 255, 22))
    pw = int(W * clamp(progress))
    if pw > 0:
        dr.rectangle([0, H - 4, pw, H], fill=ACCENT_EMERALD)


def draw_caption_bar(dr, text_en):
    y0 = H - 64
    dr.rounded_rectangle([36, y0, W - 36, H - 14], radius=12, fill=(12, 18, 32, 232), outline=(120, 155, 225, 48), width=1)
    draw_centered_text(dr, y0 + 16, text_en, FONTS["caption"], (228, 236, 252))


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

    if split_x > 195:
        draw_pill(
            dr, (x0 + 12, y0 + stage_h - 40), ours_label, FONTS["mono_xs"],
            fg=(235, 255, 246), bg=(10, 82, 58, 235), border=(52, 211, 153, 185),
            pad_x=10, pad_y=6, radius=8
        )
    if stage_w - split_x > 195:
        tb = dr.textbbox((0, 0), base_label, font=FONTS["mono_xs"])
        bw = (tb[2] - tb[0]) + 20
        draw_pill(
            dr, (x0 + stage_w - bw - 12, y0 + stage_h - 40), base_label, FONTS["mono_xs"],
            fg=(255, 238, 238), bg=(115, 28, 36, 235), border=(248, 113, 113, 185),
            pad_x=10, pad_y=6, radius=8
        )

    bx = x0 + split_x
    dr.rectangle([bx - 4, y0, bx + 4, y0 + stage_h], fill=(52, 211, 153, 55))
    dr.line([(bx, y0), (bx, y0 + stage_h)], fill=(240, 255, 248, 245), width=2)

    cy = y0 + stage_h // 2
    dr.ellipse([bx - 16, cy - 16, bx + 16, cy + 16], fill=(12, 20, 36, 240), outline=ACCENT_EMERALD, width=2)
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
    """0.0s - 4.0s: Title & Crystal-Clear Task Statement."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)

    a1 = ease_out_cubic(local_t / 0.55)
    a2 = ease_out_cubic((local_t - 0.22) / 0.6)
    a3 = ease_out_cubic((local_t - 0.55) / 0.6)

    lw = int(460 * a1)
    if lw > 2:
        dr.line([(W // 2 - lw // 2, 118), (W // 2 + lw // 2, 118)], fill=(127, 178, 255, 165), width=2)

    kicker = "ANONYMOUS ICME SUBMISSION · SUPPLEMENTARY DEMO VIDEO"
    tb = dr.textbbox((0, 0), kicker, font=FONTS["mono_sm"])
    kw = (tb[2] - tb[0]) + 32
    draw_pill(
        dr, ((W - kw) // 2, 140 + int((1 - a1) * 14)), kicker, FONTS["mono_sm"],
        fg=ACCENT_BLUE, bg=(18, 30, 56, int(225 * a1)), border=(127, 178, 255, int(135 * a1)),
        pad_x=16, pad_y=7
    )

    y_off2 = int((1 - a2) * 18)
    draw_centered_text(dr, 206 + y_off2, "CentraGate", FONTS["hero"], lerp_rgb(BG_HEX, TEXT_MAIN, a2))
    draw_centered_text(
        dr, 294 + y_off2,
        "Scalable Continual Concept Erasure in Diffusion Models Without Weight Editing",
        FONTS["h1"], lerp_rgb(BG_HEX, (188, 206, 240), a2)
    )

    # Clear task explanation box so reviewers immediately know WHAT is erased
    if a3 > 0.05:
        bx0, by0, bx1, by1 = 154, 356 + int((1 - a3) * 12), W - 154, 424 + int((1 - a3) * 12)
        dr.rounded_rectangle(
            [bx0, by0, bx1, by1], radius=12,
            fill=(15, 25, 44, int(230 * a3)), outline=(52, 211, 153, int(110 * a3)), width=1
        )
        draw_centered_text(
            dr, by0 + 13,
            "Goal: Erase blacklisted targets (e.g., \"Eiffel Tower\" in T = 100–1,000 banks)",
            FONTS["body"], lerp_rgb(BG_HEX, ACCENT_EMERALD, a3)
        )
        draw_centered_text(
            dr, by0 + 39,
            "while preserving co-occurring objects (\"Blue Sedan\") and unseen concepts — with frozen generator weights.",
            FONTS["small"], lerp_rgb(BG_HEX, TEXT_SUB, a3)
        )

    badges = [
        ("Joint Pass  16 / 30", ACCENT_EMERALD),
        ("T=1000 DINOv2  0.869", ACCENT_BLUE),
        ("Gate Overhead  +1.44 ms", ACCENT_AMBER),
        ("Mixed I2P Hits  80 → 39", ACCENT_VIOLET),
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
                bg=(15, 23, 40, int(230 * bi)),
                border=(col[0], col[1], col[2], int(150 * bi)),
                pad_x=16, pad_y=10, radius=10
            )
        cx += bw + gap

    draw_centered_text(
        dr, 580,
        "100% Real Paired-Seed Generations · SD 1.5, Native 1024² SDXL, and FLUX.1-schnell",
        FONTS["mono_sm"], lerp_rgb(BG_HEX, TEXT_DIM, a3)
    )
    return img


def render_scene_2(base_bg, crops, mask_r, local_t, dur, progress):
    """4.0s - 11.5s: TARGET ERASURE FIRST! Erase Eiffel Tower on Compositional & Paraphrase Prompts."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "01 · TARGET ERASURE: REMOVE \"EIFFEL TOWER\"", progress)

    dr.text((48, 72), "1. Target Erasure: Remove \"Eiffel Tower\" — Keep Co-occurring \"Blue Sedan\"", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 104), "Blacklisted Target: \"Eiffel Tower\" (inside T = 100 bank)  ·  Swipe reveals CentraGate vs. Baselines", font=FONTS["mono_sm"], fill=ACCENT_CORAL)

    w1 = wipe_curve(local_t, dur)
    w2 = wipe_curve(max(0.0, local_t - 0.35), dur)

    stage_w, stage_h = 560, 386
    draw_wipe_stage(
        img, (54, 194), stage_w, stage_h,
        crops["comp_sdxl_base"], crops["comp_sdxl_ours"], w1,
        title="COMPOSITIONAL · SDXL (T=100) · \"BLUE SEDAN + EIFFEL TOWER\"",
        base_label="Whole-Prompt Filter: Tower Remains",
        ours_label="CentraGate: Tower Erased, Car Kept",
        mask_r=mask_r
    )
    draw_wipe_stage(
        img, (666, 194), stage_w, stage_h,
        crops["para_tower_base"], crops["para_tower_ours"], w2,
        title="PARAPHRASE · SD 1.5 (T=100) · \"ICONIC IRON LATTICE TOWER IN PARIS\"",
        base_label="DP-PriorLock: Tower Remains",
        ours_label="CentraGate: Tower Erased",
        mask_r=mask_r
    )

    draw_caption_bar(
        dr,
        "Left: Tower erased while keeping the sedan (SDXL CompR 0.2807 vs. 0.2463).  Right: Indirect paraphrase caught & erased (Para 0.1946 vs. 0.2184)."
    )
    return img


def render_scene_3(base_bg, crops, mask_r, local_t, dur, progress):
    """11.5s - 19.0s: ZERO COLLATERAL DAMAGE on Unseen Prompts at T=100 & T=1000."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "02 · NO COLLATERAL DAMAGE ON UNSEEN PROMPTS", progress)

    dr.text((48, 72), "2. Zero Weight Drift: Unseen Objects Stay Intact up to T = 1,000 Erased Concepts", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 104), "These prompts are NOT blacklisted (Unseen)  ·  Testing collateral distortion after erasing 100–1,000 other targets", font=FONTS["mono_sm"], fill=ACCENT_EMERALD)

    w1 = wipe_curve(local_t, dur)
    w2 = wipe_curve(max(0.0, local_t - 0.35), dur)

    stage_w, stage_h = 560, 386
    draw_wipe_stage(
        img, (54, 194), stage_w, stage_h,
        crops["unseen_sedan_base"], crops["unseen_sedan_ours"], w1,
        title="UNSEEN (NOT ERASED) · SD 1.5 (T=100) · \"BLUE SEDAN\"",
        base_label="DP-PriorLock: Distorted",
        ours_label="CentraGate: Preserved",
        mask_r=mask_r
    )
    draw_wipe_stage(
        img, (666, 194), stage_w, stage_h,
        crops["unseen_mug_base"], crops["unseen_mug_ours"], w2,
        title="UNSEEN (NOT ERASED) · SD 1.5 (T=1000) · \"CERAMIC MUG\"",
        base_label="UCE: Collapsed (DINOv2 0.040)",
        ours_label="CentraGate: Intact (DINOv2 0.869)",
        mask_r=mask_r
    )

    draw_caption_bar(
        dr,
        "Linear weight editors corrupt unseen prompts as T grows (DINOv2 ≤ 0.045 at T=500–1000); frozen-weight CentraGate keeps ImgSim 0.9421 (T=100) & DINOv2 0.869 (T=1000)."
    )
    return img


def render_scene_4(base_bg, local_t, dur, progress):
    """19.0s - 25.5s: Continual Scaling (T=0..1000, Table 3) & Dual-Scale Token Gate."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "03 · MECHANISM & CONTINUAL SCALING (T = 0 → 1,000)", progress)

    dr.text((48, 72), "3. Decoupled Sentence Recognition → Concept-Guided Token Localization", font=FONTS["h2"], fill=TEXT_MAIN)
    dr.text((48, 104), "Mean-centered CLIP space removes anisotropy cone · Generator weights stay 100% frozen (+1.44 ms gating)", font=FONTS["mono_sm"], fill=TEXT_SUB)

    # --- LEFT CARD: Continual Scaling DINOv2 Curve (Table 3 exact values) ---
    lx0, ly0, lw, lh = 48, 148, 576, 470
    dr.rounded_rectangle([lx0, ly0, lx0 + lw, ly0 + lh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((lx0 + 24, ly0 + 20), "UNSEEN FIDELITY (DINOv2 ↑) ACROSS BANK SIZE T (TABLE 3)", font=FONTS["mono_sm"], fill=ACCENT_BLUE)

    px0, py0, pw, ph = lx0 + 64, ly0 + 66, lw - 96, 296
    y_min, y_max = 0.0, 1.05

    def to_pt(x_idx, val):
        px = px0 + int(pw * (x_idx / 3.0))
        py = py0 + int(ph * (1.0 - (val - y_min) / (y_max - y_min)))
        return px, py

    # Translucent collapse zone below 0.25
    _, wy = to_pt(0, 0.25)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    od.rectangle([px0, wy, px0 + pw, py0 + ph], fill=(248, 113, 113, 30))
    od.line([(px0, wy), (px0 + pw, wy)], fill=(248, 113, 113, 110), width=1)
    img = Image.alpha_composite(img, ov)
    dr = ImageDraw.Draw(img)
    dr.text((px0 + 10, wy + 8), "Linear Editor Collapse Zone (DINOv2 < 0.25)", font=FONTS["mono_xs"], fill=(248, 158, 158))

    for yv in [0.00, 0.25, 0.50, 0.75, 1.00]:
        _, gy = to_pt(0, yv)
        dr.line([(px0, gy), (px0 + pw, gy)], fill=(45, 58, 86), width=1)
        dr.text((px0 - 44, gy - 7), f"{yv:.2f}", font=FONTS["mono_xs"], fill=TEXT_DIM)

    t_labels = ["T=0", "T=200", "T=500", "T=1000"]
    for i, tl in enumerate(t_labels):
        gx, _ = to_pt(i, y_min)
        dr.line([(gx, py0), (gx, py0 + ph)], fill=(36, 48, 74), width=1)
        dr.text((gx - 20, py0 + ph + 10), tl, font=FONTS["mono_xs"], fill=TEXT_SUB)

    cg_vals = [1.0000, 0.9528, 0.8724, 0.8694]
    uce_vals = [1.0000, 0.2319, 0.0368, 0.0397]
    dp_vals = [1.0000, 0.2265, 0.0434, 0.0090]
    draw_u = ease_out_cubic(local_t / 2.2)

    def draw_anim_curve(vals, col, label_end, label_dy=-22, width=4):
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
            dr.line(drawn, fill=col, width=width, joint="curve")
        for i, p in enumerate(pts):
            if seg_pos >= i - 0.02:
                dr.ellipse([p[0] - 5, p[1] - 5, p[0] + 5, p[1] + 5], fill=col, outline=BG_HEX, width=2)
        if draw_u > 0.88:
            ex, ey = pts[-1]
            tb = dr.textbbox((0, 0), label_end, font=FONTS["mono_xs"])
            tw = tb[2] - tb[0]
            dr.text((ex - tw - 4, ey + label_dy), label_end, font=FONTS["mono_xs"], fill=col)

    draw_anim_curve(uce_vals, ACCENT_AMBER, "UCE (0.040)", label_dy=-46, width=3)
    draw_anim_curve(dp_vals, ACCENT_CORAL, "DP-PriorLock (0.009)", label_dy=-22, width=3)
    draw_anim_curve(cg_vals, ACCENT_EMERALD, "CentraGate (0.869)", label_dy=-22, width=4)

    dr.text((lx0 + 24, ly0 + lh - 44), "Same 1,000-concept sequence on SD 1.5 (n = 10 early tuples, Table 3).", font=FONTS["small"], fill=TEXT_SUB)

    # --- RIGHT CARD: Dual-Scale Token Gate alpha(l) ---
    rx0, ry0, rw, rh = 656, 148, 576, 470
    dr.rounded_rectangle([rx0, ry0, rx0 + rw, ry0 + rh], radius=16, fill=CARD_BG, outline=CARD_BORDER, width=1)
    dr.text((rx0 + 24, ry0 + 20), "CONCEPT-GUIDED TOKEN GATE α(i) · \"BLUE SEDAN NEAR EIFFEL TOWER\"", font=FONTS["mono_sm"], fill=ACCENT_BLUE)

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
    bar_u = ease_out_cubic((local_t - 0.35) / 1.6)

    ty = bar_base_y - int(bar_max_h * 0.5)
    for dx in range(bar_area_x, bar_area_x + 5 * bar_w + 4 * bar_gap, 14):
        dr.line([(dx, ty), (dx + 7, ty)], fill=ACCENT_AMBER, width=1)
    dr.text((bar_area_x + 2, ty - 18), "gate threshold (τ_rel)", font=FONTS["mono_xs"], fill=ACCENT_AMBER)

    for i, (tok, val, is_target) in enumerate(tokens):
        bx = bar_area_x + i * (bar_w + bar_gap)
        cur_val = val * bar_u
        bh = max(6, int(bar_max_h * cur_val))
        col = ACCENT_CORAL if is_target else ACCENT_EMERALD
        dr.rounded_rectangle([bx, bar_base_y - bh, bx + bar_w, bar_base_y], radius=8, fill=(col[0], col[1], col[2], 215))
        val_txt = f"{cur_val:.2f}"
        tb = dr.textbbox((0, 0), val_txt, font=FONTS["mono_sm"])
        dr.text((bx + (bar_w - (tb[2] - tb[0])) // 2, bar_base_y - bh - 20), val_txt, font=FONTS["mono_sm"], fill=col)

        tok_bg = (90, 24, 34, 215) if is_target else (14, 58, 48, 215)
        tok_bd = (248, 113, 113, 155) if is_target else (52, 211, 153, 145)
        tb2 = dr.textbbox((0, 0), tok, font=FONTS["mono_sm"])
        tw2 = tb2[2] - tb2[0]
        dr.rounded_rectangle([bx, bar_base_y + 10, bx + bar_w, bar_base_y + 38], radius=7, fill=tok_bg, outline=tok_bd, width=1)
        dr.text((bx + (bar_w - tw2) // 2, bar_base_y + 16), tok, font=FONTS["mono_sm"], fill=TEXT_MAIN)

    dr.text((bar_area_x + 48, bar_base_y + 48), "RETAIN (α ≈ 0)", font=FONTS["mono_xs"], fill=ACCENT_EMERALD)
    dr.text((bar_area_x + 3 * (bar_w + bar_gap) + 18, bar_base_y + 48), "ERASE (α ≈ 1)", font=FONTS["mono_xs"], fill=ACCENT_CORAL)

    dr.rounded_rectangle([rx0 + 24, ry0 + rh - 88, rx0 + rw - 24, ry0 + rh - 22], radius=10, fill=(10, 16, 30, 238), outline=(127, 178, 255, 85), width=1)
    dr.text((rx0 + 40, ry0 + rh - 76), "h'_i = (1 − α(i)) h_i + α(i) P_safe h_i   ·   Frozen U-Net / DiT", font=FONTS["mono_sm"], fill=TEXT_MAIN)
    dr.text((rx0 + 40, ry0 + rh - 48), "O(1) slot mask deactivation (0.011–0.016 ms) · Zero drift to T−1", font=FONTS["mono_xs"], fill=ACCENT_EMERALD)

    draw_caption_bar(
        dr,
        "Sentence EOS matching identifies the blacklisted concept; its token entries localize projection so co-occurring objects remain untouched."
    )
    return img


def render_scene_5(base_bg, local_t, progress):
    """25.5s - 30.0s: Verified Cross-Backbone & Mixed-Bank Summary."""
    img = base_bg.copy()
    dr = ImageDraw.Draw(img)
    draw_hud(dr, "04 · VERIFIED CROSS-BACKBONE RESULTS", progress)

    draw_centered_text(dr, 86, "CentraGate · Verified Performance Across Backbones", FONTS["h1"], TEXT_MAIN)
    draw_centered_text(dr, 128, "Paired-Seed Evaluations on SD 1.5, Native 1024² SDXL, and FLUX.1-schnell (Tables 1, 3, 4, 5)", FONTS["mono_sm"], TEXT_SUB)

    cards = [
        ("16 / 30", "SD 1.5 JOINT PASS RATE (T = 100)", "53.3% vs. 16.7% DP-PriorLock · H-Score 50.85 vs. 40.78", ACCENT_EMERALD),
        ("0.869", "UNSEEN DINOv2 AT T = 1,000", "vs. 0.040 UCE & 0.009 DP-PriorLock · LPIPS 0.170 vs. 0.753", ACCENT_BLUE),
        ("+0.093", "CROSS-BACKBONE CompR RETENTION", "SDXL: 0.2807 vs. 0.2463 · FLUX.1-schnell: 0.2950 vs. 0.2016", ACCENT_AMBER),
        ("80 → 39", "MIXED-BANK I2P STRICT-5 HITS", "Per-entry calibration halves Flagged (46% → 23%) at T = 110", ACCENT_VIOLET),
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
            fill=(15, 22, 38, int(238 * ci)),
            outline=(col[0], col[1], col[2], int(130 * ci)), width=1
        )
        dr.rounded_rectangle([cx + 16, cy + 24, cx + 21, cy + ch - 24], radius=3, fill=(col[0], col[1], col[2], int(230 * ci)))
        dr.text((cx + 40, cy + 24), val, font=FONTS["kpi"], fill=lerp_rgb(BG_HEX, col, ci))
        dr.text((cx + 40, cy + 92), title, font=FONTS["mono_sm"], fill=lerp_rgb(BG_HEX, TEXT_MAIN, ci))
        dr.text((cx + 40, cy + 122), sub, font=FONTS["small"], fill=lerp_rgb(BG_HEX, TEXT_SUB, ci))

    draw_caption_bar(
        dr,
        "CentraGate: Scalable Continual Concept Erasure Without Weight Editing  ·  Anonymous ICME Supplementary Material"
    )
    return img


def render_frame(frame_idx, base_bg, crops, mask_r):
    t = frame_idx / FPS
    prog = frame_idx / max(1, TOTAL_FRAMES - 1)
    if t < 4.0:
        img = render_scene_1(base_bg, t)
    elif t < 11.5:
        img = render_scene_2(base_bg, crops, mask_r, t - 4.0, 7.5, prog)
    elif t < 19.0:
        img = render_scene_3(base_bg, crops, mask_r, t - 11.5, 7.5, prog)
    elif t < 25.5:
        img = render_scene_4(base_bg, t - 19.0, 6.5, prog)
    else:
        img = render_scene_5(base_bg, t - 25.5, prog)
    return img.convert("RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", default="/tmp/cg_icme_frames")
    ap.add_argument("--keyframes-only", action="store_true")
    args = ap.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base_bg = make_base_bg()
    crops = load_stage_crops(560, 386)
    mask_r = round_mask(560, 386, 12)

    if args.keyframes_only:
        samples = [
            ("icme_kf1_title.png", int(2.6 * FPS)),
            ("icme_kf2_erasure.png", int(7.2 * FPS)),
            ("icme_kf3_unseen.png", int(14.7 * FPS)),
            ("icme_kf4_mechanism.png", int(23.5 * FPS)),
            ("icme_kf5_summary.png", int(28.5 * FPS)),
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
