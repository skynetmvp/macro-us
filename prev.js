"use strict";
// Onglet Prévision : fourchette du S&P 500 sur 10 séances. Les montants du PEA sont lus et convertis sur le téléphone.
(() => {
const NAME = { cpi: ["CPI", "Inflation CPI", "les jours de CPI"], jobs: ["Emploi", "Rapport sur l'emploi", "les jours du rapport sur l'emploi"], fomc: ["Fed", "Décision de la Fed", "les jours de décision de la Fed"] };
let P = null, failed = false, pick = null, mode = "mc", batch = 0;
const at = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", o), long = d => at(d, { day: "numeric", month: "long" }), short = d => at(d, { day: "numeric", month: "short" });
const pc = (v, d = 1) => nf(v, d, true) + " %", of = v => nf(v * 100, 0) + " %", eu = v => nf(v, 0, true) + " €";
const kv = (a, b, sub) => { const r = el("div", "kv"), l = el("span", "", a); if (sub) l.append(el("small", "", sub)); r.append(l, el("span", "", b)); return r; };

TABS.prev = "Prévision";
const sec = el("section"); sec.id = "prev"; sec.hidden = true; $("#news").before(sec);
document.head.append(Object.assign(document.createElement("style"), { textContent: `
nav button{font-size:11.5px;letter-spacing:-.01em}
#prev h2{margin-top:30px}#prev p{margin:8px 0}#prev .lead{padding:20px 0 2px}#prev .lead .num{font-size:42px;line-height:1.08;font-weight:500;letter-spacing:-.02em}#prev .lead p{color:var(--soft);font-size:16px;margin:6px 0 0}
.fan{margin-top:18px;touch-action:pan-y}.fan .ax{fill:var(--soft)}
.pickd{display:flex;justify-content:space-between;gap:12px;align-items:baseline;border-top:1px solid var(--rule);padding:10px 0 0;font-size:15px}.pickd b{font-weight:600;white-space:nowrap}@media(max-width:350px){.pickd{flex-wrap:wrap;gap:0 12px}}.pickd span:last-child{font-variant-numeric:tabular-nums;white-space:nowrap}
.leg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--soft);margin:8px 0 0}.leg i{display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:6px;vertical-align:-2px;background:var(--green)}
.yr{display:grid;grid-template-columns:44px 1fr 46px;gap:10px;align-items:center;font-size:14px;padding:5px 0;font-variant-numeric:tabular-nums}.yr>span:last-child{text-align:right}
.yr div{position:relative;height:10px;background:var(--rule);border-radius:5px}.yr i{display:block;height:100%;background:var(--green);border-radius:5px}.yr div::after{content:"";position:absolute;left:80%;top:-4px;bottom:-4px;border-left:2px solid var(--ink)}
.pick.two i{width:calc((100% - 12px)/2)}.mc{display:block;width:calc(100% + 14px);height:320px;margin:14px -7px 0;touch-action:pan-y;-webkit-user-select:none;user-select:none}
.leg i.t{height:3px;vertical-align:3px;background:var(--teal)}.leg i.d{background:var(--pink)}.leg i.m{background:var(--ink)}.leg i.b{background:repeating-linear-gradient(90deg,var(--ink) 0 4px,transparent 4px 7px)}[hidden].view{display:none}
#prev .kv>span:first-child{min-width:0}#prev .small{font-size:14px;color:var(--soft)}` }));

const hop = (a, b) => pc(((1 + b.v / 100) / (1 + a.v / 100) - 1) * 100); // variation entre deux jours, pour deux doigts

/* ---------- Graphique en éventail ---------- */
function fan(show) {
  const W = Math.min(innerWidth, 640) - 36, H = 250, R = 50, T = 24, B = 26, pts = [{ d: P.ref, ev: [], q: Array(9).fill(0) }, ...P.days], n = pts.length - 1;
  const lo0 = Math.min(...pts.map(p => p.q[0])), hi0 = Math.max(...pts.map(p => p.q[8])), st = [1, 2, 2.5, 5, 10, 20].find(a => (hi0 - lo0) / a <= 5.5) || 40;
  const lo = Math.floor(lo0 / st) * st, hi = Math.ceil(hi0 / st) * st, x = i => 5 + i * (W - R - 12) / n, y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Fourchettes du S&P 500 jusqu'au ${long(P.days.at(-1).d)}, de ${pc(P.days.at(-1).q[2])} à ${pc(P.days.at(-1).q[6])} huit fois sur dix.` }), tx = (X, Y, t, a) => { const e = sv("text", { x: X, y: Y, "text-anchor": a || "start" }); e.textContent = t; s.append(e); return e; };
  s.setAttribute("class", "fan");
  for (let v = lo; v <= hi + st / 9; v += st) { const z = Math.abs(v) < st / 9; s.append(sv("line", { x1: 0, x2: W - R, y1: y(v), y2: y(v), stroke: z ? "var(--soft)" : "var(--rule)" })); tx(W - R + 7, y(v) + 4, z ? "0 %" : pc(v, st % 1 ? 1 : 0)); }
  const area = (a, b, o) => s.append(sv("path", { d: pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.q[b]).toFixed(1)).join("") + pts.map((p, i) => "L" + x(n - i).toFixed(1) + " " + y(pts[n - i].q[a]).toFixed(1)).join("") + "Z", fill: "var(--green)", "fill-opacity": o }));
  area(0, 8, .14); area(2, 6, .2); area(3, 5, .3);
  s.append(sv("path", { d: pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.q[4]).toFixed(1)).join(""), fill: "none", stroke: "var(--ink)", "stroke-width": 2, "stroke-linejoin": "round" }));
  pts.forEach((p, i) => { if (!p.ev.length) return; s.append(sv("line", { x1: x(i), x2: x(i), y1: T - 4, y2: H - B, stroke: "var(--seal)", "stroke-width": 1.5, "stroke-dasharray": "4 4" })); tx(Math.min(x(i), W - R - 4), T - 10, p.ev.map(k => NAME[k][0]).join(" + "), i > n - 2 ? "end" : "middle").style.fill = "var(--seal)"; });
  [0, Math.round(n / 2), n].forEach((i, k) => tx(k === 2 ? W - R : x(i), H - 6, short(pts[i].d), ["start", "middle", "end"][k]));
  const cur = sv("line", { y1: T, y2: H - B, stroke: "var(--ink)", opacity: 0 }), dot = sv("circle", { r: 4.5, fill: "var(--ink)", stroke: "var(--paper)", "stroke-width": 2 });
  const mid = pts.map((p, i) => [x(i), y(p.q[4])]), go = glisse(X => { cur.setAttribute("x1", X); cur.setAttribute("x2", X); dot.setAttribute("cx", X); dot.setAttribute("cy", sur(mid, X)); });
  const put = (i, on, now) => { cur.setAttribute("opacity", on ? .6 : 0); go(x(i), now); show(pts[i]); };
  s.append(cur, dot); put(pick ?? n, pick != null, true);
  doigt(s, 0, ecart({ el: () => s, W: () => W, band: [T, H - B], colors: ["var(--ink)"], at: X => { const i = Math.max(0, Math.min(n, Math.round((X - 5) / (W - R - 12) * n))), v = pts[i].q[4]; put(i, false, true); return { x: x(i), d: short(pts[i].d), y: [y(v)], v }; }, say: (a, b) => [["Milieu", hop(a, b), "var(--ink)"]] }));
  const mv = e => { const r = s.getBoundingClientRect(), i = Math.round(((e.clientX - r.left) * W / r.width - 5) / (W - R - 12) * n); pick = Math.max(1, Math.min(n, i)); put(pick, true); };
  s.addEventListener("pointerdown", mv); s.addEventListener("pointermove", e => { if (e.pressure > 0 || e.pointerType === "mouse") mv(e); });
  return s;
}

