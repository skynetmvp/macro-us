"""Récupère indicateurs, agenda et news, puis écrit data.json.
Lancé automatiquement par GitHub Actions. Aucune dépendance, aucune donnée perso.
Si une source tombe, on garde ses dernières données connues."""
import csv, html, io, json, os, re, time, urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
UTC = timezone.utc
NOW = datetime.now(UTC)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.json")
errors = []


def get(url, tries=2, body=None):
    head = {"User-Agent": "macro-us/1.0 (usage personnel)", "Accept": "*/*"}
    if body:
        head["Content-Type"] = "application/json"
    for n in range(tries):
        try:
            req = urllib.request.Request(url, data=body, headers=head)
            with urllib.request.urlopen(req, timeout=15) as r:
                return r.read()
        except Exception:
            if n == tries - 1:
                raise
            time.sleep(3)


# ---------- Indicateurs ----------
# id: (série FRED, série BLS, calcul, unité, décimales, fréquence)
INDICATORS = {
    "cpi":      ("CPIAUCNS", "CUUR0000SA0", "yoy", "%", 1, "m"),
    "corecpi":  ("CPILFENS", "CUUR0000SA0L1E", "yoy", "%", 1, "m"),
    "cpim":     ("CPIAUCSL", "CUSR0000SA0", "mom", "%", 1, "m"),
    "pce":      ("PCEPI", None, "yoy", "%", 1, "m"),
    "corepce":  ("PCEPILFE", None, "yoy", "%", 1, "m"),
    "unrate":   ("UNRATE", "LNS14000000", "raw", "%", 1, "m"),
    "payrolls": ("PAYEMS", "CES0000000001", "diff", "k", 0, "m"),
    "claims":   ("ICSA", None, "thousand", "k", 0, "d"),
    "gdp":      ("A191RL1Q225SBEA", None, "raw", "%", 1, "q"),
    "fedlow":   ("DFEDTARL", None, "raw", "%", 2, "d"),
    "fedhigh":  ("DFEDTARU", None, "raw", "%", 2, "d"),
    "us10y":    ("DGS10", None, "raw", "%", 2, "d"),
    "us2y":     ("DGS2", None, "raw", "%", 2, "d"),
    "eurusd":   ("DEXUSEU", None, "raw", "$", 3, "d"),
}


def fred(sid):
    start = (NOW - timedelta(days=365 * 6)).date().isoformat()
    key = os.environ.get("FRED_API_KEY")
    if key:  # accès officiel avec clé gratuite, si elle est configurée
        js = json.loads(get(f"https://api.stlouisfed.org/fred/series/observations?series_id={sid}&observation_start={start}&file_type=json&api_key={key}"))
        rows = [(o["date"], o["value"]) for o in js["observations"]]
    else:
        text = get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={sid}&cosd={start}", tries=1).decode("utf-8-sig")
        head, *rows = list(csv.reader(io.StringIO(text)))
        if len(head) != 2 or head[1] != sid:
            raise ValueError("réponse FRED inattendue")
    out = [(d, float(v) if v not in ("", ".") else None) for d, v in rows if d >= start]
    if not out:
        raise ValueError("série vide")
    return out


# Sources officielles directes, chacune renvoie {indicateur: [(date, valeur)]}
def bls():
    ids = {v[1]: k for k, v in INDICATORS.items() if v[1]}
    body = json.dumps({"seriesid": list(ids), "startyear": str(NOW.year - 6), "endyear": str(NOW.year)}).encode()
    js = json.loads(get("https://api.bls.gov/publicAPI/v1/timeseries/data/", body=body))
    res = {}
    for s in js["Results"]["series"]:
        rows = []
        for r in s["data"]:
            if r["period"][0] == "M" and r["period"] != "M13":
                v = r["value"].replace(",", "")
                rows.append((f"{r['year']}-{r['period'][1:]}-01", float(v) if re.fullmatch(r"-?[\d.]+", v) else None))
        if rows:
            res[ids[s["seriesID"]]] = sorted(rows)
    if not res:
        raise ValueError(str(js.get("message"))[:120])
    return res


