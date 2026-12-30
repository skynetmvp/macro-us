"""CAPE du S&P 500 (ratio de Shiller), écrit dans cape.json.
Source : fichier public de Robert Shiller, shillerdata.com. Seuls des ratios et des % sont publiés, ni cours ni bénéfices.
Le fichier est mensuel : on regarde une fois par jour s'il a changé. En cas de problème, on garde la dernière version connue."""
import json, os, re, statistics, sys, urllib.request
from datetime import datetime, timedelta, timezone

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "cape.json")
NOW = datetime.now(timezone.utc)
VERSION = 1
stamp = lambda t: t.strftime("%Y-%m-%dT%H:%M:%SZ")


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "macro-us/1.0 (usage personnel)"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()


def link():
    page = get("https://shillerdata.com/").decode("utf-8", "replace")
    m = re.search(r'(?:https:)?//img1\.wsimg\.com/[^"\'\s<>\\]*/ie_data\.xls[^"\'\s<>\\]*', page)
    if not m:
        raise ValueError("lien du fichier introuvable")
    return "https://" + m[0].split("//", 1)[1].replace("&amp;", "&")


def read(blob):
    """Une ligne par mois : (aaaa-mm, CAPE, indice des prix, taux 10 ans, cours réel dividendes compris)."""
    import xlrd
    s = xlrd.open_workbook(file_contents=blob).sheet_by_name("Data")
    first = next(i for i in range(s.nrows) if s.cell_type(i, 0) == 2 and 1870 < s.cell_value(i, 0) < 1872)
    head = [" ".join(" ".join(str(s.cell_value(i, c)) for i in range(first)).split()) for c in range(s.ncols)]
    print("Colonnes :", [h[-60:] for h in head])
    find = lambda ok: next((c for c, h in enumerate(head) if ok(h)), None)
    cape = find(lambda h: "CAPE" in h and "TR " not in h and "Excess" not in h)
    cpi, rate = find(lambda h: re.search(r"\bCPI$", h)), find(lambda h: "GS10" in h)
    total = find(lambda h: re.search(r"Real Total Return Price$", h))
    num = lambda i, c: s.cell_value(i, c) if c is not None and s.cell_type(i, c) == 2 else None
    if cape is None:
        raise ValueError("colonne CAPE introuvable")
    rows = []
    for i in range(first, s.nrows):
        d = num(i, 0)
        if d is None or not 1870 < d < 2100:
            break
        y, m = int(d + 1e-6), round((d - int(d + 1e-6)) * 100)  # 2026,1 veut dire octobre
        rows.append((f"{y}-{m:02d}", num(i, cape), num(i, cpi), num(i, rate), num(i, total)))
    return rows


def compute(rows):
    val = [(d, v) for d, v, *_ in rows if v]
    known, last = dict(val), val[-1][0]
    n = lambda d: int(d[:4]) * 12 + int(d[5:])
    # Contrôles : valeurs historiques connues, aucun mois sauté, fichier récent
    if not (43.5 < known.get("1999-12", 0) < 45 and 4 < known.get("1920-12", 0) < 6 and val[0][0] == "1881-01" and all(3 < v < 90 for _, v in val)):
        raise ValueError("valeurs du CAPE inattendues")
    if any(n(b[0]) - n(a[0]) != 1 for a, b in zip(rows, rows[1:])) or NOW.year * 12 + NOW.month - n(last) > 6:
        raise ValueError("mois manquants ou fichier trop ancien")
    all_v = [v for _, v in val]
    out = {"d": last, "now": round(all_v[-1], 1), "avg": round(statistics.mean(all_v), 1), "rank": round(sum(v < all_v[-1] for v in all_v) / len(all_v) * 100),
           "top": max(val, key=lambda x: x[1])[0]}
    # Courbe : une valeur par trimestre, puis tous les mois sur cinq ans
    out["pts"] = [[d, round(v, 1)] for i, (d, v) in enumerate(val) if int(d[5:]) % 3 == 0 or i >= len(val) - 60 or i == 0]
    # Prime : bénéfices rapportés au prix (1 / CAPE), moins le taux à 10 ans corrigé de l'inflation des dix dernières années
    prime = []
    for i in range(120, len(rows)):
        _, v, p, r, _ = rows[i]
        if v and p and r and rows[i - 120][2]:
            prime.append((rows[i][0], 100 / v, r, ((p / rows[i - 120][2]) ** .1 - 1) * 100))
    if prime:
        d, e, r, f = prime[-1]
        out["prime"] = {"d": d, "yield": round(e, 1), "rate": round(r, 1), "infl": round(f, 1), "now": round(e - r + f, 1), "avg": round(statistics.mean(a - b + c for _, a, b, c in prime), 1)}
    # Ce qui a suivi : rendement réel par an sur dix ans, dividendes compris
    after = [(rows[i][1], ((rows[i + 120][4] / rows[i][4]) ** .1 - 1) * 100) for i in range(len(rows) - 120) if rows[i][1] and rows[i][4] and rows[i + 120][4]]
    hi = [x for v, x in after if v >= 25]
    if len(hi) > 60:
        out["after"] = {"lim": 25, "med": round(statistics.median(hi), 1), "lo": round(min(hi), 1), "hi": round(max(hi), 1), "all": round(statistics.median(x for _, x in after), 1)}
    return out


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {}
    if old.get("v") == VERSION and old.get("seen", "") > stamp(NOW - timedelta(hours=20)):
        return
    url = link()
    if old.get("v") == VERSION and old.get("url") == url and old.get("t", "") > stamp(NOW - timedelta(days=7)):
        new = old
    else:
        new = {"v": VERSION, "url": url, "t": stamp(NOW), **compute(read(get(url)))}
    new["seen"] = stamp(NOW)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(new, f, ensure_ascii=False, separators=(",", ":"))
    print({k: v for k, v in new.items() if k != "pts"}, len(new["pts"]), "points")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # le CAPE ne doit jamais bloquer le reste de l'app
        print("::warning::CAPE : " + repr(e).replace("\n", " "))
        if "--strict" in sys.argv:
            raise
