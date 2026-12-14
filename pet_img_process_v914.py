# 只处理 v9.14 新增的 27 张（旧图已处理过，跳过）
import sys
from pathlib import Path
from PIL import Image
from rembg import remove, new_session

SRC = Path(r"D:/家庭软件开发/小满摘星岛/star_goal_web/img/pet_src")
DST = Path(r"D:/家庭软件开发/小满摘星岛/star_goal_web/img/pet")
DST.mkdir(exist_ok=True)

NEW = [
    "unicorn_baby", "unicorn_juv", "unicorn_adult",
    "deer_baby", "deer_juv", "deer_adult",
    "swan_baby", "swan_juv", "swan_adult",
    "dragon_baby", "dragon_juv", "dragon_adult",
    "phoenix_baby", "phoenix_juv", "phoenix_adult",
    "egg_rare", "egg_mythic",
    "eq_rcrystal", "eq_rcape", "eq_dbell", "eq_dleaf", "eq_sveil",
    "eq_spearl", "eq_dhorn", "eq_darmor", "eq_pwing", "eq_pflame",
]

session = new_session("u2net")
print(f"processing {len(NEW)} new images...", flush=True)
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
    maxside = 256 if stem.startswith("eq_") else 512
    w, h = cut.size
    scale = min(1.0, maxside / max(w, h))
    if scale < 1.0:
        cut = cut.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    out = DST / (stem + ".webp")
    cut.save(out, "WEBP", quality=80)
    print(f"{stem:16s} {f.stat().st_size // 1024:5d}KB -> {out.stat().st_size // 1024:4d}KB  {cut.size}", flush=True)
print("DONE")