def nyfed():
    rows = json.loads(get(f"https://markets.newyorkfed.org/api/rates/unsecured/effr/search.json?startDate={ago(1830)}&endDate={ago(0)}"))["refRates"]
    rows.sort(key=lambda r: r["effectiveDate"])
    return {"fedlow": [(r["effectiveDate"], r["targetRateFrom"]) for r in rows if r.get("targetRateTo")],
            "fedhigh": [(r["effectiveDate"], r["targetRateTo"]) for r in rows if r.get("targetRateTo")]}


def treasury(back):
    res = {"us2y": [], "us10y": []}
    for y in range(NOW.year - back, (NOW - timedelta(days=4)).year + 1):  # pas encore de taux les premiers jours de janvier
        url = ("https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/"
               f"{y}/all?type=daily_treasury_yield_curve&field_tdr_date_value={y}&page&_format=csv")
        for r in csv.DictReader(io.StringIO(get(url).decode("utf-8-sig"))):
            d = datetime.strptime(r["Date"], "%m/%d/%Y").date().isoformat()
            for k, col in (("us2y", "2 Yr"), ("us10y", "10 Yr")):
                if r.get(col):
                    res[k].append((d, float(r[col])))
    return {k: sorted(v) for k, v in res.items()}


def ecb():
    root = ET.fromstring(get("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist-90d.xml"))
    rows = [(day.get("time"), float(c.get("rate"))) for day in root.iter() if day.get("time")
            for c in day if c.get("currency") == "USD"]
    return {"eurusd": sorted(rows)}


def ago(n):
    return (NOW - timedelta(days=n)).date().isoformat()


def thin(rows):
    """Cinq ans d'historique : tous les jours sur un an, puis une valeur par semaine et chaque changement de niveau de plus de 0,2."""
    week = lambda d: date.fromisoformat(d).isocalendar()[:2]
    rows = [r for r in rows if r[1] is not None and r[0] >= ago(1830)]
    return [r for i, r in enumerate(rows) if r[0] >= ago(370) or i == 0 or week(r[0]) != week(rows[i + 1][0]) or abs(r[1] - rows[i - 1][1]) > 0.2]


def month_back(d, n):
    y, m = int(d[:4]), int(d[5:7]) - n
    while m < 1:
        y, m = y - 1, m + 12
    return f"{y}-{m:02d}-01"


def transform(rows, kind):
    vals = dict(rows)
    out = []
    for d, v in rows:
        if kind == "raw":
            r = v
        elif kind == "thousand":
            r = None if v is None else v / 1000
        else:
            ref = month_back(d, 12 if kind == "yoy" else 1)
            if ref < rows[0][0]:
                continue  # pas encore assez d'historique
            b = vals.get(ref)
            r = None if v is None or b is None else (v - b if kind == "diff" else (v / b - 1) * 100)
        out.append([d, None if r is None else round(r, 3)])
    while out and out[-1][1] is None:
        out.pop()
    return out


def indicators(old):
    raw = {}
    short = lambda k: k not in old or old[k]["pts"][0][0] > ago(1700)  # historique long à télécharger une seule fois
    for name, source in (("BLS", bls), ("Fed de New York", nyfed), ("Trésor", lambda: treasury(5 if short("us10y") else 1)), ("BCE", ecb)):
        try:
            raw.update({k: v for k, v in source().items() if v})
        except Exception as e:
            errors.append(f"{name}: {e}")
    if "eurusd" in raw and short("eurusd"):
        try:
            raw["eurusd"] = [r for r in fred("DEXUSEU") if r[0] < raw["eurusd"][0][0]] + raw["eurusd"]
        except Exception as e:
            errors.append(f"Historique euro: {e}")
    fails = 0
    for key, conf in INDICATORS.items():
        if key not in raw and fails < 2:  # si FRED ne répond pas, inutile d'insister
            try:
                raw[key] = fred(conf[0])
            except Exception as e:
                fails += 1
                errors.append(f"FRED {key}: {e}")
    res = {}
    for key, (_, _, kind, unit, dec, freq) in INDICATORS.items():
        pts = transform(raw[key], kind) if key in raw else []
        if freq == "d" and key != "claims" and pts:
            pts = thin(sorted(({d: [d, v] for d, v in old.get(key, {}).get("pts", [])} | {p[0]: p for p in pts}).values()))
        else:
            pts = [p for p in pts if p[1] is not None][-260:] if freq == "d" else pts[-60:]
        if pts:
            res[key] = {"unit": unit, "dec": dec, "freq": freq, "pts": pts}
        elif key in old:
            res[key] = old[key]
    return res


