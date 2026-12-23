#!/usr/bin/env python3
"""حارس لقطات متجر SnabbaLexinet (3.4.7): قبل أي إرسال قادم يقيس
المقاس الرسمي، قصّ المحتوى عند الحواف اليسرى/اليمنى في منطقة العنوان
والأعلى، تباين أفتح/أغمق نص فعلي مقابل خلفية الشاشة، وصفر بنفسجي/زهري.
PNG بفك ترميز مكتبة قياسية فقط. --self-test يثبت أنه يرفض قصاً وتبايناً ضعيفاً."""
import glob, os, struct, subprocess, sys, tempfile, zlib
from collections import Counter

EXPECTED = {"iphone69": (1320, 2868), "ipad13": (2064, 2752)}
FOLDERS = ["iphone69-ar", "iphone69-sv", "ipad13-ar", "ipad13-sv"]

def read_png(path):
    data = open(path, "rb").read()
    assert data[:8] == b"\x89PNG\r\n\x1a\n", "not png"
    pos, idat, w, h, depth, ctype = 8, b"", 0, 0, 0, 0
    while pos < len(data):
        ln, typ = struct.unpack(">I4s", data[pos:pos+8]); chunk = data[pos+8:pos+8+ln]; pos += 12 + ln
        if typ == b"IHDR": w, h, depth, ctype = struct.unpack(">IIBB", chunk[:10])
        elif typ == b"IDAT": idat += chunk
        elif typ == b"IEND": break
    assert depth == 8 and ctype in (2, 6), f"unsupported png depth={depth} type={ctype}"
    ch = 3 if ctype == 2 else 4
    raw, stride = zlib.decompress(idat), w * ch
    rows, prev, i = [], bytearray(stride), 0
    for _ in range(h):
        f = raw[i]; line = bytearray(raw[i+1:i+1+stride]); i += 1 + stride
        if f == 1:
            for x in range(ch, stride): line[x] = (line[x] + line[x-ch]) & 255
        elif f == 2:
            for x in range(stride): line[x] = (line[x] + prev[x]) & 255
        elif f == 3:
            for x in range(stride):
                a = line[x-ch] if x >= ch else 0
                line[x] = (line[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(stride):
                a = line[x-ch] if x >= ch else 0; b = prev[x]; c = prev[x-ch] if x >= ch else 0
                p = a + b - c; pa, pb, pc = abs(p-a), abs(p-b), abs(p-c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                line[x] = (line[x] + pr) & 255
        rows.append(bytes(line)); prev = line
    return w, h, ch, rows


def read_image(path):
    """sips على الماك: تصغير للنصف وتحويل BMP فيُقاس بسرعة؛ وإلا فك PNG."""
    w0, h0 = png_size(path)
    if sys.platform == "darwin":
        with tempfile.TemporaryDirectory() as td:
            out = os.path.join(td, "x.bmp")
            r = subprocess.run(["sips", "-Z", str(max(w0, h0)//2), "-s", "format", "bmp", path, "--out", out],
                               capture_output=True)
            if r.returncode == 0 and os.path.exists(out):
                return (w0, h0) + read_bmp(out)
    w, h, ch, rows = read_png(path)
    return w, h, w, h, ch, rows

def png_size(path):
    d = open(path, "rb").read(24)
    return struct.unpack(">II", d[16:24])

def read_bmp(path):
    d = open(path, "rb").read()
    off = struct.unpack("<I", d[10:14])[0]
    w, h = struct.unpack("<ii", d[18:26]); bpp = struct.unpack("<H", d[28:30])[0]
    ch = bpp // 8; flip = h > 0; h = abs(h)
    stride = ((w * ch + 3) // 4) * 4
    rows = []
    for y in range(h):
        src = h - 1 - y if flip else y
        row = d[off+src*stride:off+src*stride+w*ch]
        # BMP BGR(A) -> RGB(A)
        ba = bytearray(row)
        ba[0::ch], ba[2::ch] = row[2::ch], row[0::ch]
        rows.append(bytes(ba))
    return w, h, ch, rows

def lum(r, g, b):
    f = lambda v: (v/255)/12.92 if v/255 <= 0.04045 else ((v/255+0.055)/1.055) ** 2.4
    return 0.2126*f(r) + 0.7152*f(g) + 0.0722*f(b)

def check(path):
    w, h, sw, sh, ch, rows = read_image(path)
    folder = os.path.basename(os.path.dirname(path))
    dev = folder.rsplit("-", 1)[0]
    errs = []
    if EXPECTED.get(dev) and (w, h) != EXPECTED[dev]:
        errs.append(f"size {w}x{h} != {EXPECTED[dev]}")
    # عيّنة كل 4 بكسل: خلفية غالبة + أقصى تباين نص + بنفسجي/زهري
    colors, violet = Counter(), 0
    for y in range(0, sh, 2):
        row = rows[y]
        for x in range(0, sw, 2):
            r, g, b = row[x*ch], row[x*ch+1], row[x*ch+2]
            colors[(r, g, b)] += 1
            if b > 90 and b >= r and r > g + 15: violet += 1
            if r > 180 and g < 130 and b > 120 and r > g + 60: violet += 1
    bg, bg_n = colors.most_common(1)[0]
    total = sum(colors.values())
    if bg_n / total > 0.92: errs.append(f"near-blank bg {bg_n/total:.2f}")
    # عتبة فوق ضجيج الإيموجي/الأعلام (عشرات العيّنات) وتحت أي سمة بنفسجية حقيقية
    if violet > max(50, total * 0.0005): errs.append(f"violet/pink samples {violet}")
    bg_l = lum(*bg)
    # تباين: لون نص متكرر (>=0.05% عيّنات) بأعلى تباين عن الخلفية
    best = 0
    for c, n in colors.items():
        if n >= total * 0.0001 and c != bg:
            l = lum(*c); best = max(best, (max(l, bg_l)+0.05)/(min(l, bg_l)+0.05))
    if best < 4.5: errs.append(f"text contrast {best:.2f} < 4.5 vs bg {bg}")
    # قصّ حواف: محتوى مختلف عن الخلفية ملاصق للحافة اليسرى/اليمنى
    # في أعلى 85% (الشريط السفلي العريض ملتصق عمداً فيُستثنى أسفل 15%)
    def diff(x, y):
        row = rows[y]; return max(abs(row[x*ch]-bg[0]), abs(row[x*ch+1]-bg[1]), abs(row[x*ch+2]-bg[2])) > 40
    edge_rows = 0
    for y in range(0, int(sh*0.85), 1):
        if diff(0, y) or diff(1, y) or diff(sw-1, y) or diff(sw-2, y): edge_rows += 1
    if edge_rows > sh * 0.02: errs.append(f"edge-touch rows {edge_rows} (clipped title/content?)")
    return errs, {"size": f"{w}x{h}", "bg": bg, "contrast": round(best, 2), "edge_rows": edge_rows}

def write_png(path, w, h, fn):
    raw = b""
    for y in range(h):
        raw += b"\x00" + b"".join(bytes(fn(x, y)) for x in range(w))
    def chunk(t, d):
        c = t + d; return struct.pack(">I", len(d)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    open(path, "wb").write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
                            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))

def self_test():
    os.makedirs("/tmp/shot-guard-selftest/iphone69-ar", exist_ok=True)
    good = "/tmp/shot-guard-selftest/iphone69-ar/good.png"
    write_png(good, 1320, 2868, lambda x, y: (18, 58, 82) if 200 < x < 1100 and 300 < y < 1800 else (238, 246, 251))
    clipped = "/tmp/shot-guard-selftest/iphone69-ar/clipped.png"
    write_png(clipped, 1320, 2868, lambda x, y: (18, 58, 82) if x < 700 and 300 < y < 900 else (238, 246, 251))
    weak = "/tmp/shot-guard-selftest/iphone69-ar/weak.png"
    write_png(weak, 1320, 2868, lambda x, y: (210, 225, 235) if 200 < x < 900 and 300 < y < 900 else (238, 246, 251))
    g, _ = check(good); c, _ = check(clipped); wk, _ = check(weak)
    assert not g, g
    assert any("edge-touch" in e for e in c), c
    assert any("contrast" in e for e in wk), wk
    print("self-test ok: passes clean, rejects edge-clipped and low-contrast")
    return 0

def main():
    if "--self-test" in sys.argv: return self_test()
    files = []
    for f in FOLDERS: files += sorted(glob.glob(f"store/screenshots/{f}/0*.png"))
    if len(files) != 20:
        print(f"FAIL expected 20 store screenshots, found {len(files)}"); return 1
    bad = 0
    for f in files:
        errs, info = check(f)
        print(("FAIL " if errs else "ok   ") + f, info, "; ".join(errs))
        bad += bool(errs)
    print(f"store-screenshot-guard: {20-bad}/20 ok")
    return 1 if bad else 0

if __name__ == "__main__":
    sys.exit(main())
