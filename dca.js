"use strict";
// Onglet Portefeuille. Les saisies restent dans ce navigateur (localStorage), rien n'est envoyé.
(() => {
const PS = 0.186, PFU = 0.314, CAP = 150000; // prélèvements sociaux, impôt avant 5 ans, plafond du PEA
const EMPTY = { plan: null, tx: [], px: {}, peg: { funds: [], tot: null }, other: [] };
const today = () => new Date().toLocaleDateString("fr-CA");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const r2 = v => Math.round(v * 100) / 100, sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
let S = structuredClone(EMPTY), sim = { y: 20, r: 6, i: 2 }, view = store.get("view") || "all";
const norm = d => ({ ...structuredClone(EMPTY), ...d, peg: { ...EMPTY.peg, ...(d.peg || {}) } });
function upgrade(d) { // ancien format : achats seuls
  if (!d.buys) return norm(d);
  const p = d.plan || {}, a = p.name || "ETF", tx = [];
  if (p.sh0) tx.push({ id: uid(), d: p.from, t: "buy", a, q: p.sh0, px: p.pru0, n: r2(p.sh0 * p.pru0), fee: 0 });
  for (const b of d.buys) tx.push({ id: b.id, d: b.d, t: "buy", a, q: b.sh, px: b.px, n: r2(b.sh * b.px + b.fee), fee: b.fee });
  tx.push(...tx.map(x => ({ id: uid(), d: x.d, t: "dep", n: x.n })));
  return norm({ plan: d.plan, tx, px: d.price ? { [a]: [d.price] } : {}, other: d.other || [] });
}
try { S = upgrade(JSON.parse(store.get("dca") || "{}")); sim = { ...sim, ...JSON.parse(store.get("sim") || "{}") }; } catch {}
const save = () => { S.tx.sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0); try { localStorage.setItem("dca", JSON.stringify(S)); } catch { alert("Enregistrement impossible : le stockage du navigateur est bloqué ou plein."); } drawPf(); };
const eur = (v, d = 0) => nf(v, d) + " €", sg = (v, d = 0) => nf(v, d, true) + " €", pct = (v, s = true) => nf(v * 100, 1, s) + " %";
const num = s => { const t = String(s).replace(/[\s€%]/g, "").replace(",", "."); return t === "" ? NaN : Number(t); };
const dfr = (d, o = { day: "numeric", month: "long", year: "numeric" }) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", o);
const short = d => dfr(d, { day: "numeric", month: "short", year: "2-digit" }), iso = d => d.toLocaleDateString("fr-CA");
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5), qty = q => nf(q, q % 1 ? 4 : 0), parts = q => qty(q) + (q >= 2 ? " parts" : " part");

document.head.append(Object.assign(document.createElement("style"), { textContent: `
#pf h2{margin-top:30px}#pf p{margin:8px 0}
.act{display:block;width:100%;min-height:50px;border-radius:4px;background:var(--band);color:var(--onband);text-align:center;font-weight:600;margin:12px 0}
.act.alt{background:none;color:var(--green);border:1px solid var(--rule)}
.next .act{background:var(--onband);color:var(--band);margin:12px 0 2px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:0 10px}
.kv{display:flex;justify-content:space-between;gap:14px;align-items:baseline;padding:11px 0;border-top:1px solid var(--rule);width:100%}
.kv>span:last-child{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:500}.kv small{display:block;color:var(--soft);font-size:13px;font-weight:400}
.kv.tot{border-top:2px solid var(--ink)}.kv.tot>span{font-weight:700}.kv.tot small{font-weight:400}
.meter{height:8px;background:var(--rule);border-radius:4px;overflow:hidden;margin:4px 0 6px}.meter i{display:block;height:100%;background:var(--green)}
.key b{color:var(--ink);font-weight:600;font-variant-numeric:tabular-nums}.key span{white-space:nowrap}svg text.at{fill:var(--ink);font-weight:600}.key{display:flex;flex-wrap:wrap;gap:2px 18px;font-size:14px;color:var(--soft);margin:8px 0}.key i{display:inline-block;width:18px;height:0;border-top:3px solid var(--green);margin-right:6px;vertical-align:middle}.key i.b{border-top:2px dashed var(--soft)}
label.f{display:block;margin:14px 0;font-size:15px;font-weight:500}label.f small{display:block;color:var(--soft);font-weight:400;font-size:13px}
label.f input:not([type=checkbox]){display:block;width:100%;min-height:46px;margin-top:5px;padding:0 12px;font:16px -apple-system,system-ui,sans-serif;color:var(--ink);background:var(--paper);border:1px solid var(--rule);border-radius:4px;-webkit-appearance:none;appearance:none}
label.f input[type=checkbox]{width:22px;height:22px;vertical-align:middle;margin-right:8px;accent-color:var(--green)}
label.s{display:block;margin:14px 0;font-size:15px}label.s b{float:right;font-variant-numeric:tabular-nums}label.s input{width:100%;height:36px;accent-color:var(--green)}
.err{color:var(--seal);font-weight:600}` }));