# ---------- Agenda ----------
# Dates officielles publiées par le BLS et la Fed (relevées le 25/12/2026).
# A compléter fin 2027 avec le calendrier 2028.
CPI = "2027-01-13 2027-02-11 2027-03-10 2027-04-13 2027-05-12 2027-06-10 2027-07-14 2027-08-11 2027-09-14 2027-10-14 2027-11-10 2027-12-10".split()
JOBS = "2027-01-08 2027-02-05 2027-03-05 2027-04-02 2027-05-07 2027-06-04 2027-07-02 2027-08-06 2027-09-03 2027-10-08 2027-11-05 2027-12-03".split()
FOMC = "2027-01-27 2027-03-17* 2027-04-28 2027-06-09* 2027-07-28 2027-09-15* 2027-10-27 2027-11-17*".split()
BEA = "2027-01-28 2027-02-25 2027-03-31 2027-04-29 2027-05-27 2027-06-25 2027-07-29 2027-08-25 2027-09-30 2027-10-28 2027-11-24 2027-12-22".split()


def et(day, hm):
    h, m = hm
    return datetime.fromisoformat(day).replace(hour=h, minute=m, tzinfo=NY).astimezone(UTC)


def ev(t, kind, title, level, sub="", link=""):
    return {"t": t.strftime("%Y-%m-%dT%H:%M:%SZ"), "kind": kind, "title": title, "level": level, "sub": sub, "link": link, "figs": []}


def official():
    out = [ev(et(d, (8, 30)), "cpi", "Inflation CPI", 3) for d in CPI]
    out += [ev(et(d, (8, 30)), "jobs", "Rapport sur l'emploi", 3) for d in JOBS]
    for d in FOMC:
        sub = "Conférence de presse à la suite" + (", avec nouvelles projections" if d.endswith("*") else "")
        out.append(ev(et(d.rstrip("*"), (14, 0)), "fomc", "Décision de taux de la Fed", 3, sub))
    return out


def bea():
    try:
        js = json.loads(get("https://apps.bea.gov/API/signup/release_dates.json").decode("utf-8-sig"))
        pce = [datetime.fromisoformat(x) for x in js["Personal Income and Outlays"]["release_dates"]]
        gdp = [datetime.fromisoformat(x) for x in js["Gross Domestic Product"]["release_dates"]]
    except Exception as e:
        errors.append(f"bea: {e}")
        pce = gdp = [et(d, (8, 30)) for d in BEA]
    return ([ev(t.astimezone(UTC), "pce", "Inflation PCE", 3) for t in pce]
            + [ev(t.astimezone(UTC), "gdp", "Croissance (PIB)", 2) for t in gdp])


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def fed_calendar():
    js = json.loads(get("https://www.federalreserve.gov/json/calendar.json").decode("utf-8-sig"))
    out = []
    for e in js["events"]:
        typ, title = e.get("type", ""), clean(e.get("title"))
        minutes = typ == "FOMC" and "minutes" in title.lower()
        if typ not in ("Speeches", "Testimony", "Beige") and not minutes:
            continue
        m = re.match(r"(\d+)(?::(\d+))?\s*([ap])\.?m", (e.get("time") or "").lower())
        if not m:
            continue
        hm = (int(m[1]) % 12 + (12 if m[3] == "p" else 0), int(m[2] or 0))
        link = e.get("live") or e.get("link") or ""
        if link.startswith("/"):
            link = "https://www.federalreserve.gov" + link
        for day in re.findall(r"\d+", str(e.get("days", ""))):
            try:
                t = et(f"{e['month']}-{int(day):02d}", hm)
            except (ValueError, KeyError):
                continue
            if minutes:
                out.append(ev(t, "minutes", "Compte rendu de la Fed (minutes)", 2, link=link))
            elif typ == "Beige":
                out.append(ev(t, "beige", "Livre beige de la Fed", 1, link=link))
            else:
                who = title.split(" - ", 1)[-1]
                chair = re.search(r"\bChair(man|woman)?\b", who) and "Vice" not in who
                verb = "Audition" if typ == "Testimony" else "Discours"
                out.append(ev(t, "speech", f"{verb} : {who}", 3 if chair else 1, clean(e.get("description")), link))
    return out


