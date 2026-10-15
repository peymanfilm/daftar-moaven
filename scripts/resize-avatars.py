# تبدیل پرتره‌های خام به آواتار ۲۵۶px سبک برای APK
from PIL import Image
import os

SRC = "/home/z/my-project/scripts/avatars_raw"
DST = "/home/z/my-project/public/avatars"
os.makedirs(DST, exist_ok=True)

ids = ["boss", "dg", "ali", "maryam", "hossein", "fateme", "sara", "mohammad", "zahra"]

for pid in ids:
    src = os.path.join(SRC, f"{pid}.png")
    dst = os.path.join(DST, f"{pid}.jpg")
    im = Image.open(src).convert("RGB")
    # برش مرکزی مربع + کوچک‌سازی
    w, h = im.size
    s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w + s) // 2, (h + s) // 2))
    im = im.resize((256, 256), Image.LANCZOS)
    im.save(dst, "JPEG", quality=82, optimize=True)
    print(pid, os.path.getsize(dst) // 1024, "KB")
print("done")
