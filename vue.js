"use strict";
// Onglet Indicateurs : graphiques, résumé, barre d'onglets. Remplace les versions simples d'index.html.
(() => {
let range = +store.get("rg") || 5;
const BARS = ["cpim", "payrolls", "gdp"], ms = d => +new Date(d + "T12:00:00Z");
const at = (d, o) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", o), dm = (d, m = "short") => at(d, { day: "numeric", month: m });
const backTo = (d, m) => { const t = new Date(d + "T12:00:00Z"); t.setUTCMonth(t.getUTCMonth() - m); return t.toISOString().slice(0, 10); };
const last = k => known(k).at(-1), past = (k, m) => { const d = backTo(last(k)[0], m); return known(k).findLast(x => x[0] <= d); };
const cut = k => { const p = D.ind[k].pts, d = backTo(p.at(-1)[0], range * 12); return p.filter(q => q[0] >= d); };
const fedMove = () => { const p = known("fedhigh"), i = p.findLastIndex(x => x[1] !== p.at(-1)[1]); return i < 0 ? null : { d: p[i + 1][0], v: p.at(-1)[1] - p[i][1] }; };

document.head.append(Object.assign(document.createElement("style"), { textContent: `
body{padding-top:0;padding-bottom:calc(84px + env(safe-area-inset-bottom))}
header{position:sticky;top:0;z-index:2;background:var(--paper);padding-top:calc(env(safe-area-inset-top) + 18px)}
nav{z-index:2;padding-bottom:max(0px,calc(env(safe-area-inset-bottom) - 10px))}
nav button{min-height:62px;font-size:12px}
nav svg{width:24px;height:24px;margin:0 auto 2px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.hero small{white-space:pre-line}.brief{padding-top:20px}.brief h2{margin:0 0 6px}.brief p{padding:9px 0;border-top:1px solid var(--rule);font-size:15px}
.seg{display:flex;gap:6px;margin:8px 0 2px}.seg button{flex:1;min-height:44px;text-align:center;font-size:15px;color:var(--soft);border-bottom:2px solid var(--rule)}
.seg [aria-pressed=true]{color:var(--ink);font-weight:600;border-color:var(--green)}
.sheet p.gap,.gap{font-size:13px;color:var(--soft);margin:10px 0 4px}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}.stats b{display:block;font-size:19px;font-weight:500}.stats span{font-size:13px;color:var(--soft)}` }));

/* ---------- Graphiques ---------- */
// Trait plein entre deux valeurs connues, pointillé par-dessus un mois jamais publié
function draw(s, k, pts, x, y, w, join) {
  if (BARS.includes(k)) {
    const n = pts.length - 1 || 1, bw = Math.max(1.5, Math.min(16, (x(n) - x(0)) / n * .68));
    pts.forEach((p, i) => { if (p[1] != null) s.append(sv("rect", { x: x(i) - bw / 2, y: y(Math.max(p[1], 0)), width: bw, height: Math.max(1, Math.abs(y(p[1]) - y(0))), rx: Math.min(2, bw / 4), fill: p[1] < 0 ? "var(--seal)" : "var(--green)" })); });
    return;
  }
  let d = "", g = "", prev = null;
  pts.forEach((p, i) => {
    if (p[1] == null) return;
    const X = x(i).toFixed(1), Y = y(p[1]).toFixed(1);
    if (prev === null) d = `M${X} ${Y}`;
    else if (k === "fedhigh") d += `H${X}V${Y}`;
    else if (i - prev > 1 && !join) { g += `M${x(prev).toFixed(1)} ${y(pts[prev][1]).toFixed(1)}L${X} ${Y}`; d += `M${X} ${Y}`; }
    else d += `L${X} ${Y}`;
    prev = i;
  });
  const o = { fill: "none", stroke: "var(--green)", "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" };
  s.append(sv("path", { ...o, d })); if (g) s.append(sv("path", { ...o, d: g, "stroke-dasharray": "2 4" }));
}
spark = k => {
  const q = D.ind[k], bar = BARS.includes(k), from = q.freq === "d" ? backTo(q.pts.at(-1)[0], k === "claims" ? 12 : 6) : "";
  const pts = from ? q.pts.filter(p => p[0] >= from) : q.pts.slice(q.freq === "q" ? -12 : -24), v = pts.map(p => p[1]).filter(a => a != null);
  if (bar) v.push(0);
  const lo = Math.min(...v), hi = Math.max(...v), s = sv("svg", { viewBox: "0 0 68 28", "aria-hidden": "true" });
  const x = i => 3 + i * 61 / (pts.length - 1 || 1), y = a => hi === lo ? 14 : 25 - (a - lo) / (hi - lo) * 22;
  draw(s, k, pts, x, y, 1.75, true);
  if (!bar) s.append(sv("circle", { cx: x(pts.length - 1), cy: y(pts.at(-1)[1]), r: 2.5, fill: "var(--green)" }));
  return s;
};
chart = (k, target, onpick) => {
  const pts = cut(k), bar = BARS.includes(k), W = Math.min(innerWidth, 640) - 36, H = 200, L = bar ? 10 : 4, R = 50, T = 12, B = 26, v = pts.map(p => p[1]).filter(a => a != null);
  if (target != null) v.push(target); if (bar) v.push(0);
  let lo = Math.min(...v), hi = Math.max(...v);
  const raw = (hi - lo || 1) / 3, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(a => a * m).find(a => a >= raw * .999);
  lo = Math.floor(lo / st + 1e-9) * st; hi = Math.ceil(hi / st - 1e-9) * st; if (hi === lo) hi += st;
  const t0 = ms(pts[0][0]), t1 = ms(pts.at(-1)[0]), E = W - R - (bar ? 8 : 5), xt = t => L + (t - t0) / (t1 - t0 || 1) * (E - L);
  const x = i => xt(ms(pts[i][0])), y = a => T + (hi - a) / (hi - lo) * (H - T - B);
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${INFO[k][0]}, évolution. Dernière valeur ${main(k)}.` }); s.style.touchAction = "pan-y";
  const tx = (X, Y, t, a) => { const e = sv("text", { x: X, y: Y, "text-anchor": a || "start" }); e.textContent = t; s.append(e); return e; };
  for (let a = lo; a <= hi + st / 9; a += st) {
    const z = Math.abs(a) < st / 9; s.append(sv("line", { x1: 0, x2: W - R, y1: y(a), y2: y(a), stroke: bar && z ? "var(--soft)" : "var(--rule)" }));
    tx(W - R + 7, y(a) + 4, (z ? "0" : a.toLocaleString("fr-FR", { maximumFractionDigits: 3 })) + U[D.ind[k].unit]);
  }
  // Repères : les années, ou un mois sur trois quand la période est courte
  const day = 864e5, long = t1 - t0 > 500 * day, c = new Date(t0); c.setUTCDate(1); let px = -99;
  for (c.setUTCMonth(c.getUTCMonth() + 1); +c <= t1; c.setUTCMonth(c.getUTCMonth() + 1)) {
    const mo = c.getUTCMonth(), X = xt(+c);
    if ((long ? mo : t1 - t0 > 150 * day ? mo % 3 : 0) || X < 16 || X > W - R - 6 || X - px < 42) continue;
    px = X; s.append(sv("line", { x1: X, x2: X, y1: H - B, y2: H - B + 4, stroke: "var(--soft)" }));
    tx(X, H - 6, long || !mo ? c.getUTCFullYear() : c.toLocaleDateString("fr-FR", { month: "short" }), "middle");
  }
  if (target != null) s.append(sv("line", { x1: 0, x2: W - R, y1: y(target), y2: y(target), stroke: "var(--seal)", "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
  draw(s, k, pts, x, y, 2.25);
  if (target != null) tx(2, y(target) - 7, "Objectif Fed : " + nf(target, 0) + " %").style.fill = "var(--seal)";
  const cur = sv("line", { y1: T, y2: H - B, stroke: "var(--soft)", opacity: 0 }), dot = sv("circle", { r: 4.5, fill: "var(--green)", stroke: "var(--paper)", "stroke-width": 2, opacity: bar ? 0 : 1 });
  const known1 = pts.flatMap((p, i) => p[1] == null ? [] : [[x(i), y(p[1])]]), go = glisse(X => { cur.setAttribute("x1", X); cur.setAttribute("x2", X); dot.setAttribute("cx", X); dot.setAttribute("cy", sur(known1, X, k === "fedhigh")); });
  const put = (i, on, now) => { cur.setAttribute("opacity", on ? 1 : 0); go(x(i), now); };
  const end = () => { if (!s.isConnected) return; put(pts.length - 1, 0); onpick(null); };
  const mv = e => { const q = s.getBoundingClientRect(), X = (e.clientX - q.left) * W / q.width; let b = -1; pts.forEach((p, i) => { if (p[1] != null && (b < 0 || Math.abs(x(i) - X) < Math.abs(x(b) - X))) b = i; }); put(b, 1); onpick(pts[b]); };
  s.append(cur, dot); put(pts.length - 1, 0, true);
  const near = X => pts.reduce((b, p, i) => p[1] != null && (b < 0 || Math.abs(x(i) - X) < Math.abs(x(b) - X)) ? i : b, -1);
  doigt(s, 2500, ecart({ el: () => s, W: () => W, band: [T, H - B], colors: ["var(--green)"], at: X => { const i = near(X), p = pts[i]; return { x: x(i), d: quand(k, p[0]), y: [y(p[1])], v: p[1] }; }, say: (a, b) => [["Écart", delta(k, a.v, b.v), "var(--green)"]] }));
  s.addEventListener("pointerdown", mv); s.addEventListener("pointermove", mv); s.addEventListener("pointerleave", end); s.addEventListener("pointercancel", end);
  return s;
};
function gapNote(k) {
  const g = cut(k).filter(p => p[1] == null).map(p => period(k, p[0], true)); if (!g.length) return "";
  return (BARS.includes(k) ? "Sans barre : " : "En pointillé : ") + g.join(" et ") + (g.some(x => /octobre 202[56]/.test(x))
    ? ". Le chiffre d'octobre 2025 n'a jamais été publié, à cause de l'arrêt de l'administration américaine" + (g.join() === "octobre 2025" ? "." : ", et il manque donc aussi dans les calculs qui s'en servent.") : ", non publié.");
}
function chartBox(k, target, onpick, stats) {
  const w = el("div"), go = () => {
    const seg = el("div", "seg"), n = gapNote(k); w.replaceChildren(chart(k, target, onpick), seg);
    for (const [y, t] of [[1, "1 an"], [3, "3 ans"], [5, "5 ans"]]) { const b = el("button", "", t); b.setAttribute("aria-pressed", y === range); b.onclick = () => { range = y; store.set("rg", y); onpick(null); go(); if (stats) drawInd(); }; seg.append(b); }
    if (n) w.append(el("p", "gap", n)); if (!stats) return;
    const v = cut(k).filter(p => p[1] != null), lo = v.reduce((a, b) => b[1] < a[1] ? b : a), hi = v.reduce((a, b) => b[1] > a[1] ? b : a), r = el("div", "stats");
    const l = [["Plus bas", lo[1], period(k, lo[0], true)], ["Plus haut", hi[1], period(k, hi[0], true)]];
    if (k !== "fedhigh") l.push(["Moyenne", sum(v) / v.length, "sur la période"]);
    for (const [t, a, d] of l) { const c = el("div"); c.append(el("span", "", t), el("b", "num", fmt(k, a)), el("span", "", d)); r.append(c); } w.append(r);
  };
  go(); return w;
}
const sum = v => v.reduce((a, p) => a + p[1], 0);

/* ---------- Page Indicateurs ---------- */
function versus(k) { // comparaison affichée sous chaque chiffre
  const a = last(k), b = known(k).at(-2);
  if (k === "fedhigh") { const m = fedMove(); return m ? nf(m.v, 2, true) + " pt le " + dm(m.d) : ""; }
  if (["us10y", "us2y", "eurusd"].includes(k)) { const o = past(k, 1); return o ? (k === "eurusd" ? nf((a[1] / o[1] - 1) * 100, 1, true) + " %" : nf(a[1] - o[1], 2, true) + " pt") + " en 1 mois" : ""; }
  if (!b) return ""; if (k === "claims") return "avant : " + fmt(k, b[1]);
  return fmt(k, b[1]) + (D.ind[k].freq === "q" ? " au " + period(k, b[0]).slice(0, 2) : " en " + at(b[0], { month: "short" }));
}
function brief() {
  const l = [], has = (...k) => k.every(x => known(x).length > 4), v = k => fmt(k, last(k)[1]);
  if (has("cpi", "pce")) { const o = past("cpi", 3), q = last("cpi")[1] - o[1];
    l.push(["Prix", `${v("cpi")} d'inflation sur un an, ${Math.abs(q) < .15 ? "stable sur 3 mois" : (q > 0 ? "en hausse de " : "en baisse de ") + nf(Math.abs(q), 1) + " pt en 3 mois"}. L'indice PCE, suivi par la Fed, est à ${v("pce")} pour un objectif de 2 %.`]); }
  if (has("payrolls", "unrate")) { const n = last("payrolls")[1] * 1000, p = known("payrolls").slice(-3);
    l.push(["Emploi", `${nf(Math.abs(n), 0)} postes ${n < 0 ? "détruits" : "créés"} en ${at(last("payrolls")[0], { month: "long" })}, ${nf(Math.round(sum(p) / 3) * 1000, 0, true)} par mois en moyenne sur 3 mois. Chômage à ${v("unrate")}.`]); }
  if (has("fedlow", "fedhigh", "us10y")) { const m = fedMove(), t = past("us10y", 1);
    l.push(["Fed", `taux directeur de ${main("fedhigh")}${m ? `, ${m.v > 0 ? "relevé" : "abaissé"} de ${nf(Math.abs(m.v), 2)} pt le ${dm(m.d, "long")}` : ""}. Le 10 ans est à ${v("us10y")}${t ? `, ${nf(last("us10y")[1] - t[1], 2, true)} pt en un mois` : ""}.`]); }
  const w = el("div", "brief"); w.append(el("h2", "", "En bref")); for (const [a, b] of l) { const p = el("p"); p.append(el("strong", "", a + " : "), b); w.append(p); }
  return l.length ? w : "";
}
drawInd = () => {
  const box = $("#ind"), nx = D.events.find(e => e.level === 3 && new Date(e.t) > Date.now()); box.replaceChildren();
  if (nx) { const b = el("button", "next"); b.append(el("p", "", "Prochain rendez-vous important"), el("p", "what", nx.title), el("p", "", rel(nx.t) + ", " + new Date(nx.t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }))); b.onclick = () => tab("agenda"); box.append(b); }
  box.append(brief());
  if (known("cpi").length > 1) {
    const h = el("div", "hero"), top = el("div", "top"), n = el("div", "num"), s = el("small"), more = el("button", "linkish", "Comprendre ce chiffre");
    const reset = p => { const q = p || last("cpi"); n.textContent = fmt("cpi", q[1]); s.textContent = "Inflation CPI sur 1 an\n" + period("cpi", q[0], true); }; reset(null);
    more.style.minHeight = "44px"; more.onclick = () => openInd("cpi"); top.append(n, s); h.append(top, chartBox("cpi", null, reset), more); box.append(h);
  }
  for (const [g, ks] of GROUPS) {
    const ok = ks.filter(k => known(k).length); if (ok.length) box.append(el("h2", "", g));
    ok.forEach(k => {
      const r = el("button", "row"), l = el("span", "l", INFO[k][0]), v = el("span", "v");
      l.append(el("small", "", [k === "fedhigh" ? "fourchette" : INFO[k][1], period(k, last(k)[0])].filter(Boolean).join(", ")));
      v.append(el("span", "num", main(k)), el("small", "", versus(k))); r.append(l, spark(k), v); r.onclick = () => openInd(k); box.append(r);
    });
  }
};
openInd = k => {
  const [name, sub, txt] = INFO[k], b = $("#sheet"), bar = el("div", "bar"), x = el("button", "", "Fermer"), big = el("div", "num big"), lab = el("div", "meta"), t = el("table", "vals");
  const reset = p => { big.textContent = p ? fmt(k, p[1]) : main(k); lab.textContent = [period(k, (p || last(k))[0], true), sub].filter(Boolean).join(", "); }; reset(null);
  x.onclick = () => $("#dlg").close(); bar.append(el("h2", "", name), x);
  known(k).slice(-6).reverse().forEach(p => { const r = el("tr"); r.append(el("td", "", period(k, p[0], true)), el("td", "num", fmt(k, p[1]))); t.append(r); });
  b.replaceChildren(bar, big, lab, chartBox(k, k === "pce" || k === "corepce" ? 2 : null, reset, true), el("p", "", txt), t, el("p", "meta", "")); // la source est ajoutée par dca.js
  $("#dlg").showModal(); b.parentNode.scrollTop = 0;
};

/* ---------- Actualisation et onglets ---------- */
const note0 = note, load0 = load;
note = t => note0(/plus de 6 heures/.test(t) ? "La collecte automatique a pris du retard : ces chiffres ont plus de 6 heures." : t);
$("#refresh").onclick = async () => {
  const was = D && D.generated; await load0(); if (!D || D.generated !== was || !$("#note").hidden) return;
  const same = dayKey(was) === dayKey(Date.now()); note(`Rien de plus récent pour l'instant. Dernière collecte ${same ? "" : "le " + dm(dayKey(was), "long") + " "}à ${hour(was)}.`); setTimeout(() => note(""), 5000);
};
addEventListener("DOMContentLoaded", () => {
  const I = { ind: "M4 5v14h16M8 15l4-5 3 3 5-7", agenda: "M5 6h14v13H5zM5 10h14M9 3.5V7M15 3.5V7", news: "M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5", pf: "M4 7h15v12H4zM4 7l11-3v3M15 13h4" };
  document.querySelectorAll("nav button").forEach(b => { const s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }), t = b.textContent; s.append(sv("path", { d: I[b.dataset.tab] })); b.replaceChildren(s, el("span", "", t)); });
});
if (D) drawInd();
})();
