import sys, os
from pathlib import Path
from PIL import Image
from rembg import remove, new_session

SRC = Path(r"D:/家庭软件开发/小满摘星岛/star_goal_web/img/pet_src")
DST = Path(r"D:/家庭软件开发/小满摘星岛/star_goal_web/img/pet")
DST.mkdir(exist_ok=True)

session = new_session("u2net")
files = sorted(SRC.glob("*.png"))
print(f"processing {len(files)} images...", flush=True)

total_src = total_out = 0
for f in files:
    raw = Image.open(f).convert("RGBA")
    cut = remove(raw, session=session)
    bbox = cut.getbbox()
    if bbox:
        pad = int(max(bbox[2]-bbox[0], bbox[3]-bbox[1]) * 0.04)
        l, t = max(0, bbox[0]-pad), max(0, bbox[1]-pad)
        r, b = min(cut.width, bbox[2]+pad), min(cut.height, bbox[3]+pad)
        cut = cut.crop((l, t, r, b))
    maxside = 256 if f.stem.startswith("eq_") else 512
    w, h = cut.size
    scale = min(1.0, maxside / max(w, h))
    if scale < 1.0:
        cut = cut.resize((round(w*scale), round(h*scale)), Image.LANCZOS)
    out = DST / (f.stem + ".webp")
    cut.save(out, "WEBP", quality=80)
    s1, s2 = f.stat().st_size, out.stat().st_size
    total_src += s1; total_out += s2
    print(f"{f.stem:16s} {s1//1024:5d}KB -> {s2//1024:4d}KB  {cut.size}", flush=True)

print(f"DONE total {total_src//1024//1024}MB -> {total_out//1024//1024}MB")
