"""Fourchette probable du S&P 500 sur 10 séances, écrite dans prev.json.
Volatilité GJR-GARCH mélangée à celle des options (VIX 9 et 30 jours), chocs rééchantillonnés (filtered historical simulation),
jours CPI / emploi / Fed plus agités, et test glissant sur le passé sans regarder l'avenir.
Seuls des résultats en % sont publiés, jamais les cours : l'indice appartient à S&P et le VIX au Cboe.
Sources : Cboe (indice et volatilités), Trésor et Fed de New York (taux), BLS (inflation)."""
import csv, hashlib, io, json, math, os, sys, time, urllib.request
from datetime import date, datetime, timedelta, timezone
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "prev.json")
NOW = datetime.now(timezone.utc)
VERSION = 4
H = 10            # séances
SHOWN = 400       # trajectoires publiées pour le graphique, sur les 60 000 simulées
WEIGHT = 0.5      # part des options dans le mélange, fixée d'avance
FADE = 0.95       # l'écart entre options et GARCH se résorbe de 5 % par séance
FIRST = 1500      # séances d'apprentissage avant le premier test
STEP = 63         # réestimation tous les trimestres
QS = np.array([2.5, 5, 10, 25, 50, 75, 90, 95, 97.5]) / 100
GRID = np.arange(0.05, 0.96, 0.05)