/* ---------- Monte-Carlo : de vraies trajectoires simulées, tirées au hasard ---------- */
function monte() {
  const LOT = 100, lots = Math.floor(P.paths.length / LOT), box = el("div", "view"), cv = el("canvas", "mc"), g = cv.getContext("2d"), info = el("div", "pickd"), n = P.days.length;
  const still = matchMedia("(prefers-reduced-motion: reduce)"), far = f => P.paths.map(f).sort((a, b) => a - b), lo0 = far(p => Math.min(...p))[3], hi0 = far(p => Math.max(...p)).at(-4), st = [1, 2, 2.5, 5, 10, 20].find(a => (hi0 - lo0) / a <= 9) || 40, lo = lo0 - .3, hi = hi0 + .3;
  const top = Math.max(...P.hist.p), T = 26, B = 24, LAB = 46, BAR = 40; let set = [], sel = null, day = n, X = 0, t0 = 0, now = 1e9, raf = 0, W = 0, H = 0;
  cv.setAttribute("role", "img"); cv.setAttribute("aria-label", `${LOT} trajectoires simulées du S&P 500 jusqu'au ${long(P.days.at(-1).d)}. Huit fois sur dix, l'arrivée est entre ${pc(P.days.at(-1).q[2])} et ${pc(P.days.at(-1).q[6])}.`);
  const load = () => { set = P.paths.slice(batch * LOT, (batch + 1) * LOT).map(p => [0, ...p]); sel = null; day = n; };
  const R = () => W - LAB - BAR, x = i => 5 + i * (R() - 9) / n, y = v => T + (hi - v) / (hi - lo) * (H - T - B), GO = 1300, LAG = 17, END = GO + LAG * LOT, done = i => Math.max(0, Math.min(1, (now - i * LAG) / GO));
  function draw() {
    const css = getComputedStyle(sec), C = k => css.getPropertyValue("--" + k).trim(), d = devicePixelRatio || 1; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = g.lineCap = "round"; g.font = "12px -apple-system,system-ui,sans-serif"; const r = R();
    const line = (a, b, c, e, col, w = 1) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, e); g.stroke(); };
    g.textAlign = "left"; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { const z = Math.abs(v) < st / 9; line(0, y(v), W - LAB, y(v), C(z ? "soft" : "rule")); g.fillStyle = C("soft"); g.fillText((v > 0 && !z ? "+" : "") + (z ? 0 : v).toLocaleString("fr-FR") + " %", W - LAB + 6, y(v) + 4); }
    P.days.forEach((p, i) => { if (!p.ev.length) return; g.setLineDash([4, 4]); line(x(i + 1), T - 4, x(i + 1), H - B, C("seal"), 1.5); g.setLineDash([]); g.fillStyle = C("seal"); g.textAlign = i > n - 3 ? "right" : "center"; g.fillText(p.ev.map(k => NAME[k][0]).join(" + "), Math.min(x(i + 1) + (i > n - 3 ? 8 : 0), r), T - 11); });
    g.fillStyle = C("soft"); [0, Math.round(n / 2), n].forEach((i, k) => { g.textAlign = ["left", "center", "right"][k]; g.fillText(short(i ? P.days[i - 1].d : P.ref), k === 2 ? r : x(i), H - 5); });
    const path = (p, f) => { const e = f * n, k = Math.floor(e); g.beginPath(); g.moveTo(x(0), y(0)); for (let i = 1; i <= k; i++) g.lineTo(x(i), y(p[i])); if (k < n) g.lineTo(x(e), y(p[k] + (p[k + 1] - p[k]) * (e - k))); g.stroke(); };
    let up = 0, end = 0; const teal = C("teal"), pink = C("pink"); g.save(); g.beginPath(); g.rect(0, T, W - LAB, H - T - B); g.clip(); // un krach rare sort du cadre sans écraser l'échelle
    set.forEach((p, i) => { const f = done(i); if (!f) return; if (f === 1) { end++; if (p[n] > 0) up++; } g.strokeStyle = p[n] > 0 ? teal : pink; g.globalAlpha = sel != null ? .13 : f < 1 ? .95 : .42; g.lineWidth = f < 1 ? 1.6 : 1.1; path(p, f); });
    const all = Math.min(1, now / END); g.globalAlpha = .85; P.hist.p.forEach((v, i) => { const a = P.hist.lo + i * P.hist.step; if (!v || a >= hi || a + P.hist.step <= lo) return; const y1 = y(Math.min(hi, a + P.hist.step)), y2 = y(Math.max(lo, a)); g.fillStyle = a >= 0 ? teal : pink; g.fillRect(r + 3, y1 + .5, Math.max(v > .0004 ? 1 : 0, v / top * (BAR - 7) * all), Math.max(1, y2 - y1 - 1)); });
    g.globalAlpha = sel != null ? .35 : all; const q = k => [0, ...P.days.map(p => p.q[k])]; g.strokeStyle = C("ink"); g.lineWidth = 1.5; g.setLineDash([5, 4]); path(q(2), all); path(q(6), all); g.setLineDash([]); g.lineWidth = 2.6; path(q(4), all); g.globalAlpha = 1; g.restore();
    const out = set.filter((p, i) => done(i) === 1 && (p[n] < lo || p[n] > hi)); for (const u of [0, 1]) { const o = out.filter(p => p[n] > hi === !!u).map(p => p[n]); if (!o.length) continue; const t = (u ? "▲ meilleur scénario : " : "▼ pire scénario : ") + pc(u ? Math.max(...o) : Math.min(...o)), Y = u ? T + 13 : H - B - 7; g.fillStyle = C("paper"); g.fillRect(4, Y - 12, g.measureText(t).width + 8, 16); g.fillStyle = u ? teal : pink; g.textAlign = "left"; g.fillText(t, 8, Y); }
    if (sel != null) { const p = set[sel], c = p[n] > 0 ? teal : pink; g.strokeStyle = c; g.lineWidth = 3; path(p, 1); line(X, T, X, H - B, C("soft")); g.fillStyle = c; g.strokeStyle = C("paper"); g.lineWidth = 2; g.beginPath(); g.arc(X, sur(p.map((v, i) => [x(i), y(v)]), X), 5.5, 0, 7); g.fill(); g.stroke();
      info.replaceChildren(el("b", "", at(day ? P.days[day - 1].d : P.ref, { weekday: "short", day: "numeric", month: "short" })), el("span", "", `${pc(p[day])}, à l'arrivée ${pc(p[n])}`)); }
    else info.replaceChildren(el("b", "", end + (end > 1 ? " scénarios" : " scénario")), el("span", "", `${up} en hausse, ${end - up} en baisse`));
  }
  const frame = t => { t0 ||= t; now = t - t0; if (!cv.isConnected) return; draw(); raf = now < END ? requestAnimationFrame(frame) : 0; if (!raf) now = 1e9; };
  const play = () => { cancelAnimationFrame(raf); t0 = 0; if (still.matches) { now = 1e9; draw(); } else { now = 0; raf = requestAnimationFrame(frame); } };
  let first = true; new ResizeObserver(() => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; X = x(day); if (first) { first = false; play(); } else if (!raf) draw(); }).observe(cv);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (cv.isConnected && W && !raf) draw(); });
  const where = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; }, near = X => Math.max(0, Math.min(n, Math.round((X - 5) / (R() - 9) * n)));
  let held = false; const go = glisse(v => { X = v; draw(); });
  const way = () => sel != null ? set[sel] : [0, ...P.days.map(p => p.q[4])], tone = () => sel == null ? "var(--ink)" : set[sel][n] > 0 ? "var(--teal)" : "var(--pink)";
  doigt(cv, 0, ecart({ el: () => cv, W: () => W, band: [T, 320 - B], colors: ["var(--ink)"], at: X => { const i = near(X); if (sel != null) { day = i; go(x(i), true); } return { x: x(i), d: short(i ? P.days[i - 1].d : P.ref), y: [y(way()[i])], v: way()[i] }; }, say: (a, b) => [[sel == null ? "Milieu" : "Ce scénario", hop(a, b), tone()]] })); cv.addEventListener("pointerdown", e => { if (raf) { cancelAnimationFrame(raf); raf = 0; now = 1e9; } const [X, Y] = where(e), f = Math.max(.3, Math.min(n, (X - 5) / (R() - 9) * n)), k = Math.min(n - 1, Math.floor(f)); let best = 1e9; set.forEach((p, i) => { const v = Math.abs(y(p[k] + (p[k + 1] - p[k]) * (f - k)) - Y); if (v < best) { best = v; sel = i; } }); if (best > 40) sel = null; day = near(X); held = true; go(x(day), true); });
  cv.addEventListener("pointermove", e => { if (!held || sel == null) return; day = near(where(e)[0]); go(x(day)); }); for (const k of ["pointerup", "pointercancel", "pointerleave"]) cv.addEventListener(k, () => { held = false; });
  const leg = el("div", "leg"); for (const [c, t] of [["t", "hausse"], ["t d", "baisse"], ["t m", "milieu"], ["t b", "8 sur 10"]]) { const s = el("span"); s.append(el("i", c), t); leg.append(s); }
  const again = el("button", "act alt", "Tirer 100 autres scénarios"); again.onclick = () => { batch = (batch + 1) % lots; load(); play(); };
  load(); box.append(cv, info, leg, el("p", "small", `Chaque trait est un scénario tiré au hasard parmi 60 000. Touche-en un et glisse pour le suivre. À droite : où finissent les 60 000.`), again); return box;
}