/* ---------- Calculs ---------- */
const add = (d, n) => { const x = new Date(d + "T12:00:00"), q = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(q, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return iso(x); };
const assets = () => [...new Set(S.tx.filter(t => t.a).map(t => t.a))];
const quotes = a => [...S.tx.filter(t => t.a === a && t.px).map(t => ({ d: t.d, v: t.px })), ...(S.px[a] || [])].sort((x, y) => x.d < y.d ? -1 : x.d > y.d ? 1 : 0);
const priceAt = (a, d) => quotes(a).filter(p => p.d <= d).at(-1);
function book(a, to = "9999") { // prix de revient moyen pondéré, frais compris
  const o = { a, q: 0, cost: 0, real: 0, div: 0, tax: 0, fee: 0, in: 0, out: 0, sells: [] };
  for (const t of S.tx) if (t.a === a && t.d <= to) {
    o.fee += t.fee || 0;
    if (t.t === "buy") { o.q += t.q; o.cost += t.n; o.in += t.n; }
    else if (t.t === "sell") { const pru = o.q ? o.cost / o.q : 0, gain = t.n - pru * t.q; o.sells.push({ t, pru, gain }); o.real += gain; o.out += t.n; o.q -= t.q; o.cost -= pru * t.q; if (o.q < 1e-9) o.q = o.cost = 0; }
    else if (t.t === "div") o.div += t.n; else if (t.t === "tax") o.tax += t.n;
  }
  o.pru = o.q ? o.cost / o.q : 0; o.px = priceAt(a, to); o.val = o.px ? o.q * o.px.v : o.cost; o.lat = o.val - o.cost; o.res = o.lat + o.real + o.div - o.tax; return o;
}
const deps = (to = "9999") => sum(S.tx.filter(t => t.t === "dep" && t.d <= to), t => t.n);
const cash = (to = "9999") => r2(sum(S.tx.filter(t => t.d <= to), t => ({ dep: 1, sell: 1, div: 1, buy: -1, tax: -1 })[t.t] * t.n));
function pea(to) { const b = assets().map(a => book(a, to)), c = cash(to), dep = deps(to), val = sum(b, x => x.val) + c; return { b, c, dep, val, res: val - dep }; }
function trips(b) { // vente suivie d'un rachat du même titre sous 45 jours
  return b.sells.map(s => {
    let left = s.t.q, cost = 0, fee = s.t.fee, last = "", i = S.tx.indexOf(s.t);
    for (const t of S.tx.slice(i + 1)) if (t.a === b.a && t.t === "buy" && days(s.t.d, t.d) <= 45 && left > 0) { const m = Math.min(left, t.q); cost += t.n * m / t.q; fee += t.fee * m / t.q; left -= m; last = t.d; }
    const m = s.t.q - left; if (m < s.t.q / 2) return null;
    const got = s.t.n * m / s.t.q, net = got - cost, gain = s.gain * m / s.t.q; return { s, m, cost, got, net, gain, fee, last };
  }).filter(Boolean);
}
function irr(flows, end, val) { let lo = -.95, hi = 5; for (let i = 0; i < 80; i++) { const r = (lo + hi) / 2; sum(flows, f => f.n * (1 + r) ** (days(f.d, end) / 365)) < val ? lo = r : hi = r; } return lo; }
function peg() {
  const f = S.peg.funds, v = sum(f, x => x.q * x.v), cost = sum(f, x => x.cost), t = S.peg.tot, d = f.map(x => x.d).sort().at(-1) || "", over = t && t.d > d;
  return { f, v, cost, d, over, val: over ? t.v : v, gain: over ? t.g : v - cost, at: over ? t.d : d };
}
const net = p => p.val - Math.max(0, p.gain) * PS, main1 = () => S.plan?.name || assets()[0];
function planned(d) { const p = S.plan; let a = p.amt; if (p.up && p.upd) for (let x = p.upd; x <= d; x = add(x, 12)) a *= 1 + p.up / 100; return a; }
function dueDate(y, m) { const x = new Date(y, m, Math.min(S.plan.day, new Date(y, m + 1, 0).getDate()), 12); while (x.getDay() % 6 === 0) x.setDate(x.getDate() + 1); return iso(x); }
function nextBuy() {
  const n = new Date(), ym = today().slice(0, 7), d = dueDate(n.getFullYear(), n.getMonth()), then = { d: dueDate(n.getFullYear(), n.getMonth() + 1) };
  if (S.tx.some(t => t.t === "buy" && t.a === main1() && t.d.slice(0, 7) === ym) || (d < today() && S.plan.from > d)) return then;
  return { d, late: d < today() };
}
function project(y, r) { // versements en début de mois, arrêtés au plafond du PEA
  const m = (1 + r / 100) ** (1 / 12), P = pea(); let v = P.val, put = P.dep, full = null; const pts = [[0, v, put]];
  for (let i = 1; i <= y * 12; i++) {
    const want = planned(add(today(), i)), a = Math.max(0, Math.min(want, CAP - put)); if (a < want && full === null) full = i;
    put += a; v = (v + a) * m; if (i % 12 === 0) pts.push([i / 12, v, put]);
  }
  return { v, inv: put, net: v - Math.max(0, v - put) * PS, full, pts };
}

/* ---------- Petits composants ---------- */
const kv = (a, b, sub, tot) => { const r = el("div", "kv" + (tot ? " tot" : "")), l = el("span", "", a); if (sub) l.append(el("small", "", sub)); r.append(l, el("span", "", b)); return r; };
const btn = (t, f, alt) => { const b = el("button", "act" + (alt ? " alt" : ""), t); b.type = "button"; b.onclick = f; return b; };
const tap = (row, f) => { const q = el("button"); q.type = "button"; q.style.width = "100%"; q.append(row); q.onclick = f; return q; };
const h2 = t => el("h2", "", t), meta = t => el("p", "meta", t);
const meter = v => { const m = el("div", "meter"), i = el("i"); i.style.width = Math.max(0, Math.min(100, v * 100)) + "%"; m.append(i); return m; };
const hero = (big, side) => { const h = el("div", "hero"), t = el("div", "top"), n = el("div", "num", big); n.style.fontSize = "44px"; t.append(n, el("small", "", side)); h.append(t); return h; };
function lines(pts, xl, name) { // pts : [x, valeur, versé]
  const W = Math.min(innerWidth, 640) - 36, H = 180, R = 56, T = 10, B = 24, all = pts.flatMap(p => [p[1], p[2]]), top = Math.max(...all) || 1;
  const m = 10 ** Math.floor(Math.log10(top / 3)), st = [1, 2, 2.5, 5, 10].map(a => a * m).find(a => a >= top / 3), hi = Math.ceil(top / st) * st;
  const x0 = pts[0][0], x1 = pts.at(-1)[0], x = v => 2 + (v - x0) / (x1 - x0 || 1) * (W - R - 2), y = v => T + (1 - v / hi) * (H - T - B);
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": name });
  const tx = (X, Y, t, a) => { const e = sv("text", { x: X, y: Y, "text-anchor": a || "start" }); e.textContent = t; s.append(e); };
  for (let a = 0; a <= hi * 1.001; a += st) { s.append(sv("line", { x1: 2, x2: W - R, y1: y(a), y2: y(a), stroke: "var(--rule)" })); tx(W - R + 7, y(a) + 4, a >= 1e6 ? nf(a / 1e6, 1) + " M€" : a >= 1e4 ? nf(a / 1e3, st % 1e3 ? 1 : 0) + " k€" : nf(a, 0) + " €"); }
  const p = i => pts.map((q, n) => (n ? "L" : "M") + x(q[0]).toFixed(1) + " " + y(q[i]).toFixed(1)).join("");
  s.append(sv("path", { d: p(2), fill: "none", stroke: "var(--soft)", "stroke-width": 2, "stroke-dasharray": "5 4" }), sv("path", { d: p(1), fill: "none", stroke: "var(--green)", "stroke-width": 2.5, "stroke-linejoin": "round" }));
  tx(2, H - 4, xl(x0)); tx(W - R, H - 4, xl(x1), "end");
  const k = el("div", "key"), out = []; for (const [c, t] of [["", "Valeur"], ["b", "Versé"]]) { const q = el("span"), b = el("b"); q.append(el("i", c), t + " ", b); out.push(b); k.append(q); }
  const when = sv("text", { y: H - 4, "text-anchor": "middle", class: "at" });
  const cur = sv("line", { y1: T, y2: H - B, stroke: "var(--soft)", opacity: 0 }), dots = [1, 2].map(i => sv("circle", { r: 4.5, fill: i > 1 ? "var(--soft)" : "var(--green)", stroke: "var(--paper)", "stroke-width": 2, opacity: 0 })), L = [1, 2].map(i => pts.map(q => [x(q[0]), y(q[i])])), all2 = [cur, ...dots]; s.append(...all2, when);
  const go = glisse(X => { cur.setAttribute("x1", X); cur.setAttribute("x2", X); dots.forEach((d, i) => { d.setAttribute("cx", X); d.setAttribute("cy", sur(L[i], X)); }); }); let seen = false;
  const mv = e => { const r = s.getBoundingClientRect(), X = (e.clientX - r.left) * W / r.width, q = pts.reduce((a, b) => Math.abs(x(b[0]) - X) < Math.abs(x(a[0]) - X) ? b : a); all2.forEach(e => e.setAttribute("opacity", 1)); go(x(q[0]), !seen); seen = true; out.forEach((b, i) => b.textContent = nf(q[i + 1], 0) + " €"); when.textContent = xl(q[0]); when.setAttribute("x", Math.max(105, Math.min(W - R - 105, x(q[0])))); };
  const end = () => { seen = false; all2.forEach(e => e.setAttribute("opacity", 0)); out.forEach(b => b.textContent = ""); when.textContent = ""; };
  const plus = v => nf(v, 0, true) + " €", two = ecart({ el: () => s, W: () => W, band: [T, H - B], colors: ["var(--green)", "var(--soft)"],
    at: X => { const q = pts.reduce((a, b) => Math.abs(x(b[0]) - X) < Math.abs(x(a[0]) - X) ? b : a); return { x: x(q[0]), d: xl(q[0]), y: [y(q[1]), y(q[2])], v: q[1], p: q[2] }; },
    say: (a, b) => { const put = b.p - a.p, g = b.v - a.v - put, on = a.v + put; return [["Gains", (on > 0 ? nf(g / on * 100, 1, true) + " % (" + plus(g) + ")" : plus(g)), "transparent"], ["Valeur", plus(b.v - a.v), "var(--green)"], ["Versé", plus(put), "var(--soft)"]]; } }); // gains rapportés à l'argent investi : un versement n'est pas une performance
  doigt(s, 2500, two); s.addEventListener("pointerdown", mv); s.addEventListener("pointermove", mv); s.addEventListener("pointerleave", end);
  const w = el("div"); w.append(k, s); return w;
}
function form(title, fields, ok, del) {
  const b = $("#sheet"), bar = el("div", "bar"), x = el("button", "", "Fermer"), f = el("form"), err = el("p", "err"), inp = {};
  err.setAttribute("role", "alert"); x.onclick = () => $("#dlg").close(); bar.append(el("h2", "", title), x);
  for (const [k, lab, type, val, help, opt] of fields) {
    const l = el("label", "f"), i = el("input"); inp[k] = i; i.name = k; i.dataset.opt = opt ? 1 : "";
    if (type === "check") { i.type = "checkbox"; i.checked = !!val; l.append(i, lab); }
    else { i.type = type === "date" ? "date" : "text"; if (type === "num") i.inputMode = "decimal"; i.autocomplete = "off"; i.value = val == null ? "" : type === "num" ? String(val).replace(".", ",") : val; l.append(lab, i); }
    if (help) l.append(el("small", "", help)); f.append(l);
  }
  const go = el("button", "act", "Enregistrer"); go.type = "submit"; f.noValidate = true; f.append(err, go);
  if (del) f.append(btn("Supprimer", () => { if (confirm("Supprimer cette ligne ?")) { del(); $("#dlg").close(); save(); } }, true));
  f.onsubmit = e => {
    e.preventDefault(); const o = {};
    for (const [k, lab, type] of fields) {
      const i = inp[k]; let v = type === "check" ? i.checked : i.value.trim();
      if (type !== "check" && v === "") { if (!i.dataset.opt) { err.textContent = `Remplis « ${lab} ».`; i.focus(); return; } v = null; }
      else if (type === "num") { v = num(v); if (!(v >= 0) || v > 1e9) { err.textContent = `« ${lab} » doit être un nombre positif.`; i.focus(); return; } }
      o[k] = v;
    }
    const m = ok(o); if (m) { err.textContent = m; return; } $("#dlg").close(); save();
  };
  b.replaceChildren(bar, f); $("#dlg").showModal(); b.parentNode.scrollTop = 0;
}

/* ---------- Formulaires ---------- */
const editPlan = () => { const p = S.plan || {}; form("Mon plan DCA", [
  ["name", "Nom de l'ETF", "text", p.name || assets()[0] || "ETF S&P 500", "Le même nom que dans tes opérations."],
  ["amt", "Montant par mois (€)", "num", p.amt], ["day", "Jour d'achat dans le mois", "num", p.day || 5, "Un week-end, l'achat est décalé au lundi."],
  ["up", "Hausse annuelle du montant (%)", "num", p.up ?? 0], ["upd", "Date de la prochaine hausse", "date", p.upd || add(today(), 12)],
  ["open", "Date d'ouverture du PEA", "date", p.open, "Pour le cap des 5 ans.", true], ["hedge", "ETF couvert contre le risque de change", "check", p.hedge, "Le nom contient alors « Hedged » ou « H »."],
], o => { if (!(o.amt > 0)) return "Le montant par mois doit être supérieur à 0."; if (o.day < 1 || o.day > 31 || o.day % 1) return "Le jour doit être entre 1 et 31."; if (o.up > 50) return "La hausse annuelle semble trop élevée.";
  if (p.name && p.name !== o.name) { S.tx.forEach(t => { if (t.a === p.name) t.a = o.name; }); if (S.px[p.name]) { S.px[o.name] = S.px[p.name]; delete S.px[p.name]; } }
  S.plan = { ...o, from: p.from || today() }; navigator.storage?.persist?.().catch(() => {}); }); };
const NAMES = { buy: "Achat", sell: "Vente", dep: "Versement", div: "Dividende", tax: "Taxe" };
function editTx(type, t) {
  const trade = type === "buy" || type === "sell", a = t?.a || main1() || "ETF S&P 500", px = priceAt(a, "9999")?.v, f = [["d", "Date", "date", t?.d || today()]];
  if (type !== "dep") f.push(["a", "Titre", "text", a]);
  if (trade) f.push(["q", "Nombre de parts", "num", t ? t.q : type === "buy" && S.plan && px ? Math.floor(planned(today()) / px) : null], ["px", "Prix par part (€)", "num", t?.px ?? px], ["fee", "Frais (€)", "num", t?.fee ?? 0]);
  else f.push(["n", "Montant (€)", "num", t?.n]);
  form((t ? "Modifier : " : "Noter : ") + NAMES[type].toLowerCase(), f, o => {
    if (o.d > today()) return "La date est dans le futur."; if (trade ? !(o.q > 0 && o.px > 0) : !(o.n > 0)) return "Les montants doivent être supérieurs à 0.";
    if (type === "sell" && o.q > book(o.a, o.d).q + (t && t.a === o.a && t.d <= o.d ? t.q : 0) + 1e-9) return "Tu vends plus de parts que tu n'en avais à cette date.";
    const n = trade ? t && t.q === o.q && t.px === o.px && t.fee === o.fee ? t.n : r2(o.q * o.px + (type === "buy" ? o.fee : -o.fee)) : o.n;
    if (t) Object.assign(t, o, { n }); else S.tx.push({ id: uid(), t: type, ...o, n });
  }, t && (() => { S.tx = S.tx.filter(x => x.id !== t.id); }));
}
const editPrice = a => form("Cours actuel", [["v", a + " (€)", "num", priceAt(a, "9999")?.v, "À recopier depuis ton courtier."], ["d", "Date du cours", "date", today()]], o => { if (!(o.v > 0)) return "Le cours doit être supérieur à 0."; if (o.d > today()) return "La date est dans le futur."; S.px[a] = [...(S.px[a] || []).filter(p => p.d !== o.d), o]; });
const editFund = x => form(x ? "Modifier le fonds" : "Ajouter un fonds", [["n", "Nom", "text", x?.n], ["q", "Nombre de parts", "num", x?.q], ["v", "Valeur de part (€)", "num", x?.v], ["d", "Date de cette valeur", "date", x ? x.d : today()], ["cost", "Montant investi (€)", "num", x?.cost, "Montant brut moins la plus-value affichée."], ["av", "Date de déblocage", "date", x?.av], ["sg", "Investi en actions de l'entreprise", "check", x?.sg], ["eq", "Fonds en actions", "check", x?.eq]],
  o => { if (!(o.q > 0 && o.v > 0)) return "Parts et valeur doivent être supérieures à 0."; if (x) Object.assign(x, o); else S.peg.funds.push({ id: uid(), ...o }); }, x && (() => { S.peg.funds = S.peg.funds.filter(y => y.id !== x.id); }));
const editTot = () => form("Total affiché par Esalia", [["v", "Total brut (€)", "num", peg().val && r2(peg().val)], ["g", "Plus-value (€)", "num", r2(Math.max(0, peg().gain)), "Sert tant que tu n'as pas mis à jour chaque fonds."]], o => { S.peg.tot = { ...o, d: today() }; });
const editOther = x => form(x ? "Modifier" : "Ajouter un placement", [["n", "Nom", "text", x?.n, "Par exemple LEP ou or."], ["v", "Valeur actuelle (€)", "num", x?.v], ["cost", "Montant investi (€)", "num", x?.cost, "Facultatif, pour calculer le gain.", true]],
  o => { if (x) Object.assign(x, o, { d: today() }); else S.other.push({ id: uid(), ...o, d: today() }); }, x && (() => { S.other = S.other.filter(y => y.id !== x.id); }));
async function backup() {
  const f = new File([JSON.stringify({ app: "macro-us", v: 2, ...S })], "sauvegarde-portefeuille.json", { type: "application/json" });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === "AbortError") return; }
  const a = el("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function valid(d) {
  const pos = v => typeof v === "number" && isFinite(v) && v >= 0, day = v => /^\d{4}-\d\d-\d\d$/.test(v), str = v => typeof v === "string";
  return S && Array.isArray(d.tx) && Array.isArray(d.other) && Array.isArray(d.peg.funds) && d.tx.every(t => NAMES[t.t] && day(t.d) && pos(t.n) && (t.t === "dep" || str(t.a)) && (!["buy", "sell"].includes(t.t) || (pos(t.q) && t.q > 0 && pos(t.px) && pos(t.fee))))
    && Object.values(d.px).every(l => l.every(p => day(p.d) && pos(p.v))) && d.peg.funds.every(f => str(f.n) && pos(f.q) && pos(f.v) && pos(f.cost) && day(f.d) && day(f.av)) && d.other.every(o => str(o.n) && pos(o.v)) && (!d.plan || (pos(d.plan.amt) && pos(d.plan.day)));
}
function restore() {
  const i = el("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => { try {
    const raw = JSON.parse(await i.files[0].text()); if (raw.app !== "macro-us") throw 0; const { app, v, ...d } = upgrade(raw); if (!valid(d)) throw 0;
    if ((S.tx.length || S.other.length) && !confirm("Remplacer les données actuelles par ce fichier ?")) return; S = d; view = "all"; save();
  } catch { alert("Ce fichier n'est pas une sauvegarde valide."); } };
  i.click();
}