# Dates officielles passées (BLS et Fed, relevées le 25/12/2026) et à venir
CPI = """2017-01-18 2017-02-15 2017-03-15 2017-04-14 2017-05-12 2017-06-14 2017-07-14 2017-08-11 2017-09-14 2017-10-13 2017-11-15 2017-12-13
2018-01-12 2018-02-14 2018-03-13 2018-04-11 2018-05-10 2018-06-12 2018-07-12 2018-08-10 2018-09-13 2018-10-11 2018-11-14 2018-12-12
2019-01-11 2019-02-13 2019-03-12 2019-04-10 2019-05-10 2019-06-12 2019-07-11 2019-08-13 2019-09-12 2019-10-10 2019-11-13 2019-12-11
2020-01-14 2020-02-13 2020-03-11 2020-04-10 2020-05-12 2020-06-10 2020-07-14 2020-08-12 2020-09-11 2020-10-13 2020-11-12 2020-12-10
2021-01-13 2021-02-10 2021-03-10 2021-04-13 2021-05-12 2021-06-10 2021-07-13 2021-08-11 2021-09-14 2021-10-13 2021-11-10 2021-12-10
2022-01-12 2022-02-10 2022-03-10 2022-04-12 2022-05-11 2022-06-10 2022-07-13 2022-08-10 2022-09-13 2022-10-13 2022-11-10 2022-12-13
2023-01-12 2023-02-14 2023-03-14 2023-04-12 2023-05-10 2023-06-13 2023-07-12 2023-08-10 2023-09-13 2023-10-12 2023-11-14 2023-12-12
2024-01-11 2024-02-13 2024-03-12 2024-04-10 2024-05-15 2024-06-12 2024-07-11 2024-08-14 2024-09-11 2024-10-10 2024-11-13 2024-12-11
2025-01-15 2025-02-12 2025-03-12 2025-04-10 2025-05-13 2025-06-11 2025-07-15 2025-08-12 2025-09-11 2025-10-24 2025-12-18
2026-01-13 2026-02-13 2026-03-11 2026-04-10 2026-05-12 2026-06-10 2026-07-14 2026-08-12 2026-09-11 2026-10-14 2026-11-10 2026-12-10
2027-01-13 2027-02-11 2027-03-10 2027-04-13 2027-05-12 2027-06-10 2027-07-14 2027-08-11 2027-09-14 2027-10-14 2027-11-10 2027-12-10""".split()
JOBS = """2017-01-06 2017-02-03 2017-03-10 2017-04-07 2017-05-05 2017-06-02 2017-07-07 2017-08-04 2017-09-01 2017-10-06 2017-11-03 2017-12-08
2018-01-05 2018-02-02 2018-03-09 2018-04-06 2018-05-04 2018-06-01 2018-07-06 2018-08-03 2018-09-07 2018-10-05 2018-11-02 2018-12-07
2019-01-04 2019-02-01 2019-03-08 2019-04-05 2019-05-03 2019-06-07 2019-07-05 2019-08-02 2019-09-06 2019-10-04 2019-11-01 2019-12-06
2020-01-10 2020-02-07 2020-03-06 2020-04-03 2020-05-08 2020-06-05 2020-07-02 2020-08-07 2020-09-04 2020-10-02 2020-11-06 2020-12-04
2021-01-08 2021-02-05 2021-03-05 2021-04-02 2021-05-07 2021-06-04 2021-07-02 2021-08-06 2021-09-03 2021-10-08 2021-11-05 2021-12-03
2022-01-07 2022-02-04 2022-03-04 2022-04-01 2022-05-06 2022-06-03 2022-07-08 2022-08-05 2022-09-02 2022-10-07 2022-11-04 2022-12-02
2023-01-06 2023-02-03 2023-03-10 2023-04-07 2023-05-05 2023-06-02 2023-07-07 2023-08-04 2023-09-01 2023-10-06 2023-11-03 2023-12-08
2024-01-05 2024-02-02 2024-03-08 2024-04-05 2024-05-03 2024-06-07 2024-07-05 2024-08-02 2024-09-06 2024-10-04 2024-11-01 2024-12-06
2025-01-10 2025-02-07 2025-03-07 2025-04-04 2025-05-02 2025-06-06 2025-07-03 2025-08-01 2025-09-05 2025-11-20 2025-12-16
2026-01-09 2026-02-11 2026-03-06 2026-04-03 2026-05-08 2026-06-05 2026-07-02 2026-08-07 2026-09-04 2026-10-02 2026-11-06 2026-12-04
2027-01-08 2027-02-05 2027-03-05 2027-04-02 2027-05-07 2027-06-04 2027-07-02 2027-08-06 2027-09-03 2027-10-08 2027-11-05 2027-12-03""".split()
FOMC = """2017-02-01 2017-03-15 2017-05-03 2017-06-14 2017-07-26 2017-09-20 2017-11-01 2017-12-13
2018-01-31 2018-03-21 2018-05-02 2018-06-13 2018-08-01 2018-09-26 2018-11-08 2018-12-19
2019-01-30 2019-03-20 2019-05-01 2019-06-19 2019-07-31 2019-09-18 2019-10-30 2019-12-11
2020-01-29 2020-04-29 2020-06-10 2020-07-29 2020-09-16 2020-11-05 2020-12-16
2021-01-27 2021-03-17 2021-04-28 2021-06-16 2021-07-28 2021-09-22 2021-11-03 2021-12-15
2022-01-26 2022-03-16 2022-05-04 2022-06-15 2022-07-27 2022-09-21 2022-11-02 2022-12-14
2023-02-01 2023-03-22 2023-05-03 2023-06-14 2023-07-26 2023-09-20 2023-11-01 2023-12-13
2024-01-31 2024-03-20 2024-05-01 2024-06-12 2024-07-31 2024-09-18 2024-11-07 2024-12-18
2025-01-29 2025-03-19 2025-05-07 2025-06-18 2025-07-30 2025-09-17 2025-10-29 2025-12-10
2026-01-28 2026-03-18 2026-04-29 2026-06-17 2026-07-29 2026-09-16 2026-10-28 2026-12-09
2027-01-27 2027-03-17 2027-04-28 2027-06-09 2027-07-28 2027-09-15 2027-10-27 2027-11-17""".split()
KINDS = [("cpi", set(CPI)), ("jobs", set(JOBS)), ("fomc", set(FOMC))]
START = "2011-01-04"  # début du VIX à 9 jours
KNOWN = "2017-01-01"  # début des dates CPI, emploi et Fed ci-dessus


# ---------- Données ----------
def get(url, body=None, tries=3):
    head = {"User-Agent": "macro-us/1.0 (usage personnel)"}
    if body:
        head["Content-Type"] = "application/json"
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=body, headers=head), timeout=30) as r:
                return r.read().decode("utf-8-sig")
        except Exception as e:
            if n == tries - 1:
                raise ValueError(f"{url[:70]} : {e!r}")
            time.sleep(4)