/* ---------- Ton ETF, lu sur le téléphone ---------- */
function etf() {
  let S; try { S = JSON.parse(store.get("dca") || "{}"); } catch { return null; }
  const tx = S.tx || [], a = S.plan?.name || tx.find(t => t.t === "buy")?.a; if (!a) return null;
  const q = tx.reduce((s, t) => s + (t.a !== a ? 0 : t.t === "buy" ? t.q : t.t === "sell" ? -t.q : 0), 0);
  const px = [...tx.filter(t => t.a === a && t.px).map(t => ({ d: t.d, v: t.px })), ...(S.px?.[a] || [])].sort((x, y) => x.d < y.d ? -1 : 1).at(-1);
  return q > 0 && px ? { v: q * px.v, d: px.d, hedge: !!S.plan?.hedge } : null;
}

const how = () => { const b = el("button", "act alt", "Comprendre le calcul"); b.onclick = () => calcul(P); return b; }; // maths.js

/* ---------- Fraîcheur : dernier contrôle des cours, prochain recalcul ---------- */
let fresh = null;
const state = () => { // la Bourse de New York ferme à 21 h ou 22 h UTC selon la saison
  const next = P.days[0].d, shut = Date.now() > new Date(next + "T21:00:00Z");
  return `Cours revérifiés ${ago(P.seen || P.t)}. ` + (shut ? `Clôture du ${long(next)} attendue, recalcul dès qu'elle arrive.` : `Prochain recalcul après la clôture du ${at(next, { weekday: "long", day: "numeric", month: "long" })}.`);
};
const tell = () => { if (P && fresh) fresh.textContent = state(); };