/* ---------- Vues ---------- */
function vAll(box) {
  const P = pea(), G = peg(), o = sum(S.other, x => x.v), tot = P.val + G.val + o, gO = sum(S.other.filter(x => x.cost != null), x => x.v - x.cost);
  if (!tot) { box.append(el("p", "empty", "Rien à afficher pour l'instant. Importe ton fichier ou note une première opération.")); return; }
  box.append(hero(eur(tot), "Patrimoine total, brut")); const row = (n, v, sub, f) => { if (v) box.append(tap(kv(n, eur(v, 2), pct(v / tot, false) + " du total" + (sub ? ", " + sub : "")), f), meter(v / tot)); };
  row("PEG", G.val, "bloqué", () => go("peg")); row("PEA", P.val, "", () => go("pea")); S.other.forEach(x => row(x.n, x.v, "au " + short(x.d), () => editOther(x)));
  box.append(btn("Ajouter un placement", () => editOther(), true));
  box.append(h2("Mes gains")); if (P.val) box.append(kv("PEA", sg(P.res, 2), pct(P.res / P.dep) + " sur " + eur(P.dep) + " versés, vente comprise")); if (G.val) box.append(kv("PEG", sg(G.gain, 2), pct(G.gain / (G.val - G.gain)) + ", soit " + sg(G.gain * (G.gain > 0 ? 1 - PS : 1), 2) + " net")); if (gO) box.append(kv("Autres", sg(gO, 2)));
  box.append(kv("Total brut", sg(P.res + G.gain + gO, 2), "", true));
  const sgn = G.f.find(f => f.sg)?.n, etf = sum(P.b, x => x.val), sgv = sum(G.f.filter(f => f.sg), f => f.q * f.v), eq = etf + sum(G.f.filter(f => f.sg || f.eq), f => f.q * f.v);
  box.append(h2("Mon exposition"), kv("Actions", pct(eq / tot, false), "ETF, fonds actions et actions de l'entreprise"));
  if (sgv) box.append(kv("Une seule entreprise", pct(sgv / tot, false), eur(sgv) + ", " + sgn)); box.append(kv("Le reste", pct(1 - eq / tot, false), "livret, monétaire, or, espèces"));
  box.append(h2("Et si les actions baissent ?")); for (const d of [.2, .35, .5]) box.append(kv("Baisse de " + d * 100 + " %", eur(tot - eq * d), sg(-eq * d) + " sur l'ensemble")); if (sgv) box.append(kv(sgn + " seul à -50 %", eur(tot - sgv / 2), sg(-sgv / 2)));
  box.append(meta("À regarder au calme, pour savoir à l'avance si tu garderais ton plan."));
}
function vPea(box) {
  const P = pea(), E = P.b.find(x => x.a === main1()), open = P.b.filter(x => x.q), lat = sum(P.b, x => x.lat), real = sum(P.b, x => x.real), div = sum(P.b, x => x.div), tax = sum(P.b, x => x.tax);
  const add4 = el("div", "pair"); for (const k of ["buy", "sell", "dep", "div"]) add4.append(btn(NAMES[k], () => editTx(k), true));
  if (!S.tx.length) { box.append(el("p", "empty", "Note tes versements et tes achats, ou importe ton fichier."), add4); return; }
  box.append(hero(sg(P.res), "Résultat réel, " + pct(P.res / P.dep)), kv("Valeur du PEA", eur(P.val, 2), "titres et espèces"), kv("Versé depuis l'ouverture", eur(P.dep, 2)));
  const f0 = S.tx.filter(t => t.t === "dep"), end = open.map(x => x.px.d).sort().at(-1) || today(); if (f0.length && days(f0[0].d, end) > 365) box.append(kv("Rendement annualisé", pct(irr(f0.filter(t => t.d <= end), end, P.val)), "tient compte de la date de chaque versement"));
  box.append(h2("D'où vient ce résultat"), kv("Gain latent", sg(lat, 2), "le chiffre affiché par ton courtier"), kv("Gain encaissé", sg(real, 2), "ventes, frais compris")); if (div) box.append(kv("Dividendes", sg(div, 2))); if (tax) box.append(kv("Taxe sur les transactions", sg(-tax, 2)));
  box.append(kv("Résultat réel", sg(lat + real + div - tax, 2), "contrôle : valeur moins versements = " + sg(P.res, 2), true));
  const T = P.b.flatMap(b => trips(b).map(t => ({ b, ...t })));
  for (const t of T) {
    const fix = t.gain - t.net, later = t.b.sells.at(-1) === t.s;
    box.append(h2("Vente du " + short(t.s.t.d) + ", décortiquée"), kv("Vendu", eur(t.s.t.n, 2), `${parts(t.s.t.q)} à ${eur(t.s.t.px, 4)}`), kv("Elles t'avaient coûté", eur(t.s.pru * t.s.t.q, 2), "prix de revient " + eur(t.s.pru, 4)), kv("Gain encaissé", sg(t.s.gain, 2)),
      kv("Racheté", eur(t.cost, 2), `${parts(t.m)} jusqu'au ${short(t.last)}`), kv("Frais de l'aller-retour", eur(t.fee, 2)), kv("Ce que l'opération a rapporté", sg(t.net, 2), "vendu moins racheté, à nombre de parts égal", true));
    if (later && t.b.q) box.append(h2("Sans cette vente"), kv("Prix de revient", eur((t.b.cost - fix) / t.b.q, 2), "au lieu de " + eur(t.b.pru, 2)), kv("Plus-value affichée", sg(t.b.lat + fix, 2), "au lieu de " + sg(t.b.lat, 2)), meta(`La vente a transformé ${eur(t.gain)} de gain latent en gain encaissé, puis le rachat a remonté ton prix de revient. Ton argent n'a presque pas bougé, seul l'affichage a changé.`));
  }
  const ds = [...new Set([...S.tx.map(t => t.d), ...Object.values(S.px).flat().map(p => p.d)])].sort().filter(d => deps(d) > 0), pts = ds.map(d => { const x = pea(d); return [+new Date(d), x.val, x.dep]; });
  if (pts.length > 2) box.append(h2("Évolution"), lines(pts, t => new Date(t).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }), "Valeur du PEA et versements cumulés"));
  for (const b of P.b) {
    box.append(h2(b.a)); if (b.q) box.append(kv("Valeur", eur(b.val, 2), `${parts(b.q)} à ${eur(b.px.v, 4)}, le ${short(b.px.d)}`), kv("Prix de revient", eur(b.pru, 4), eur(b.cost, 2) + " au total"), kv("Gain latent", sg(b.lat, 2), pct(b.lat / b.cost))); else box.append(meta("Position soldée."));
    if (b.sells.length) box.append(kv("Gain encaissé", sg(b.real, 2))); if (b.div) box.append(kv("Dividendes", sg(b.div, 2))); if (b.tax) box.append(kv("Taxe", sg(-b.tax, 2))); box.append(kv("Frais payés", eur(b.fee, 2), "déjà comptés dans les gains"), kv("Résultat", sg(b.res, 2), "", true));
    if (b.q) box.append(btn("Mettre à jour le cours", () => editPrice(b.a), true));
  }
  const fees = sum(P.b, x => x.fee), vol = sum(P.b, x => x.in + x.out), ord = S.tx.filter(t => t.t === "buy" || t.t === "sell"), free = ord.filter(t => !t.fee).length;
  box.append(h2("Frais et versements"), kv("Frais de courtage", eur(fees, 2), nf(fees / vol * 100, 2) + " % des montants échangés"), kv("Ordres sans frais", free + " sur " + ord.length));
  for (const y of [...new Set(f0.map(t => t.d.slice(0, 4)))]) { const l = f0.filter(t => t.d.startsWith(y)); box.append(kv("Versé en " + y, eur(sum(l, t => t.n)), l.length + " versements")); }
  box.append(kv("Espèces disponibles", eur(P.c, 2)), h2("Plafond et fiscalité"), kv("Versements", eur(P.dep) + " sur 150 000 €"), meter(P.dep / CAP));
  if (S.plan?.open) { const five = add(S.plan.open, 60), late = five <= today(), g = Math.max(0, P.res); box.append(kv("Cap des 5 ans", late ? "Passé" : dfr(five), late ? "prélèvements sociaux seulement sur le gain" : `dans ${nf(days(today(), five) / 365, 1)} ans`), kv("Impôt en cas de clôture aujourd'hui", eur(g * (late ? PS : PFU), 2), late ? "18,6 % du gain" : "31,4 % du gain réel, estimation")); }
  box.append(h2("Toutes les opérations"), add4); const all = [...S.tx].reverse(), w = el("div"), px = E?.px;
  const show = n => { w.replaceChildren(); all.slice(0, n).forEach(t => { const tr = t.t === "buy" || t.t === "sell", sub = tr ? `${parts(t.q)} à ${eur(t.px, 4)}${t.fee ? ", frais " + eur(t.fee, 2) : ", sans frais"}${t.t === "buy" && E && t.a === E.a && px ? ", " + pct(px.v * t.q / t.n - 1) + " au cours actuel" : ""}` : t.a || t.note || ""; w.append(tap(kv(`${short(t.d)}, ${NAMES[t.t].toLowerCase()}`, (["buy", "tax"].includes(t.t) ? "-" : "+") + eur(t.n, 2), sub), () => editTx(t.t, t))); }); if (all.length > n) w.append(btn(`Voir les ${all.length} opérations`, () => show(1e4), true)); };
  show(8); box.append(w);
}
function vPeg(box) {
  const G = peg(); if (!G.f.length) { box.append(el("p", "empty", "Ajoute les fonds de ton plan d'épargne entreprise."), btn("Ajouter un fonds", () => editFund())); return; }
  box.append(hero(eur(G.val), "Total brut au " + short(G.at)), kv("Plus-value", sg(G.gain, 2), pct(G.gain / (G.val - G.gain)) + " sur " + eur(G.val - G.gain, 2) + " investis"), kv("Prélèvements sur le gain", eur(-Math.max(0, G.gain) * PS, 2), "18,6 %, estimation"), kv("Net estimé", eur(net(G), 2), "", true));
  if (G.over) box.append(meta(`Le total date du ${short(G.at)}, le détail ci-dessous du ${short(G.d)} (${eur(G.v, 2)}). Mets à jour chaque valeur de part pour tout aligner.`)); box.append(btn("Mettre à jour le total", editTot, true));
  for (const f of [...G.f].sort((a, b) => a.av < b.av ? -1 : 1)) {
    const v = f.q * f.v, g = v - f.cost, left = days(today(), f.av); box.append(h2(f.n), kv("Valeur", eur(v, 2), `${qty(f.q)} parts à ${eur(f.v, 4)}, le ${short(f.d)}`), kv("Investi", eur(f.cost, 2), "soit " + eur(f.cost / f.q, 4) + " par part"), kv("Plus-value", sg(g, 2), pct(g / f.cost)), kv("Déblocage", left > 0 ? dfr(f.av) : "Disponible", left > 0 ? `dans ${nf(left / 365, 1)} ans` : ""), kv("Part du PEG", pct(v / G.v, false)), meter(v / G.v), btn("Mettre à jour ce fonds", () => editFund(f), true));
  }
  const s = sum(G.f.filter(f => f.sg), f => f.q * f.v); if (s) { box.append(h2("Dépendance à une seule action"), kv(G.f.find(f => f.sg).n, pct(s / G.v, false), eur(s, 2) + " sur le détail connu")); for (const d of [.2, .4]) box.append(kv("Si l'action perd " + d * 100 + " %", sg(-s * d), "effet approximatif sur ton PEG")); }
  box.append(btn("Ajouter un fonds", () => editFund(), true), meta("Certains événements, comme la fin du contrat de travail, permettent en principe un déblocage anticipé. À vérifier sur Esalia."));
}
function vPlan(box) {
  if (!S.plan) { box.append(el("p", "empty", "Crée ton plan pour voir ton prochain achat et ta projection."), btn("Créer mon plan", editPlan)); return; }
  const p = S.plan, a = main1(), px = priceAt(a, "9999"), nb = nextBuy(), amt = planned(nb.d), n = days(today(), nb.d), c = el("div", "next"), b = book(a);
  c.append(el("p", "", nb.late ? "Achat du mois pas encore noté" : "Prochain achat"), el("p", "what", eur(amt, amt % 1 ? 2 : 0) + (nb.late ? ", prévu le " + dfr(nb.d, { day: "numeric", month: "long" }) : n === 0 ? " aujourd'hui" : n === 1 ? " demain" : ` dans ${n} jours`)));
  if (px) { const k = Math.floor(amt / px.v), P = b.q + k; c.append(el("p", "", k ? `Environ ${parts(k)} à ${eur(px.v, 2)}, reste ${eur(amt - k * px.v, 2)}` : `Moins d'une part au cours de ${eur(px.v, 2)}`)); if (k && b.q) c.append(el("p", "", `Ton prix de revient passerait de ${eur(b.pru, 2)} à ${eur((b.cost + k * px.v) / P, 2)}`)); }
  c.append(btn("Noter un achat", () => editTx("buy"))); box.append(c);
  if (D) {
    const ev = D.events.filter(e => e.level === 3 && new Date(e.t) > Date.now() && dayKey(e.t) <= nb.d).slice(0, 4); box.append(h2("D'ici ton prochain achat")); ev.forEach(e => box.append(kv(e.title, new Date(e.t).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }))));
    box.append(meta((ev.length ? "Ces dates peuvent faire bouger les cours. " : "Aucune grande publication prévue. ") + "Le principe du DCA est d'acheter à date fixe, sans chercher le bon moment."), h2("Le contexte américain"));
    const L = k => known(k).at(-1)?.[1], i1 = L("pce"), i0 = known("pce").at(-2)?.[1], j = L("payrolls"), u = L("unrate"), t10 = L("us10y"), t2 = L("us2y"), fx = known("eurusd");
    if (i1 != null && i0 != null) box.append(kv("Inflation PCE", fmt("pce", i1), `objectif de la Fed : 2 %, mois d'avant : ${fmt("pce", i0)}`)); if (j != null && u != null) box.append(kv("Emploi", fmt("payrolls", j), "créations sur un mois, chômage à " + fmt("unrate", u)));
    if (t10 != null && t2 != null) box.append(kv("Écart 10 ans - 2 ans", nf(t10 - t2, 2, true) + " pt", t10 < t2 ? "courbe inversée, souvent vue avant un ralentissement" : "courbe normale, le 10 ans rapporte plus"));
    if (!p.hedge && fx.length > 1) box.append(kv("Euro face au dollar", pct(fx.at(-1)[1] / fx[0][1] - 1), "depuis le " + short(fx[0][0]))); if (p.hedge) box.append(meta("Ton ETF est couvert : l'euro/dollar joue peu, mais la couverture a un coût lié à l'écart entre les taux américains et européens."));
  }
  box.append(h2("Projection du PEA")); const out = el("div");
  const redraw = () => { const m = project(sim.y, sim.r), lo = project(sim.y, sim.r - 3), hi = project(sim.y, sim.r + 3), infl = (1 + sim.i / 100) ** sim.y;
    out.replaceChildren(lines(m.pts, x => x ? `dans ${x} ans` : "aujourd'hui", "Projection de la valeur et du montant versé"), kv("Valeur nette", eur(m.net), "après 18,6 % de prélèvements sur le gain"), kv("Dont versé", eur(m.inv)), kv("En euros d'aujourd'hui", eur(m.net / infl), `avec ${nf(sim.i, 1)} % d'inflation par an`), kv("Si le rendement est de " + nf(sim.r - 3, 1) + " %", eur(lo.net), "net"), kv("Si le rendement est de " + nf(sim.r + 3, 1) + " %", eur(hi.net), "net"));
    if (m.full) out.append(meta(`Plafond de versements du PEA atteint dans environ ${nf(m.full / 12, 1)} ans. La projection arrête alors les achats.`)); out.append(meta("C'est un calcul à rendement constant, pas une prévision. En vrai, les marchés montent et baissent fortement.")); store.set("sim", JSON.stringify(sim)); };
  for (const [k, t, a, b, st, u] of [["y", "Durée", 1, 40, 1, " ans"], ["r", "Rendement par an, frais de l'ETF déduits", 0, 12, .5, " %"], ["i", "Inflation par an", 0, 6, .5, " %"]]) { const l = el("label", "s", t), txt = () => nf(sim[k], st < 1 ? 1 : 0) + u, v = el("b", "", txt()), i = el("input"); Object.assign(i, { type: "range", min: a, max: b, step: st }); i.value = sim[k]; i.oninput = () => { sim[k] = +i.value; v.textContent = txt(); redraw(); }; l.append(v, i); box.append(l); }
  redraw(); box.append(out, btn("Modifier mon plan", editPlan, true));
}
const go = k => { view = k; store.set("view", k); drawPf(); scrollTo(0, 0); };
function drawPf() {
  const box = $("#pf"); box.replaceChildren(chips([["all", "Ensemble"], ["pea", "PEA"], ["peg", "PEG"], ["plan", "Plan DCA"]], view, go));
  if (!S.tx.length && !S.other.length && !S.peg.funds.length) box.append(btn("Importer mon fichier", restore));
  ({ all: vAll, pea: vPea, peg: vPeg, plan: vPlan }[view] || vAll)(box);
  box.append(h2("Mes données"), btn("Sauvegarder", backup, true), btn("Importer un fichier", restore, true), meta("Tout reste sur ce téléphone. Fais une sauvegarde de temps en temps : supprimer l'app efface ces données."));
}