def day(us):
    return datetime.strptime(us, "%m/%d/%Y").date().isoformat()


def cboe(name, col):
    rows = csv.DictReader(io.StringIO(get(f"https://cdn-api.cboe.com/api/global/us_indices/daily_prices/{name}_History.csv")))
    out = {day(x["DATE"]): float(x[col]) for x in rows if x.get(col) and float(x[col]) > 0}
    if len(out) < 2000:
        raise ValueError(name + " : historique incomplet")
    return {d: v for d, v in out.items() if d >= START}


def rates():
    y2, y10 = {}, {}
    for y in range(2016, (NOW - timedelta(days=4)).year + 1):  # pas encore de taux les premiers jours de janvier
        url = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/"
               f"{y}/all?type=daily_treasury_yield_curve&field_tdr_date_value={y}&page&_format=csv")
        for x in csv.DictReader(io.StringIO(get(url))):
            if x.get("2 Yr") and x.get("10 Yr"):
                y2[day(x["Date"])], y10[day(x["Date"])] = float(x["2 Yr"]), float(x["10 Yr"])
    rows = json.loads(get(f"https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate=2016-01-04&endDate={NOW.date()}"))["refRates"]
    return {"y2": y2, "y10": y10, "fed": {x["effectiveDate"]: float(x["targetRateTo"]) for x in rows if x.get("targetRateTo")}}


def prices(old):
    """Indice CPI mensuel, redemandé seulement après une nouvelle publication (quota du BLS)."""
    out = max(d for d in CPI if d <= NOW.date().isoformat())
    if old.get("cpi") and old.get("cpi_t") == out and out < NOW.date().isoformat():
        return old["cpi"], out
    body = json.dumps({"seriesid": ["CUUR0000SA0"], "startyear": str(NOW.year - 9), "endyear": str(NOW.year)}).encode()
    got = json.loads(get("https://api.bls.gov/publicAPI/v1/timeseries/data/", body))["Results"]["series"][0]["data"]
    new = {f"{x['year']}-{x['period'][1:]}": float(x["value"]) for x in got if x["period"] != "M13" and x["value"].replace(".", "").isdigit()}
    if not new:
        raise ValueError("BLS : réponse vide")
    return dict(sorted({**old.get("cpi", {}), **new}.items())), out


def load(old):
    raw = {"SPX": cboe("SPX", "SPX"), "VIX": cboe("VIX", "CLOSE"), "VIX9D": cboe("VIX9D", "CLOSE")}
    try:  # utiles, mais la fourchette se calcule aussi sans
        raw.update(rates())
        raw["cpi"], raw["cpi_t"] = prices(old)
    except Exception as e:
        print("::warning::prévision, taux ou CPI absents : " + str(e).replace("\n", " "))
        raw = {k: raw[k] for k in ("SPX", "VIX", "VIX9D")}
    return raw


def fill(series, days):
    """Dernière valeur connue à chaque séance."""
    keys, out, i, last = sorted(series), [], 0, float("nan")
    for d in days:
        while i < len(keys) and keys[i] <= d:
            last = series[keys[i]]
            i += 1
        out.append(last)
    return np.array(out)


