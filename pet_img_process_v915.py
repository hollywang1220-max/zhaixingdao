# 只处理 v9.15 新增的 5 张小屋插画（旧图已处理过，跳过）
# 关键：抠图裁剪后居中贴到固定 196:158 透明画布，保证 .hs-art object-fit 1:1 渲染、门坐标可线性换算
import sys
from pathlib import Path
from PIL import Image
from rembg import remove, new_session

SRC = Path(r"D:/家庭软件开发/小满摘星岛/star_goal_web/img/pet_src")
DST = Path(r"D:/家庭软件开发/小满摘星岛/star_goal_web/img/pet")
DST.mkdir(exist_ok=True)

NEW = ["house_dragon", "house_phoenix", "house_unicorn", "house_deer", "house_swan"]

CANVAS = (196, 158)  # 与 .hp-house 盒同比例（约 1.24:1）
MAXSIDE = 640

session = new_session("u2net")
print(f"processing {len(NEW)} house images...", flush=True)
for stem in NEW:
    f = SRC / (stem + ".png")
    if not f.exists():
        print(f"SKIP missing {stem}", flush=True)
        continue
    raw = Image.open(f).convert("RGBA")
    cut = remove(raw, session=session)
    bbox = cut.getbbox()
    if bbox:
        pad = int(max(bbox[2] - bbox[0], bbox[3] - bbox[1]) * 0.04)
        l, t = max(0, bbox[0] - pad), max(0, bbox[1] - pad)
        r, b = min(cut.width, bbox[2] + pad), min(cut.height, bbox[3] + pad)
        cut = cut.crop((l, t, r, b))
    # 等比缩放进 196:158 画布（留 2% 边距防溢出），居中
    cw, ch = CANVAS
    inner = (int(cw * 0.96), int(ch * 0.96))
    w, h = cut.size
    scale = min(1.0, inner[0] / w, inner[1] / h)
    if scale < 1.0:
        cut = cut.resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", CANVAS, (0, 0, 0, 0))
    canvas.paste(cut, ((cw - cut.width) // 2, (ch - cut.height) // 2), cut)
    # 输出再缩到 maxside 以内（保持画布比例）
    out_scale = min(1.0, MAXSIDE / cw)
    if out_scale < 1.0:
        canvas = canvas.resize((round(cw * out_scale), round(ch * out_scale)), Image.LANCZOS)
    out = DST / (stem + ".webp")
    canvas.save(out, "WEBP", quality=82)
    print(f"{stem:14s} {f.stat().st_size // 1024:5d}KB -> {out.stat().st_size // 1024:4d}KB  {canvas.size}", flush=True)
print("DONE")