/* ---------- Page ---------- */
function draw() {
  if (!P) { const e = el("div", "empty"); e.append(el("h2", "", failed ? "Prévision indisponible" : "Chargement"), el("p", "", failed ? "Touche « Actualiser » pour réessayer." : "Un instant.")); sec.replaceChildren(e); return; }
  const end = P.days.at(-1), q = end.q, t = P.test, v = P.vol, out = [];
  const lead = el("div", "lead"); lead.append(el("div", "num", `${pc(q[2])} à ${pc(q[6])}`), el("p", "", `Où le S&P 500 devrait finir le ${long(end.d)}, dans 8 cas sur 10. Départ : clôture du ${long(P.ref)}.`)); out.push(lead);
  lead.append(fresh = el("p", "small")); tell();
  const age = (Date.now() - new Date(P.ref + "T21:00:00Z")) / 864e5; if (age > 5) out.push(el("p", "small", "Cette prévision est ancienne : les nouveaux cours n'ont pas encore été reçus."));

  const info = el("div", "pickd"), box = el("div"), rng = el("div", "view"); rng.append(fan(p => { info.replaceChildren(el("b", "", at(p.d, { weekday: "short", day: "numeric", month: "short" })), el("span", "", `${nf(p.q[2], 1, true)} à ${pc(p.q[6])}, milieu ${pc(p.q[4])}`)); }), info);
  const leg = el("div", "leg"); for (const [o, n] of [[.6, "5 cas sur 10"], [.36, "8 sur 10"], [.14, "19 sur 20"]]) { const s = el("span"), i = el("i"); i.style.opacity = o; s.append(i, n); leg.append(s); } rng.append(leg, el("p", "small", "Touche le graphe pour lire chaque jour."));
  if (P.paths?.length >= 100 && P.hist) {
    const mc = monte(), sw = el("div", "pick two"), th = el("i"), set = m => { mode = m; mc.hidden = m !== "mc"; rng.hidden = m === "mc"; th.style.transform = m === "mc" ? "" : "translateX(calc(100% + 4px))"; sw.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", (i ? "fan" : "mc") === m)); };
    sw.append(th); for (const [m, t] of [["mc", "Trajectoires"], ["fan", "Fourchette"]]) { const b = el("button", "", t); b.onclick = () => set(m); sw.append(b); } set(mode); box.append(sw, mc);
  }
  box.append(rng, how()); out.push(box);

  out.push(el("h2", "", `D'ici le ${long(end.d)}`),
    kv("Finir plus haut", of(P.up), `Fréquence habituelle : ${of(t.up)}`),
    kv("Clôturer sous -3 % en chemin", of(P.touch[3])), kv("Clôturer sous -5 % en chemin", P.touch[5] < .01 ? "moins de 1 %" : of(P.touch[5])),
    kv("Si ça tourne vraiment mal", pc(P.es), "Moyenne des 5 % de scénarios les pires"));

  const e = etf(); out.push(el("h2", "", "Sur ton ETF"));
  if (e) out.push(kv("Variation probable", `${eu(e.v * q[2] / 100)} à ${eu(e.v * q[6] / 100)}`, `8 cas sur 10, pour ${nf(e.v, 0)} € au cours du ${short(e.d)}`), el("p", "small", e.hedge ? "Ordre de grandeur : ton ETF suit le S&P 500 en étant couvert contre le dollar." : "Ordre de grandeur, sans compter les mouvements de l'euro face au dollar."));
  else out.push(el("p", "small", "Importe ton fichier dans l'onglet Portefeuille pour voir la fourchette en euros."));
  const lab = el("label", "f", "Voir la fourchette en points"), inp = el("input"), res = el("p"); inp.inputMode = "decimal"; inp.autocomplete = "off"; inp.placeholder = `Niveau du S&P 500 le ${short(P.ref)}`;
  const calc = () => { const s = inp.value.replace(/\s/g, ""), n = Number(/,\d{3}(\D|$)/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".")); store.set("spx", JSON.stringify({ d: P.ref, v: inp.value })); res.textContent = n > 500 && n < 1e5 ? `Entre ${nf(n * (1 + q[2] / 100), 0)} et ${nf(n * (1 + q[6] / 100), 0)} points, milieu ${nf(n * (1 + q[4] / 100), 0)}.` : ""; };
  try { const s = JSON.parse(store.get("spx") || "{}"); if (s.d === P.ref) inp.value = s.v; } catch {} inp.oninput = calc; if (inp.value) calc(); lab.append(inp); out.push(lab, res);

  const r = v.now / v.usual, mood = r < .85 ? "Plus calme que d'habitude" : r > 1.15 ? "Plus nerveux que d'habitude" : "Proche de la normale";
  out.push(el("h2", "", "Ce qui fait la fourchette"), kv("Agitation attendue", nf(v.now, 1) + " %", `${mood} (${nf(v.usual, 1)} %), par an`), kv("Selon les dernières séances", nf(v.garch, 1) + " %"), kv("Selon les options", nf(v.options, 1) + " %"));
  const ev = P.days.flatMap(d => d.ev.map(k => [k, d.d]));
  ev.forEach(([k, d]) => out.push(kv(`${NAME[k][1]}, ${short(d)}`, "+" + nf((Math.sqrt(P.cal.boost[k]) - 1) * 100, 0) + " %", "Mouvements plus forts que les autres jours")));
  if (!ev.length) out.push(el("p", "small", "Pas de CPI, d'emploi ni de Fed dans les 10 prochaines séances."));

  if (P.was && P.n) {
    const A = P.par, W = P.was, was = (f) => `Séance d'avant : ${f(W)}`, row = (t, f) => kv(t, f({ par: A, vol: v, boost: P.cal.boost }), was(f));
    out.push(el("h2", "", "Réglages du modèle"), el("p", "small", `Réestimés sur ${nf(P.n, 0)} séances à chaque clôture, la dernière le ${long(P.ref)}. Une seule séance de plus les fait peu bouger, c'est normal.`),
      row("Agitation retenue, par an", x => nf(x.vol.now, 1) + " %"), row("Agitation de long terme", x => nf(x.par.lt, 1) + " %"), row("Tendance, par an", x => nf(x.par.mu * 252, 1, true) + " %"),
      row("Choc d'une hausse (α)", x => nf(x.par.a, 3)), row("Choc en plus après une baisse (γ)", x => nf(x.par.g, 3)), row("Mémoire de l'agitation (β)", x => nf(x.par.b, 3)),
      ...[["cpi", "Agitation un jour de CPI"], ["jobs", "Un jour d'emploi"], ["fomc", "Un jour de Fed"]].map(([k, t]) => row(t, x => "×" + nf(x.boost[k], 2))));
  }

  if (Object.keys(P.sens).length) {
    out.push(el("h2", "", "Si une publication fait monter les taux"), el("p", "small", "Réaction moyenne du S&P 500 le jour même, sur 4 ans, quand le taux à 2 ans monte d'un cran habituel."));
    for (const k of ["cpi", "jobs", "fomc"]) { const s = P.sens[k]; if (s) out.push(kv(NAME[k][1], `${pc(s.move)} ± ${nf(2 * s.err, 1)}`, `Taux +${nf(s.step, 2)} pt. ${Math.abs(s.move) > 2 * s.err ? "Effet net" : "Effet trop incertain"}`)); }
  }

  out.push(el("h2", "", "Est-ce que ça marche ?"), el("p", "", `Rejoué sur ${nf(t.n, 0)} dates depuis ${at(t.from, { month: "long", year: "numeric" })}, sans regarder l'avenir. La fourchette à 80 % a contenu le vrai résultat dans ${of(t.in80)} des cas, celle à 95 % dans ${of(t.in95)}.`));
  const ys = el("div"); for (const [y, a] of Object.entries(t.years)) { const w = el("div", "yr"), b = el("div"), i = el("i"); i.style.width = a * 100 + "%"; b.append(i); w.append(el("span", "", y), b, el("span", "", of(a))); ys.append(w); } out.push(ys, el("p", "small", "Part des résultats dans la fourchette, par année. Le trait marque les 80 % visés."));
  const d = P.dir;
  if (d.n) out.push(el("h2", "", "Hausse ou baisse ?"), el("p", "", `J'ai aussi testé si les taux, le CPI, la tendance et le VIX annoncent le sens du marché. Résultat : ${of(d.hit)} de bonnes réponses, contre ${of(d.always)} en disant « hausse » à chaque fois. ${d.hit > d.always + .03 ? "L'avantage reste trop mince pour s'en servir." : "Pas assez utile, donc la prévision ne s'en sert pas."}`));
  const done = P.log.filter(x => x.real != null), next = P.log.find(x => x.real == null);
  out.push(el("h2", "", "Suivi en vrai"));
  if (done.length) { out.push(kv("Dans la fourchette", `${done.filter(x => x.real >= x.lo && x.real <= x.hi).length} sur ${done.length}`, "Visé : 8 sur 10")); done.slice(-5).reverse().forEach(x => out.push(kv(`Du ${short(x.d)} au ${short(x.to)}`, pc(x.real), `Prévu : ${pc(x.lo)} à ${pc(x.hi)}`))); }
  else if (next) out.push(el("p", "", `Chaque prévision est gardée puis comparée au résultat. Première vérification après la clôture du ${long(next.to)}.`));
  out.push(how(), el("p", "small", "Des probabilités, pas une certitude ni un conseil d'investissement."));
  sec.replaceChildren(...out);
}
async function pull() {
  try { const r = await fetch("prev.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw r.status; const d = await r.json(); if (!d.days?.length) throw 0; if (P?.ref !== d.ref) pick = null; if (P?.t === d.t) { P.seen = d.seen; return tell(); } P = d; } catch { failed = true; if (P) return; }
  draw();
}
const nav = document.querySelector('nav [data-tab="news"]');
addEventListener("DOMContentLoaded", () => {
  const b = el("button"), s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }); b.setAttribute("role", "tab"); b.dataset.tab = "prev"; b.setAttribute("aria-selected", "false");
  s.append(sv("path", { d: "M3.5 13.5l6-1M9.5 12.5L20.5 5M9.5 12.5l11 .5M9.5 12.5l11 7" })); b.append(s, el("span", "", "Prévision")); b.onclick = () => tab("prev"); nav.before(b);
});
const tab1 = tab; tab = k => { tab1(k); if (k === "prev") { pick = null; draw(); } };
$("#refresh").addEventListener("click", pull); document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
setInterval(() => { if (!document.hidden && navigator.onLine) pull(); }, 3e5); setInterval(tell, 6e4); // comme les indicateurs, toutes les 5 minutes
draw(); pull();
})();