FF_FR = [("Core CPI m/m", "CPI hors énergie et alim., sur 1 mois"), ("Core CPI y/y", "CPI hors énergie et alim., sur 1 an"),
         ("CPI m/m", "CPI sur 1 mois"), ("CPI y/y", "CPI sur 1 an"), ("Core PCE Price Index m/m", "PCE hors énergie et alim., sur 1 mois"),
         ("Non-Farm Employment Change", "Emplois créés"), ("Unemployment Rate", "Taux de chômage"),
         ("Average Hourly Earnings m/m", "Salaire horaire sur 1 mois"), ("Federal Funds Rate", "Taux directeur"),
         ("Unemployment Claims", "Demandes d'allocations chômage"), ("CB Consumer Confidence", "Confiance des ménages (Conference Board)"),
         ("ISM Manufacturing PMI", "ISM industrie"), ("ISM Services PMI", "ISM services"), ("JOLTS Job Openings", "Offres d'emploi (JOLTS)"),
         ("Retail Sales m/m", "Ventes au détail"), ("Core Retail Sales m/m", "Ventes au détail hors auto"),
         ("PPI m/m", "Prix à la production (PPI)"), ("Core PPI m/m", "Prix à la production sous-jacents"),
         ("Advance GDP q/q", "PIB, 1re estimation"), ("Prelim GDP q/q", "PIB, 2e estimation"), ("Final GDP q/q", "PIB, 3e estimation"),
         ("ADP Non-Farm Employment Change", "Emploi privé (ADP)"), ("Prelim UoM Consumer Sentiment", "Confiance des ménages (Michigan)")]
FF_KIND = [(r"CPI", "cpi"), (r"Non-Farm Employment Change$|Unemployment Rate|Hourly Earnings", "jobs"), (r"PCE", "pce"),
           (r"GDP", "gdp"), (r"Federal Funds Rate|FOMC (Statement|Press|Economic)", "fomc"), (r"FOMC Meeting Minutes", "minutes")]


def forecasts(events):
    """Ajoute le consensus de la semaine aux événements officiels, et les autres stats importantes."""
    fr = dict(FF_FR)
    for e in json.loads(get("https://nfs.faireconomy.media/ff_calendar_thisweek.json").decode("utf-8-sig")):
        if e.get("country") != "USD" or e.get("impact") not in ("High", "Medium"):
            continue
        t = datetime.fromisoformat(e["date"]).astimezone(UTC)
        iso, title = t.strftime("%Y-%m-%dT%H:%M:%SZ"), clean(e["title"])
        fig = {"n": fr.get(title, title), "f": e.get("forecast") or "", "p": e.get("previous") or ""}
        kind = next((k for rx, k in FF_KIND if re.search(rx, title) and not title.startswith("ADP")), None)
        host = next((x for x in events if x["kind"] == kind and x["t"][:10] == iso[:10]), None) if kind else None
        if host:
            if fig["f"] or fig["p"]:
                host["figs"].append(fig)
        elif "Speaks" in title or "Testifies" in title:
            if not any(x["kind"] == "speech" and x["t"] == iso for x in events):
                events.append(ev(t, "speech", "Discours : " + re.sub(r" (Speaks|Testifies)$", "", title), 3 if "Chair" in title else 1))
        else:
            x = ev(t, "stat", fig["n"], 2)
            if fig["f"] or fig["p"]:
                x["figs"].append(dict(fig, n=""))
            events.append(x)