# ---------- Calendrier de la Bourse de New York ----------
def easter(y):
    a, b, c = y % 19, y // 100, y % 100
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    k = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * k) // 451
    return date(y, (h + k - 7 * m + 114) // 31, (h + k - 7 * m + 114) % 31 + 1)


def closed(y):
    nth = lambda m, wd, n: date(y, m, 1) + timedelta(days=(wd - date(y, m, 1).weekday()) % 7 + 7 * (n - 1))
    out = {nth(1, 0, 3), nth(2, 0, 3), easter(y) - timedelta(days=2), nth(9, 0, 1), nth(11, 3, 4)}
    out.add(date(y, 5, 31) - timedelta(days=date(y, 5, 31).weekday()))
    for m, d in ((1, 1), (6, 19), (7, 4), (12, 25)):
        x = date(y, m, d)
        if x.weekday() == 5 and m == 1:
            continue  # un 1er janvier tombant un samedi n'est pas rattrapé
        out.add(x - timedelta(days=1) if x.weekday() == 5 else x + timedelta(days=1) if x.weekday() == 6 else x)
    return out


def sessions(last, n):
    d, out = date.fromisoformat(last), []
    while len(out) < n:
        d += timedelta(days=1)
        if d.weekday() < 5 and d not in closed(d.year):
            out.append(d.isoformat())
    return out


# ---------- Volatilité ----------
def filt(p, r, h0):
    """Variance GJR-GARCH de chaque séance, connue la veille. Renvoie aussi celle de la séance suivante."""
    w, a, g, b = p
    out, h = np.empty(len(r) + 1), h0
    for i, x in enumerate(r.tolist()):
        out[i] = h
        h = w + (a + (g if x < 0 else 0.0)) * x * x + b * h
    out[-1] = h
    return out


def params(u, var):
    """Paramètres libres vers GARCH stationnaire, avec variance de long terme ciblée."""
    s = [1 / (1 + math.exp(-max(-30, min(30, x)))) for x in u]
    pers = 0.80 + 0.195 * s[0]
    news = 0.02 + 0.28 * s[1]          # a + g/2
    a = news * s[2]
    return var * (1 - pers), a, 2 * (news - a), pers - news


def nelder(f, x0, steps=160):
    n = len(x0)
    pts = [np.array(x0, float)] + [np.array(x0, float) + 0.8 * np.eye(n)[i] for i in range(n)]
    val = [f(p) for p in pts]
    for _ in range(steps):
        o = np.argsort(val)
        pts, val = [pts[i] for i in o], [val[i] for i in o]
        if val[-1] - val[0] < 1e-3:
            break
        c = sum(pts[:-1]) / n
        x = c + (c - pts[-1])
        fx = f(x)
        if fx < val[0]:
            y = c + 2 * (c - pts[-1])
            fy = f(y)
            pts[-1], val[-1] = (y, fy) if fy < fx else (x, fx)
        elif fx < val[-2]:
            pts[-1], val[-1] = x, fx
        else:
            y = c + 0.5 * (pts[-1] - c)
            fy = f(y)
            if fy < val[-1]:
                pts[-1], val[-1] = y, fy
            else:
                pts = [pts[0]] + [pts[0] + 0.5 * (p - pts[0]) for p in pts[1:]]
                val = [val[0]] + [f(p) for p in pts[1:]]
    return pts[int(np.argmin(val))]


def fit(r, start=(1.0, 0.0, -1.5)):
    var = float(np.mean(np.minimum(r * r, np.quantile(r * r, 0.995))))

    def loss(u):  # vraisemblance de Student (6 degrés), peu sensible aux krachs
        h = filt(params(u, var), r, var)[:-1]
        return float(np.sum(0.5 * np.log(h) + 3.5 * np.log1p(r * r / (4 * h))))
    u = nelder(loss, start)
    return params(u, var), u, var


def boost(z2, kinds, upto, lo=0):
    """Combien un jour CPI, emploi ou Fed remue plus qu'un jour ordinaire, ramené vers 1 car peu d'exemples."""
    kinds, cap = kinds[lo:upto], np.minimum(z2[lo:upto], 12)
    if len(cap) < 250:
        return np.ones(kinds.shape[1])
    plain = cap[kinds.sum(1) == 0].mean()
    out = []
    for k in range(kinds.shape[1]):
        x = cap[kinds[:, k] > 0]
        n = len(x)
        out.append(max(1.0, 1 + (x.mean() / plain - 1) * n / (n + 30)) if n else 1.0)
    return np.array(out)


def mult(kinds, b):
    return np.where(kinds > 0, b, 1.0).max(1)


# ---------- Modèle complet, estimé sur les séances < upto ----------
class Model:
    def __init__(self, r, imp, kinds, upto, lo, w=WEIGHT, events=True, start=(1.0, 0.0, -1.5)):
        """imp : variance par séance lue dans les options chaque soir ; kinds couvre aussi les H séances à venir."""
        R = r[:upto]
        self.w = w
        # Tendance : rendement moyen observé, ramené vers 6 % par an
        self.mu = (R.sum() + 2520 * 0.06 / 252) / (len(R) + 2520)
        x = r - self.mu
        p, u, var = fit(x[:upto], start)
        self.b = np.ones(kinds.shape[1])
        if events:
            h = filt(p, x[:upto], var)[:-1]
            self.b = boost(x[:upto] ** 2 / h, kinds, upto, lo)
            p, u, var = fit(x[:upto] / np.sqrt(mult(kinds[:upto], self.b)), u)
        self.p, self.u, self.var = p, u, var
        self.m = mult(kinds, self.b)
        self.g = filt(p, x / np.sqrt(self.m[:len(x)]), var)               # variance GARCH, veille
        # Options de la veille, sans la part due aux publications des H séances suivantes (déjà comptée dans m)
        ahead = np.convolve(self.m, np.ones(H) / H, "valid")[:len(x) + 1]
        v = np.concatenate([[np.nan], imp]) / ahead
        ok = np.isfinite(v[:upto])
        scale = np.exp(np.mean(np.log(self.g[:upto][ok]) - np.log(v[:upto][ok])))
        self.gap = np.where(np.isfinite(v), np.log(v * scale) - np.log(self.g), 0.0)
        self.h = self.g * np.exp(w * self.gap)
        z = x[:upto] / np.sqrt(self.h[:upto] * self.m[:upto])
        self.z = (z - z.mean())[60:]

    def simulate(self, origins, future, n, seed=7):
        """origins : première séance à prévoir ; future : multiplicateurs des H séances. Rendements cumulés (log)."""
        rng = np.random.default_rng(seed)
        o = np.asarray(origins)
        w0, a, g, b = self.p
        h = np.repeat(self.g[o][:, None], n, 1)
        gap = self.w * self.gap[o][:, None]
        tot, out = np.zeros_like(h), np.empty((len(o), n, H), np.float32)
        half = n // 2
        for j in range(H):
            zz = self.z[rng.integers(0, len(self.z), (len(o), half))]
            zz = np.concatenate([zz, self.z[rng.integers(0, len(self.z), (len(o), n - half))]], 1)
            e = np.sqrt(h * np.exp(gap * FADE ** j)) * zz     # choc hors effet calendrier
            tot = tot + self.mu + e * np.sqrt(future[:, j][:, None])
            out[:, :, j] = tot
            h = w0 + (a + g * (e < 0)) * e * e + b * h
        return out


def crps(q, y):
    d = y[:, None] - q
    return float(np.mean(np.maximum(GRID * d, (GRID - 1) * d)) * 2)


def backtest(r, imp, kinds, lo):
    N = len(r)
    stops = list(range(FIRST, N - H + 1, STEP))
    cum = np.array([r[i:i + H].sum() for i in range(N - H + 1)])
    var = {"complet": (WEIGHT, True), "sans_calendrier": (WEIGHT, False), "garch_seul": (0.0, True), "options_seules": (1.0, True)}
    res, cover, prob, y_all = {k: [] for k in var}, [], [], []
    base = []
    starts = {k: (1.0, 0.0, -1.5) for k in var}
    for s in stops:
        o = np.arange(s, min(s + STEP, N - H + 1))
        y = cum[o]
        y_all.append(y)
        past = cum[:s - H + 1]                                    # fenêtres déjà terminées
        base.append(np.tile(np.quantile(past, GRID), (len(o), 1)))
        for k, (w, ev) in var.items():
            m = Model(r, imp, kinds, s, lo, w, ev, starts[k])
            starts[k] = m.u
            fut = np.stack([m.m[i:i + H] for i in o])
            end = m.simulate(o, fut, 3000)[:, :, -1]
            res[k].append(np.quantile(end, GRID, axis=1).T)
            if k == "complet":
                q = np.quantile(end, [.025, .1, .25, .75, .9, .975], axis=1)
                cover.append(np.stack([(y >= q[2]) & (y <= q[3]), (y >= q[1]) & (y <= q[4]), (y >= q[0]) & (y <= q[5]), y < q[1], y > q[4]]))
                prob.append((end > 0).mean(1))
    y = np.concatenate(y_all)
    c = np.concatenate(cover, 1)
    b = crps(np.concatenate(base), y)
    out = {"n": int(len(y)), "from": stops[0], "base": b,
           "in50": float(c[0].mean()), "in80": float(c[1].mean()), "in95": float(c[2].mean()),
           "below": float(c[3].mean()), "above": float(c[4].mean()),
           "gain": {k: 1 - crps(np.concatenate(v), y) / b for k, v in res.items()}, "up": float((y > 0).mean())}
    # couverture par année, pour voir si ça tient dans les crises
    idx = np.arange(stops[0], stops[0] + len(y))
    return out, idx, c[1], np.concatenate(prob), y


# ---------- Le sens du marché : les signaux macro aident-ils ? ----------
def direction(days, r, vix, g, y2, y10, fed, cpi):
    N = len(r)
    c = np.concatenate([[0], np.cumsum(r)])
    lag = lambda x, n: np.concatenate([np.full(n, np.nan), x[n:] - x[:-n]])
    mom = lambda n: np.array([np.nan if i < n else c[i] - c[i - n] for i in range(N + 1)])
    prev = lambda x: np.concatenate([[np.nan], x])                 # connu la veille au soir
    # Inflation connue à cette date : le CPI du mois précédent, dès sa publication
    know = np.full(N + 1, np.nan)
    j, val = 0, np.nan
    for i in range(N + 1):
        d = days[i - 1] if i else ""
        while j < len(CPI) and CPI[j] <= d:
            Y, M = int(CPI[j][:4]), int(CPI[j][5:7]) - 1
            Y, M = (Y - 1, 12) if M == 0 else (Y, M)
            k = lambda n: f"{Y + (M - n - 1) // 12}-{(M - n - 1) % 12 + 1:02d}"
            if all(k(n) in cpi for n in (0, 3, 12, 15)):
                val = (cpi[k(0)] / cpi[k(12)] - cpi[k(3)] / cpi[k(15)]) * 100
            j += 1
        know[i] = val
    X = np.stack([mom(5), mom(21), mom(126), prev(lag(y2, 21)), prev(lag(y10, 21)), prev(y10 - y2), prev(y2 - fed),
                  prev(np.log(vix)), np.log(prev(vix)) - 0.5 * np.log(g * 252 * 1e4), know], 1)
    y = np.array([c[i + H] - c[i] for i in range(N - H + 1)])
    pred, mean, real = [], [], []
    ok = np.isfinite(X).all(1)
    for s in list(range(int(np.argmax(ok)) + 750, N - H + 1, 21)) + [N]:
        tr = np.arange(0, min(s, N) - H + 1)
        tr = tr[ok[tr]]
        A, t = X[tr], y[tr]
        m, sd = A.mean(0), A.std(0) + 1e-12
        Z = np.clip((A - m) / sd, -3, 3)
        beta = np.linalg.solve(Z.T @ Z + 0.5 * len(tr) * np.eye(Z.shape[1]), Z.T @ (t - t.mean()))
        o = np.arange(s, min(s + 21, N - H + 1)) if s < N else np.array([N])
        o = o[ok[o]]
        f = t.mean() + np.clip((X[o] - m) / sd, -3, 3) @ beta
        if s < N:
            pred.append(f), mean.append(np.full(len(o), t.mean())), real.append(y[o])
    p, m, t = map(np.concatenate, (pred, mean, real))
    r2 = 1 - np.sum((t - p) ** 2) / np.sum((t - m) ** 2)
    return {"r2": float(r2), "hit": float(((p > 0) == (t > 0)).mean()), "always": float((t > 0).mean()), "now": float(f[0]) if len(f) else None, "n": int(len(t))}


def sensitivity(days, r, y2, kinds):
    """Réaction de l'indice le jour J quand la publication fait bouger le taux à 2 ans (4 dernières années)."""
    dy = np.concatenate([[np.nan], np.diff(y2)])
    lo = (date.fromisoformat(days[-1]) - timedelta(days=4 * 365)).isoformat()
    rec = np.array([d >= lo for d in days])
    out = {}
    for k, (name, _) in enumerate(KINDS):
        i = (kinds[:len(r), k] > 0) & rec & np.isfinite(dy)
        x, y = dy[i], r[i]
        if len(x) < 20:
            continue
        A = np.stack([np.ones(len(x)), x], 1)
        co, *_ = np.linalg.lstsq(A, y, rcond=None)
        e = y - A @ co
        inv = np.linalg.inv(A.T @ A)
        se = math.sqrt(float((inv @ (A.T * e ** 2) @ A @ inv)[1, 1]) * len(x) / (len(x) - 2))
        step = float(np.sqrt(np.mean(x ** 2)))
        out[name] = {"n": int(len(x)), "step": round(step, 3), "move": round(float(co[1]) * step * 100, 2),
                     "err": round(se * step * 100, 2), "abs": round(float(np.mean(np.abs(y))) * 100, 2)}
    return out


def knobs(m, i):
    """Réglages estimés pour la séance i, montrés dans l'app (mu en % par séance, lt et vol en % par an)."""
    lev = lambda h: round(float(np.sqrt(h * np.var(m.z) * 252) * 100), 1)
    return {"par": {"a": round(m.p[1], 4), "g": round(m.p[2], 4), "b": round(m.p[3], 4), "mu": round(m.mu * 100, 4), "lt": lev(m.var), "sz": round(float(np.std(m.z)), 3), "nz": len(m.z)},
            "vol": {"now": lev(m.h[i]), "garch": lev(m.g[i]), "options": lev(m.g[i] * math.exp(m.gap[i]))},
            "boost": {k: round(float(b), 2) for (k, _), b in zip(KINDS, m.b)}}


def run(raw, old):
    px = raw["SPX"]
    days = sorted(px)
    c = np.array([px[d] for d in days])
    r = np.diff(np.log(c))
    days = days[1:]
    vix, near = fill(raw["VIX"], days), fill(raw["VIX9D"], days)
    # Variance des options à 14 jours calendaires (10 séances), entre le VIX 9 jours et le VIX 30 jours
    imp = (near ** 2 * 9 * 16 / 21 + vix ** 2 * 30 * 5 / 21) / 14 / 1e4 / 252
    last, nxt = days[-1], sessions(days[-1], H)
    kinds = np.array([[d in s for _, s in KINDS] for d in days + nxt], float)
    N, lo = len(r), next(i for i, d in enumerate(days) if d >= KNOWN)
    bt, idx, in80, prob, y = backtest(r, imp, kinds, lo)
    m = Model(r, imp, kinds, N, lo)
    fut = m.m[N:N + H][None, :]
    sim = m.simulate([N], fut, 60000)[0]
    pct = (np.exp(sim) - 1) * 100
    end, low = pct[:, -1], pct.min(1)
    flat = (np.exp(m.simulate([N], np.ones_like(fut), 60000)[0][:, -1]) - 1) * 100
    # Répartition de toutes les arrivées, par tranche de 0,5 % (les extrêmes vont dans la dernière tranche)
    lim = math.ceil(np.abs(pct[:SHOWN]).max() * 2) / 2
    bars = np.histogram(np.clip(end, -lim, lim - 1e-6), np.arange(-lim, lim + 0.25, 0.5))[0] / len(end)
    typical = float(np.median(np.sqrt(m.h[-1251:-1] * 252)) * 100)
    p5 = float(np.quantile(end, .05))
    now, was = knobs(m, N), knobs(Model(r, imp, kinds, N - 1, lo), N - 1)   # réglages du jour et de la séance d'avant
    years = {}
    for i, ok in zip(idx, in80):
        years.setdefault(days[i][:4], []).append(bool(ok))
    macro = "cpi" in raw
    dirn = {} if not macro else direction(days, r, vix, m.g, *(fill(raw[k], days) for k in ("y2", "y10", "fed")), raw["cpi"])
    # Prévisions déjà publiées, comparées à ce qui s'est passé
    log = [x for x in old.get("log", []) if x["d"] != last]
    pos = {d: i for i, d in enumerate(days)}
    for x in log:
        i = pos.get(x["d"])
        if x.get("real") is None and i is not None and i + H < len(days):
            x["real"] = round((math.exp(r[i + 1:i + 1 + H].sum()) - 1) * 100, 2)
    qe = np.quantile(end, [.1, .5, .9])
    log.append({"d": last, "to": nxt[-1], "lo": round(float(qe[0]), 2), "mid": round(float(qe[1]), 2), "hi": round(float(qe[2]), 2), "real": None})
    return {
        "v": VERSION, "ref": last, "t": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "days": [{"d": d, "ev": [k for k, s in KINDS if d in s], "q": [round(float(x), 2) for x in np.quantile(pct[:, j], QS)]} for j, d in enumerate(nxt)],
        # tirages indépendants : les premiers forment déjà un échantillon au hasard
        "paths": [[round(float(x), 2) for x in p] for p in pct[:SHOWN]], "hist": {"lo": -lim, "step": 0.5, "p": [round(float(x), 4) for x in bars]},
        "up": round(float((end > 0).mean()), 3), "es": round(float(end[end <= p5].mean()), 2),
        "touch": {k: round(float((low <= -float(k)).mean()), 3) for k in ("3", "5", "10")},
        "vol": {**now["vol"], "usual": round(typical * float(np.std(m.z)), 1)},
        "cal": {"boost": now["boost"],
                "wide": round(float(np.subtract(*np.quantile(end, [.9, .1])) / np.subtract(*np.quantile(flat, [.9, .1])) - 1), 3)},
        "macro": macro, "sens": sensitivity(days, r, fill(raw["y2"], days), kinds) if macro else old.get("sens", {}),
        "dir": {k: (round(v, 4) if isinstance(v, float) else v) for k, v in dirn.items()} or old.get("dir", {}),
        "test": {"n": bt["n"], "from": days[bt["from"]], **{k: round(bt[k], 3) for k in ("in50", "in80", "in95", "below", "above", "up")},
                 "gain": {k: round(v, 3) for k, v in bt["gain"].items()}, "years": {k: round(float(np.mean(v)), 2) for k, v in years.items() if len(v) > 100}},
        "log": log[-90:], "cpi": raw.get("cpi", old.get("cpi", {})), "cpi_t": raw.get("cpi_t", old.get("cpi_t", "")),
        # réglages du jour, montrés dans l'explication du calcul (mu en % par séance, lt en % par an)
        "par": now["par"], "was": {"d": days[-2], **was}, "n": N,
    }


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {}
    # Les cours sont revérifiés à chaque passage du robot, sauf s'ils viennent de l'être
    if old.get("sig") and old.get("v") == VERSION and old.get("seen", "") > (NOW - timedelta(minutes=20)).strftime("%Y-%m-%dT%H:%M:%SZ"):
        return
    raw = load(old)
    # Tout est réestimé dès qu'une donnée a changé : nouvelle clôture, VIX arrivé après l'indice, taux, CPI, valeur corrigée
    sig = hashlib.sha256(json.dumps(raw, sort_keys=True).encode()).hexdigest()[:16]
    same = old.get("v") == VERSION and old.get("ref") == max(raw["SPX"])
    if same and (old.get("sig") == sig or (old.get("macro") and "cpi" not in raw and old.get("sig"))):
        new = old
    else:
        new = run(raw, old)
        new["sig"] = sig
    new["seen"] = NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(new, f, ensure_ascii=False, separators=(",", ":"))
    print(json.dumps({k: v for k, v in new.items() if k not in ("log", "cpi", "paths")}, ensure_ascii=False))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # la prévision ne doit jamais bloquer le reste de l'app
        print("::warning::prévision : " + repr(e).replace("\n", " "))
        if "--strict" in sys.argv:
            raise
