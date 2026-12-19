import os, subprocess, shutil
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HOME = os.path.expanduser("~")
OUT = os.path.join(ROOT, "site", "assets", "img")
TMP = os.path.join(ROOT, "tools", "tmp_img")
os.makedirs(OUT, exist_ok=True); os.makedirs(TMP, exist_ok=True)

def to_webp(src, dst_name, width=1500, quality=76, crop=None):
    im = Image.open(src).convert("RGB")
    if crop:
        w,h = im.size
        l,t,r,b = crop
        im = im.crop((int(l*w), int(t*h), int(r*w), int(b*h)))
    if im.width > width:
        im = im.resize((width, int(im.height*width/im.width)), Image.LANCZOS)
    dst = os.path.join(OUT, dst_name)
    im.save(dst, "WEBP", quality=quality, method=6)
    print(f"{dst_name:28s} {im.size[0]}x{im.size[1]}  {os.path.getsize(dst)//1024} KB  <- {os.path.basename(src)}")

def pdf_to_png(pdf, out_prefix, dpi=150, page=1):
    base = os.path.join(TMP, out_prefix)
    subprocess.run(["pdftoppm","-png","-r",str(dpi),"-f",str(page),"-l",str(page),"-singlefile",pdf,base], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return base + ".png"

# --- Research figures
to_webp(f"{HOME}/大学生创新创业大赛/成果工作区/01_论文/英文投稿包/figures_en/fig2_architecture_en.png", "p1-parcelbridge.webp", 1500, 78)
to_webp(f"{HOME}/大创第二篇_空间推理与内容创作/Paper2_CVPR_Style_ZH/figs_zh/fig1_zh_teaser_v2.png", "p2-verso.webp", 1500, 76)
to_webp(f"{HOME}/大创第三篇/figures_archive_v1/zh/fig1_teaser.png", "p3-anisoshift.webp", 1500, 76)
p = pdf_to_png(f"{HOME}/大创第四篇/paper/figures/fig1_centragate_teaser_en.pdf", "p4", 170)
to_webp(p, "p4-centragate.webp", 1500, 78)
to_webp(f"{HOME}/大创第五篇/paper/figures/fig1_overview.png", "p5-unmute.webp", 1500, 76)
p = pdf_to_png(f"{HOME}/大创第六篇/paper/fig1_overview_v3.pdf", "p6", 170)
to_webp(p, "p6-readout.webp", 1500, 76)

# --- Systems
to_webp(f"{HOME}/大学生创新创业大赛/成果工作区/01_论文/英文投稿包/figures_en/fig5_aus_sea_wide_en.png", "s1-parcelbridge-sys.webp", 1400, 76)
to_webp(f"{HOME}/时空智能物联网系统/output/playwright/1440-platform.png", "s2-iot.webp", 1400, 80)
farm_candidates = []
for root, _, files in os.walk(f"{HOME}/耕地检测VLM/T1_30"):
    for f in files:
        if f.lower().endswith((".jpg",".jpeg",".png")):
            farm_candidates.append(os.path.join(root,f))
farm_candidates.sort()
print("farm candidates:", len(farm_candidates))
if farm_candidates:
    to_webp(farm_candidates[len(farm_candidates)//2], "s3-farmland.webp", 1200, 78)

# --- OG image
to_webp(f"{HOME}/大学生创新创业大赛/成果工作区/01_论文/英文投稿包/figures_en/fig2_architecture_en.png", "og-cover.webp", 1200, 80, crop=(0,0,1,1))

# --- Social card: JPG 1200x630 (most OG crawlers do not accept WebP) ---
og = Image.open(os.path.join(OUT, "og-cover.webp")).convert("RGB")
card = Image.new("RGB", (1200, 630), (241, 238, 229))
og.thumbnail((1200, 630), Image.LANCZOS)
card.paste(og, ((1200 - og.width) // 2, (630 - og.height) // 2))
card.save(os.path.join(OUT, "og-cover.jpg"), "JPEG", quality=86, optimize=True, progressive=True)