/* ---------- News triées et sources ---------- */
const YES = /\bfed\b|fomc|federal reserve|r[ée]serve f[ée]d[ée]rale|inflation|\bcpi\b|\bpce\b|\bjobs?\b|payroll|unemployment|ch[ôo]mage|emploi|s&p|nasdaq|dow jones|wall street|stocks?\b|stock market|bourse|actions am[ée]ricaines|[ée]conomie|croissance|treasury|yields?|bonds?|obligations|taux|rate (cut|hike)|interest rate|tariff|droits de douane|recession|r[ée]cession|\bgdp\b|\bpib\b|earnings|dollar|\bbce\b|monetary|economy|economic projections|warsh|nvidia/i;
const NO = /^agencies|reserve board (announces|invites|finalizes|releases results|issues)|moneyist|enforcement action|bancorp|approval of application|my (brother|sister|parents|mother|father|wife|husband|son|daughter|nephew|niece|boss|co-worker)|property portfolio|college fed|secret santa|opening remarks|introductory remarks|appraisal|canad/i;
const good = n => YES.test(n.title) && !NO.test(n.title);
let pfDay = "", pfGen = "";
filterN = "ess";
drawNews = () => {
  const box = $("#news"); box.replaceChildren(chips([["ess", "Essentiel"], ["francais", "En français"], ["fed", "Fed"], ["all", "Tout"]], filterN, k => { filterN = k; drawNews(); }));
  const l = D.news.filter(n => filterN === "all" || (filterN === "ess" ? good(n) : n.tag === filterN));
  if (!l.length) box.append(el("p", "empty", "Pas de news récentes ici. Essaie « Tout »."));
  l.forEach(n => { const a = el("a", "news"), m = el("span", "meta", n.src + ", " + ago(n.t)); if (/^https?:/.test(n.link)) a.href = n.link; a.target = "_blank"; a.rel = "noopener"; if (prevSeen && n.t > prevSeen) m.append(" ", el("span", "new", "Nouveau")); a.append(el("b", "", n.title), m); box.append(a); });
  const day = today(), gen = view === "plan" ? D.generated : ""; if (day !== pfDay || (gen && gen !== pfGen)) { pfDay = day; pfGen = gen; drawPf(); } // sans nouveauté, ne pas refermer ce qui est ouvert
};
const SRC = { us10y: "Trésor américain", us2y: "Trésor américain", fedhigh: "Fed de New York", eurusd: "BCE", pce: "BEA, via FRED", corepce: "BEA, via FRED", gdp: "BEA, via FRED", claims: "Département du Travail, via FRED" };
const open0 = openInd; openInd = k => { open0(k); $("#sheet").lastElementChild.textContent = "Source : " + (SRC[k] || "BLS") + "."; };

TABS.pf = "Portefeuille"; document.querySelector('[data-tab="pf"]').textContent = "Portefeuille";
if (!$("#pf").hidden) $("#title").textContent = TABS.pf;
D ? drawNews() : drawPf();
})();