def calendar(old):
    lo, hi = NOW - timedelta(days=2), NOW + timedelta(days=370)
    events = official() + bea()
    try:
        events += fed_calendar()
    except Exception as e:
        errors.append(f"agenda fed: {e}")
        events += [x for x in old if x["kind"] in ("speech", "minutes", "beige")]
    try:
        forecasts(events)
    except Exception as e:
        errors.append(f"consensus: {e}")
        for x in old:
            if x["kind"] == "stat":
                events.append(x)
            elif x["figs"]:
                for y in events:
                    if (y["kind"], y["t"]) == (x["kind"], x["t"]):
                        y["figs"] = x["figs"]
    seen, out = set(), []
    for x in sorted(events, key=lambda x: (x["t"], -x["level"])):
        k = (x["t"], x["title"])
        if k not in seen and lo.strftime("%Y-%m-%dT%H") <= x["t"] <= hi.strftime("%Y-%m-%dT%H"):
            seen.add(k)
            out.append(x)
    return out


# ---------- News ----------
FEEDS = [("Fed", "fed", "https://www.federalreserve.gov/feeds/press_all.xml", 45),
         ("Fed, discours", "fed", "https://www.federalreserve.gov/feeds/speeches.xml", 45),
         ("MarketWatch", "marches", "https://feeds.content.dowjones.io/public/rss/mw_topstories", 7),
         ("Investing.com", "francais", "https://fr.investing.com/rss/news_14.rss", 7)]


def news(old):
    out = []
    for name, tag, url, days in FEEDS:
        try:
            got = []
            for it in ET.fromstring(get(url).strip()).iter("item"):
                raw = (it.findtext("pubDate") or "").strip()
                try:
                    t = parsedate_to_datetime(raw)
                except (ValueError, TypeError):
                    try:
                        t = datetime.fromisoformat(raw)
                    except ValueError:
                        continue
                t = t.replace(tzinfo=UTC) if t.tzinfo is None else t.astimezone(UTC)
                link, title = (it.findtext("link") or "").strip(), clean(it.findtext("title"))
                if title and link.startswith("http") and t > NOW - timedelta(days=days):
                    got.append({"t": t.strftime("%Y-%m-%dT%H:%M:%SZ"), "src": name, "tag": tag, "title": title, "link": link})
            out += got[:25]
        except Exception as e:
            errors.append(f"{name}: {e}")
            out += [n for n in old if n["src"] == name]
    uniq = {n["link"]: n for n in out}
    return sorted(uniq.values(), key=lambda n: n["t"], reverse=True)[:80]


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {}
    # Indicateurs : une fois par heure suffit, et les quotas du BLS sont limités
    ind, ind_t = old.get("ind", {}), old.get("ind_t", "")
    if not ind or "hist" not in old or ind_t < (NOW - timedelta(minutes=55)).strftime("%Y-%m-%dT%H:%M:%SZ"):
        ind, ind_t = indicators(ind), NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    data = {"ind": ind, "ind_t": ind_t, "events": calendar(old.get("events", [])), "news": news(old.get("news", []))}
    data["errors"], data["hist"] = errors, 1
    data["generated"] = NOW.strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(data['ind'])}/{len(INDICATORS)} indicateurs, {len(data['events'])} événements, {len(data['news'])} news")
    for e in errors:
        print("::warning::" + e.replace("\n", " "))


if __name__ == "__main__":
    main()
