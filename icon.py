"""Dessine l'icone de l'app (PNG) sans dependance."""
import math, struct, zlib

LINE = [(70, 350), (160, 290), (230, 320), (320, 190), (442, 140)]


def dist(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)


def mix(c, d, k):
    k = max(0, min(1, k))
    return tuple(round(p + (q - p) * k) for p, q in zip(c, d))


for n in (180, 512):
    s, raw = 512 / n, bytearray()
    for j in range(n):
        raw.append(0)
        for i in range(n):
            x, y = (i + .5) * s, (j + .5) * s
            c = (23, 78, 55)
            if 70 <= x <= 442 and min(abs(y - h) for h in (160, 256, 352)) < 3:
                c = (60, 122, 95)
            c = mix(c, (242, 247, 241), (15 - min(dist(x, y, a, b) for a, b in zip(LINE, LINE[1:]))) / s + .5)
            c = mix(c, (240, 154, 128), (30 - math.hypot(x - 442, y - 140)) / s + .5)
            raw += bytes(c)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    with open(f"icon-{n}.png", "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))
