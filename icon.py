"""Dessine l'icone Oss1st (PNG) sans dependance : la courbe monte et devient le 1."""
import math, re, struct, zlib

BLUE, WHITE, GOLD = (11, 102, 201), (255, 255, 255), (255, 194, 75)
LINE = [(70, 272), (140, 218), (198, 252), (318, 106), (318, 424)]
BASE, SIZE = 424, .124
# Lettres de Poppins Bold (licence OFL)
GLYPH = {
    "O": "M33 353Q33 456 82 538Q130 620 212 666Q295 712 394 712Q493 712 576 666Q658 620 706 538Q753 456 753 353Q753 250 705 168Q657 85 575 39Q493 -7 394 -7Q295 -7 212 39Q130 85 82 168Q33 250 33 353ZM579 353Q579 446 528 502Q478 557 394 557Q309 557 258 502Q208 447 208 353Q208 260 258 204Q309 149 394 149Q478 149 528 205Q579 261 579 353Z",
    "s": "M32 183H201Q204 154 228 136Q252 118 287 118Q319 118 336 130Q354 143 354 163Q354 187 329 198Q304 210 248 224Q188 238 148 254Q108 269 79 302Q50 336 50 393Q50 441 76 480Q103 520 154 543Q206 566 277 566Q382 566 442 514Q503 462 512 376H354Q350 405 328 422Q307 439 272 439Q242 439 226 428Q210 416 210 396Q210 372 236 360Q261 348 315 336Q377 320 416 304Q455 289 484 254Q514 220 515 162Q515 113 488 74Q460 36 408 14Q357 -8 289 -8Q216 -8 159 17Q102 42 69 86Q36 129 32 183Z",
    "t": "M373 145V0H286Q193 0 141 46Q89 91 89 194V416H21V558H89V694H260V558H372V416H260V192Q260 167 272 156Q284 145 312 145Z",
}
WORD = [("O", 54), ("s", 149.5), ("s", 216.7), ("s", 346), ("t", 413.2)]


def edges():
    """Contours des lettres, en segments."""
    out = []
    for name, left in WORD:
        cur = start = None
        for cmd, args in re.findall(r"([MHVLQZ])([^MHVLQZ]*)", GLYPH[name]):
            v = [float(n) for n in args.split()]
            if cmd == "M":
                cur = start = tuple(v)
                continue
            if cmd == "Q":
                a, b, c = cur, v[:2], v[2:]
                new = [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * q + t * t * r for p, q, r in zip(a, b, c)) for t in (i / 8 for i in range(1, 9))]
            else:
                new = [{"H": lambda: (v[0], cur[1]), "V": lambda: (cur[0], v[0]), "L": lambda: tuple(v), "Z": lambda: start}[cmd]()]
            for p in new:
                out.append(tuple((left + x * SIZE, BASE - y * SIZE) for x, y in (cur, p)))
                cur = p
    return out


def dist(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)


def mix(c, d, k):
    k = max(0, min(1, k))
    return tuple(round(p + (q - p) * k) for p, q in zip(c, d))


EDGES, SUB = edges(), 5
for n in (180, 512):
    s, raw = 512 / n, bytearray()
    for j in range(n):
        cover = [0.0] * n  # part de chaque pixel couverte par une lettre
        for k in range(SUB):
            y = (j + (k + .5) / SUB) * s
            xs = sorted(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) for a, b in EDGES if (a[1] <= y) != (b[1] <= y))
            for x0, x1 in zip(xs[::2], xs[1::2]):
                for i in range(int(x0 / s), min(n, int(x1 / s) + 1)):
                    cover[i] += max(0, min(x1 / s, i + 1) - max(x0 / s, i)) / SUB
        raw.append(0)
        for i in range(n):
            x, y = (i + .5) * s, (j + .5) * s
            c = mix(BLUE, WHITE, cover[i])
            near = min(dist(x, y, a, b) for a, b in zip(LINE, LINE[1:]))
            raw += bytes(mix(c, GOLD, min((20 - near) / s + .5, (BASE - y) / s + .5)))
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    with open(f"icon-{n}.png", "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b""))
