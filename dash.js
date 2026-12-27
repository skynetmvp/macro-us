"use strict";
// Onglet Indicateurs en tableau de bord : cartes en relief, courbes qui se tracent, chiffres qui défilent, collecte relue toutes les 5 minutes.
(() => {
const still = matchMedia("(prefers-reduced-motion: reduce)"), C = { cpi: "blue", corecpi: "pink", cpim: "pink", pce: "blue", corepce: "violet", unrate: "violet", payrolls: "leaf", claims: "orange", gdp: "teal", fedhigh: "orange", us10y: "blue", us2y: "pink", eurusd: "teal" };
const col = k => `var(--${C[k]})`, ms = d => +new Date(d + "T12:00:00Z"), last = k => known(k).at(-1);
const at = (d, o) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", o), dm = d => at(d, { day: "numeric", month: "short" });
const back = (d, m) => { const t = new Date(d + "T12:00:00Z"); t.setUTCMonth(t.getUTCMonth() - m); return t.toISOString().slice(0, 10); };
const past = (k, m) => { const d = back(last(k)[0], m); return known(k).findLast(p => p[0] <= d); };
const ease = t => 1 - (1 - t) ** 3;
let lastSig = {};
let range = +store.get("rgd") || 5, sig = "", replay = true, shown = {}, seen = null, clock = 0;

document.head.append(Object.assign(document.createElement("style"), { textContent: `
:root{--paper:#E4E7EC;--sheet:#EDEFF3;--ink:#171B22;--soft:#535D6C;--rule:#CBD1DA;--blue:#0B66C9;--teal:#0F8F7C;--violet:#7544C9;--pink:#C2257E;--orange:#C06A08;--leaf:#1E8540;--red:#C2303A;--hi:rgba(255,255,255,.85);--lo:rgba(116,130,152,.34);--well:rgba(116,130,152,.13)}
@media(prefers-color-scheme:dark){:root{--paper:#191E26;--sheet:#212833;--ink:#EEF1F6;--soft:#A0ABBB;--rule:#343E4C;--blue:#4C9DF5;--teal:#27B8A0;--violet:#A07BEF;--pink:#EE5DAA;--orange:#E08E2A;--leaf:#4DBB6E;--red:#F2737B;--hi:rgba(255,255,255,.05);--lo:rgba(0,0,0,.5);--well:rgba(0,0,0,.2)}}
h1,h2,.num,.what,.line .dt b{font-family:-apple-system,system-ui,sans-serif!important;letter-spacing:-.015em}h1{font-weight:700}.sheet .big{font-size:min(44px,11.5vw)}.sheet .bar button{color:var(--ink)}
#ind{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:6px 0 10px;font-variant-numeric:tabular-nums}#ind[hidden]{display:none}
.card{grid-column:1/-1;min-width:0;background:var(--paper);border-radius:20px;padding:16px;box-shadow:6px 6px 16px var(--lo),-6px -6px 14px var(--hi);transition:opacity .55s ease,transform .7s cubic-bezier(.2,.8,.2,1)}
.card.half{grid-column:auto}.card.wait{opacity:0;transform:translateY(22px) scale(.98)}
button.card{display:block;width:100%}button.card:active,.card .open:active{opacity:.7}
.card h2{font:600 16px/1.25 -apple-system,system-ui,sans-serif;margin:0}.card .sub{font-size:13px;color:var(--soft);margin-top:2px}
.card .open{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:44px;margin:-6px 0 6px}
.card .open::after{content:"";flex:none;width:8px;height:8px;border:solid var(--soft);border-width:2px 2px 0 0;transform:rotate(45deg);margin-right:3px}
.card .big{font:650 30px/1.1 -apple-system,system-ui,sans-serif;letter-spacing:-.02em;white-space:nowrap}.card.half .big{font-size:27px;margin-top:10px}
.half .head{display:flex;justify-content:space-between;align-items:center;gap:6px}.half .t{font-size:14px;font-weight:600;margin-top:10px;line-height:1.25;min-height:35px;display:flex;align-items:flex-end}.card.half .t+.big{margin-top:3px}
.ico{width:34px;height:34px;border-radius:11px;display:grid;place-items:center;box-shadow:3px 3px 7px var(--lo),-3px -3px 7px var(--hi)}.ico svg{width:19px;height:19px;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.chg{font-size:12.5px;font-weight:600;padding:4px 9px;border-radius:20px;white-space:nowrap;box-shadow:inset 2px 2px 4px var(--lo),inset -2px -2px 4px var(--hi)}
.wells{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:10px;margin-top:14px}.wells>div{min-width:0;border-radius:13px;padding:9px;display:flex;flex-direction:column;justify-content:space-between;background:var(--well);box-shadow:inset 2px 2px 5px var(--lo),inset -2px -2px 5px var(--hi)}
.wells span{display:block;font-size:12.5px;color:var(--soft)}.wells b{display:block;font-weight:650;font-size:min(16px,4.3vw);white-space:nowrap}
.count>div{text-align:center;padding:9px 4px}.count b{font-size:24px;line-height:1.15}
.keys{display:flex;flex-wrap:wrap;gap:4px 11px;font-size:13px;margin:0 0 8px}.keys span{white-space:nowrap}.keys b{font-weight:650}.keys i,.lev i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}.keys .when{color:var(--soft);margin-left:auto}
.plot{border-radius:14px;padding:8px 0 4px 8px;background:var(--well);box-shadow:inset 3px 3px 7px var(--lo),inset -3px -3px 7px var(--hi);touch-action:pan-y}
.pick{display:flex;gap:4px;margin-top:12px;padding:4px;border-radius:15px;background:var(--well);position:relative;box-shadow:inset 2px 2px 5px var(--lo),inset -2px -2px 5px var(--hi)}
.pick button{flex:1;min-height:40px;text-align:center;font-size:14px;color:var(--soft);z-index:1}.pick [aria-pressed=true]{color:var(--ink);font-weight:600}
.pick i{position:absolute;top:4px;bottom:4px;left:4px;width:calc((100% - 16px)/3);border-radius:12px;background:var(--paper);box-shadow:2px 2px 6px var(--lo);transition:transform .4s cubic-bezier(.3,1.2,.4,1),opacity .25s}
.grow{transform-box:fill-box;transition:transform .75s cubic-bezier(.2,.9,.25,1.08)}
.heat{display:grid;grid-template-columns:34px repeat(12,1fr);gap:4px;align-items:center;font-size:12px;color:var(--soft);touch-action:pan-y}.heat span{text-align:center}.heat span.y{text-align:left}
.heat i{display:block;aspect-ratio:1;border-radius:6px;background:var(--well);transition:opacity .4s,transform .5s cubic-bezier(.2,1.3,.4,1)}.heat i.no{background:none;border:1.5px dashed var(--soft)}.heat i.on{outline:2px solid var(--ink);outline-offset:1px}
.wait .heat i{opacity:0;transform:scale(.3)}
.lev{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12.5px;color:var(--soft);margin-top:12px}.lev i{border-radius:3px;margin-right:5px}
.ring{display:block;width:min(250px,78%);margin:0 auto -14px}.ring text{fill:var(--ink)}
.card.brief p{padding:9px 0;border-top:1px solid var(--rule);font-size:15px}.card.brief h2{margin-bottom:8px}
@keyframes flash{30%{box-shadow:0 0 0 3px var(--blue),6px 6px 16px var(--lo)}}.card.fresh{animation:flash 1.6s ease}
@media(prefers-reduced-motion:reduce){.card,.grow,.heat i,.pick i{transition:none!important}.card.fresh{animation:none}}` }));
document.querySelectorAll('meta[name="theme-color"]').forEach((m, i) => m.content = i ? "#191E26" : "#E4E7EC");

/* ---------- Mouvement ---------- */
function run(t, step) { if (still.matches || !t) return step(1); let a = 0; const f = n => { a ||= n; const x = Math.min(1, (n - a) / t); step(ease(x)); if (x < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
function count(e, key, to, f) { const from = shown[key] ?? 0; shown[key] = to; e.textContent = f(from); return () => run(from === to ? 0 : 1100, x => { if (e.isConnected) e.textContent = f(x === 1 ? to : from + (to - from) * x); }); }
const card = (cls, tag) => { const c = el(tag || "div", "card" + (cls ? " " + cls : "")); c.go = []; return c; };
function head(c, k, t, sub) { const b = el("button", "open"), l = el("div"); l.append(el("h2", "", t), el("div", "sub", sub)); b.append(l); b.onclick = () => openInd(k); c.append(b); }
const wells = l => { const w = el("div", "wells"); for (const [a, b] of l) { const d = el("div"); d.append(el("span", "", a), el("b", "", b)); w.append(d); } return w; };

/* ---------- Courbes ---------- */
// Courbe douce qui ne dépasse jamais les vraies valeurs (interpolation monotone)
function smooth(p) {
  const n = p.length; if (n < 3) return p.map((a, i) => (i ? "L" : "M") + a[0].toFixed(1) + " " + a[1].toFixed(1)).join("");
  const s = [], m = []; for (let i = 0; i < n - 1; i++) s.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) { const a = s[i - 1] ?? s[0], b = s[i] ?? s[n - 2]; m.push(a * b <= 0 ? 0 : 2 * a * b / (a + b)); }
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) { const h = (p[i + 1][0] - p[i][0]) / 3; d += `C${(p[i][0] + h).toFixed(1)} ${(p[i][1] + m[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)} ${(p[i + 1][1] - m[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)} ${p[i + 1][1].toFixed(1)}`; }
  return d;
}
let uid = 0;
function trace(s, k, pts, x, y, base, w, join) { // trait, dégradé dessous, pointillé sur les mois jamais publiés
  const parts = [[]], gap = []; let hole = false;
  for (const p of pts) { if (p[1] == null) { hole = true; continue; } const q = [x(p[0]), y(p[1])]; if (hole && !join && parts.at(-1).length) { gap.push([parts.at(-1).at(-1), q]); parts.push([]); } hole = false; parts.at(-1).push(q); }
  const id = "g" + ++uid, g = sv("linearGradient", { id, x1: 0, x2: 0, y1: 0, y2: 1 }); g.append(sv("stop", { offset: 0, "stop-color": col(k), "stop-opacity": .24 }), sv("stop", { offset: 1, "stop-color": col(k), "stop-opacity": 0 })); s.append(g);
  const step = p => p.map((a, i) => i ? `H${a[0].toFixed(1)}V${a[1].toFixed(1)}` : `M${a[0].toFixed(1)} ${a[1].toFixed(1)}`).join(""), line = p => k === "fedhigh" ? step(p) : D.ind[k].freq === "d" ? p.map((a, i) => (i ? "L" : "M") + a[0].toFixed(1) + " " + a[1].toFixed(1)).join("") : smooth(p);
  const o = { fill: "none", stroke: col(k), "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" };
  const all = parts.flat(); if (base != null && all.length > 1) s.append(sv("path", { d: `${line(all)}L${all.at(-1)[0].toFixed(1)} ${base}L${all[0][0].toFixed(1)} ${base}Z`, fill: `url(#${id})` }));
  for (const p of parts) { if (p.length) s.append(sv("path", { ...o, d: line(p) })); }
  for (const [a, b] of gap) s.append(sv("path", { ...o, d: `M${a.map(v => v.toFixed(1)).join(" ")}L${b.map(v => v.toFixed(1)).join(" ")}`, "stroke-dasharray": "1 5" }));
}
function veil(s, W, H) { const id = "c" + ++uid, c = sv("clipPath", { id }), r = sv("rect", { x: -4, y: -8, width: W + 12, height: H + 16 }), g = sv("g", { "clip-path": `url(#${id})` }); c.append(r); s.append(c, g); return [g, t => run(t, x => r.setAttribute("width", (W + 12) * x))]; }
function mini(k) {
  const q = D.ind[k], pts = q.freq === "d" ? q.pts.filter(p => p[0] >= back(q.pts.at(-1)[0], k === "claims" ? 12 : 6)) : q.pts.slice(-24), v = pts.map(p => p[1]).filter(a => a != null), lo = Math.min(...v), hi = Math.max(...v), W = 140, H = 46;
  const t0 = ms(pts[0][0]), t1 = ms(pts.at(-1)[0]), x = d => 2 + (ms(d) - t0) / (t1 - t0 || 1) * (W - 8), y = a => hi === lo ? H / 2 : 5 + (hi - a) / (hi - lo) * (H - 14), s = sv("svg", { viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }); s.style.marginTop = "10px";
  const [g, play] = veil(s, W, H); trace(g, k, pts, x, y, H, 2.2, true); g.append(sv("circle", { cx: x(pts.at(-1)[0]), cy: y(v.at(-1)), r: 3.6, fill: col(k), stroke: "var(--paper)", "stroke-width": 1.5 })); return [s, () => play(1100)];
}
function plot(ks, names, H) { // plusieurs séries, une seule échelle, lecture au doigt, et une frise dessous pour remonter le temps
  const box = el("div"), keys = el("div", "keys"), when = el("span", "when"), well = el("div", "plot"), vals = {}, P = ks.map(k => D.ind[k].pts.map(p => [ms(p[0]), p[1], p[0]])), YEAR = 31557600e3; let play = () => {};
  ks.forEach((k, i) => { const s = el("span"), d = el("i"), b = el("b"); d.style.background = col(k); s.append(d, names[i] + " ", b); keys.append(s); vals[k] = b; }); keys.append(when);
  const W = Math.min(innerWidth, 640) - 36 - 32 - 8, R = 46, T = 8, B = 24, E = W - R - 6, end = ks.map(k => last(k)[0]).sort().at(-1), A = Math.min(...P.map(p => p[0][0])), Z = ms(end), of = n => [Math.max(A, ms(back(end, n * 12))), Z];
  let [a, b] = of(range), goal = [a, b], lo, hi, st, V = [], put = () => {}, raf = 0, t0 = 0;
  const fit = () => { // échelle qui contient la période visible, bords compris
    const v = P.flatMap(p => { const q = p.filter(x => x[1] != null), i = Math.max(0, q.findLastIndex(x => x[0] <= a)), j = q.findIndex(x => x[0] >= b); return q.slice(i, j < 0 ? undefined : j + 1).map(x => x[1]); });
    const raw = (Math.max(...v) - Math.min(...v) || 1) / 3, s = [.25, .5, 1, 2, 2.5, 5, 10].find(x => x >= raw * .999) || 20; return [Math.floor(Math.min(...v) / s) * s, Math.ceil(Math.max(...v) / s) * s, s]; };
  const draw = () => {
    const x = t => 3 + (t - a) / (b - a) * (E - 3), y = v => T + (hi - v) / (hi - lo || 1) * (H - T - B), s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": ks.map((k, i) => `${names[i]} ${main(k)}`).join(", ") });
    const tx = (X, Y, t, a) => { const e = sv("text", { x: X, y: Y, "text-anchor": a }); e.textContent = t; s.append(e); };
    for (let v = Math.ceil(lo / st - .02) * st; v <= hi + st / 50; v += st) { s.append(sv("line", { x1: 0, x2: W - R, y1: y(v), y2: y(v), stroke: "var(--rule)" })); tx(W - R + 6, y(v) + 4, (Math.abs(v) < st / 9 ? 0 : v).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " %", "start"); }
    const c = new Date(a), long = b - a > 1.4 * YEAR; c.setUTCDate(1); let px = -99; for (c.setUTCMonth(c.getUTCMonth() + 1); +c <= b; c.setUTCMonth(c.getUTCMonth() + 1)) { const m = c.getUTCMonth(), X = x(+c); if ((long ? m : m % 3) || X < 16 || X > W - R - 8 || X - px < 42) continue; px = X; tx(X, H - 6, long || !m ? c.getUTCFullYear() : c.toLocaleDateString("fr-FR", { month: "short" }), "middle"); }
    const [g, p] = veil(s, W - R - 7, H); play = p; V = [];
    ks.forEach((k, i) => { // un point connu de chaque côté, pour que la courbe traverse les bords
      const q = P[i], u = Math.max(0, q.findLastIndex(v => v[0] <= a && v[1] != null)), w = q.findIndex(v => v[0] >= b && v[1] != null), all = q.slice(u, w < 0 ? undefined : w + 1); trace(g, k, all, x, y, ks.length < 3 ? H - B : null, 2.4);
      const ok = all.filter(v => v[1] != null), inn = ok.filter(v => v[0] >= a - 1 && v[0] <= b + 1); V.push({ line: ok.map(v => [x(v[0]), y(v[1])]), pts: inn.length ? inn : ok.slice(-1) }); });
    const cur = sv("line", { y1: T, y2: H - B, stroke: "var(--soft)", opacity: 0 }), dots = ks.map(k => sv("circle", { r: 4.5, fill: col(k), stroke: "var(--paper)", "stroke-width": 2 })); g.append(cur, ...dots);
    const go = glisse(X => { cur.setAttribute("x1", X); cur.setAttribute("x2", X); dots.forEach((d, i) => { const l = V[i].line; d.setAttribute("cx", Math.max(l[0][0], Math.min(l.at(-1)[0], X))); d.setAttribute("cy", sur(l, X, ks[i] === "fedhigh")); }); });
    put = (t, now) => { // t : date touchée, ou null pour la dernière valeur visible
      let day = V[0].pts.at(-1)[2]; ks.forEach((k, i) => { const l = V[i].pts, p = t == null ? l.at(-1) : l.reduce((u, v) => Math.abs(v[0] - t) < Math.abs(u[0] - t) ? v : u); if (!i) day = p[2]; vals[k].textContent = p[2] === last(k)[0] ? main(k).replace(/^.* à /, "") : fmt(k, p[1]); });
      cur.setAttribute("opacity", t == null ? 0 : 1); go(t == null ? E : x(ms(day)), now); when.textContent = period(ks[0], day, false); };
    put(null, true); well.replaceChildren(s);
  };
  const tick = t => { // la période et l'échelle rejoignent leur but en douceur
    const k = calm.matches ? 1 : 1 - Math.exp(-Math.min(50, t - (t0 || t - 16)) / 75), near = (u, v, e) => Math.abs(u - v) < e ? v : u + (v - u) * k; t0 = t; a = near(a, goal[0], 4e7); b = near(b, goal[1], 4e7);
    const [l, h, s] = fit(); st = s; lo = near(lo, l, s / 200); hi = near(hi, h, s / 200); draw(); bar.show(a, b); raf = a === goal[0] && b === goal[1] && lo === l && hi === h || !box.isConnected ? 0 : requestAnimationFrame(tick); };
  const aim = (u, v, direct) => { goal = [u, v]; if (direct) { a = u; b = v; } api.span?.([1, 3, 5].find(n => Math.abs(v - u - (of(n)[1] - of(n)[0])) < 6e8)); if (!raf) { t0 = 0; raf = requestAnimationFrame(tick); } };
  const far = P[0].filter(p => p[1] != null), top = Math.max(...far.map(p => p[1])), low = Math.min(...far.map(p => p[1])), bar = frise(col(ks[0]), A, Z, far.map((p, i) => { const X = ((p[0] - A) / (Z - A) * 300).toFixed(1), Y = (2 + (top - p[1]) / (top - low || 1) * 20).toFixed(1); return !i ? `M${X} ${Y}` : ks[0] === "fedhigh" ? `H${X}V${Y}` : `L${X} ${Y}`; }).join(""), (u, v, direct) => { if (!store.get("frise")) { store.set("frise", "1"); document.querySelectorAll(".tip").forEach(t => t.hidden = true); } aim(u, v, direct); });
  const tip = el("div", "sub tip", "Déplace la fenêtre pour remonter le temps, étire ses bords pour zoomer."); tip.hidden = !!store.get("frise");
  const mv = e => { const r = well.firstChild.getBoundingClientRect(); put(a + ((e.clientX - r.left) * W / r.width - 3) / (E - 3) * (b - a)); };
  const two = ecart({ el: () => well.firstChild, W: () => W, band: [T, H - B], colors: ks.map(col), say: (m, n) => ks.map((k, i) => [names[i], delta(k, m.v[i], n.v[i]), col(k)]),
    at: X => { const t = a + (X - 3) / (E - 3) * (b - a), p = V.map(v => v.pts.reduce((u, w) => Math.abs(w[0] - t) < Math.abs(u[0] - t) ? w : u)), x = 3 + (p[0][0] - a) / (b - a) * (E - 3); return { x, d: quand(ks[0], p[0][2]), y: V.map((v, i) => sur(v.line, x, ks[i] === "fedhigh")), v: p.map(q => q[1]) }; } });
  doigt(well, 2500, two); well.addEventListener("pointerdown", mv); well.addEventListener("pointermove", mv); for (const n of ["pointerleave", "pointercancel"]) well.addEventListener(n, () => put(null));
  [lo, hi, st] = fit(); draw(); bar.show(a, b); box.append(keys, well, bar.e, tip);
  const api = { box, go: () => aim(...of(range)), play: () => play(1500) }; return api;
}
function bars(k, n, W, H, txt) {
  const p = D.ind[k].pts.slice(-n), v = p.map(a => a[1] ?? 0), hi = Math.max(...v, 0), lo = Math.min(...v, 0), B = txt ? 18 : 2, y = a => 3 + (hi - a) / (hi - lo || 1) * (H - B - 6), sw = W / n, bw = Math.min(20, sw * .62), s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${INFO[k][0]}, dernière valeur ${main(k)}.` }), all = [];
  p.forEach((a, i) => { const X = i * sw + (sw - bw) / 2; s.append(sv("rect", { x: X, y: 1, width: bw, height: H - B - 2, rx: Math.min(6, bw / 2), fill: "var(--well)" }));
    if (a[1] != null) { const up = a[1] >= 0, r = sv("rect", { x: X, y: Math.min(y(a[1]), y(0)), width: bw, height: Math.max(3, Math.abs(y(a[1]) - y(0))), rx: Math.min(5, bw / 2), fill: up ? col(k) : "var(--red)", class: "grow" }); r.style.transformOrigin = up ? "50% 100%" : "50% 0"; r.style.transitionDelay = i * 40 + "ms"; s.append(r); all.push(r); }
    if (txt) { const t = sv("text", { x: X + bw / 2, y: H - 3, "text-anchor": "middle" }); t.textContent = at(a[0], { month: "short" })[0].toUpperCase(); s.append(t); } });
  return [s, all, y, sw, p];
}
const grow = l => { if (still.matches) return () => {}; l.forEach(r => r.style.transform = "scaleY(0)"); return () => requestAnimationFrame(() => requestAnimationFrame(() => l.forEach(r => r.style.transform = "none"))); };

/* ---------- Cartes ---------- */
const nextOf = f => D.events.find(e => f(e) && new Date(e.t) > Date.now());
function cNext() {
  const e = nextOf(e => e.level === 3); if (!e) return; const c = card("", "button"), w = el("div", "wells count"), b = ["jours", "heures", "min", "s"].map(u => { const d = el("div"), n = el("b"); d.append(n, el("span", "", u)); w.append(d); return n; });
  c.append(el("div", "sub", "Prochain rendez-vous important"), el("h2", "", e.title), el("div", "sub", cap(new Date(e.t).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) + " à " + hour(e.t)), w); c.onclick = () => tab("agenda"); c.querySelector("h2").style.cssText = "font-size:21px;margin:2px 0";
  const tick = () => { const s = Math.max(0, Math.floor((new Date(e.t) - Date.now()) / 1000)); [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60].forEach((v, i) => { const t = i ? String(v).padStart(2, "0") : String(v); if (b[i].textContent !== t) b[i].textContent = t; }); };
  tick(); clearInterval(clock); clock = setInterval(() => { if (document.hidden || $("#ind").hidden) return; if (new Date(e.t) <= Date.now()) { sig = ""; drawInd(); } else tick(); }, 1000); return c;
}
function pickRange(g) {
  const p = el("div", "pick"), i = el("i"), set = r => { i.style.opacity = r ? 1 : 0; if (r) i.style.transform = `translateX(calc(${[1, 3, 5].indexOf(r)} * (100% + 4px)))`; p.querySelectorAll("button").forEach((b, n) => b.setAttribute("aria-pressed", [1, 3, 5][n] === r)); }; g.span = set;
  p.append(i); for (const y of [1, 3, 5]) { const b = el("button", "", y > 1 ? y + " ans" : "1 an"); b.onclick = () => { range = y; store.set("rgd", y); g.go(); }; p.append(b); } set(range); return p;
}
function cPrices() {
  const c = card(), n = el("div", "big"); head(c, "cpi", "Inflation", "Hausse des prix sur 1 an"); c.append(n); n.style.margin = "0 0 10px"; c.go.push(count(n, "cpi", last("cpi")[1], v => fmt("cpi", v)));
  const g = plot(["cpi", "corecpi"], ["Totale", "Sous-jacente"], 200); c.append(g.box, pickRange(g)); c.go.push(g.play);
  if (D.ind.cpi.pts.some(p => p[1] == null)) c.append(el("div", "sub", "En pointillé : mois jamais publiés.")); c.lastChild.style.marginTop = "10px"; return c;
}
function cGoal() {
  const c = card(), v = last("pce")[1], max = Math.max(6, Math.ceil(v)), A = f => (135 + 270 * f) * Math.PI / 180, P = (f, r) => [120 + r * Math.cos(A(f)), 116 + r * Math.sin(A(f))], arc = (f, r) => `M${P(0, r).join(" ")}A${r} ${r} 0 ${f > 2 / 3 ? 1 : 0} 1 ${P(f, r).join(" ")}`;
  head(c, "pce", "Objectif de la Fed", "Inflation PCE, à ramener à 2 %"); const s = sv("svg", { viewBox: "0 0 240 210", class: "ring", role: "img", "aria-label": `Inflation PCE ${fmt("pce", v)}, objectif 2 %.` }), g = sv("linearGradient", { id: "gr", x1: 0, x2: 1, y1: 0, y2: 0 });
  g.append(sv("stop", { offset: 0, "stop-color": "var(--teal)" }), sv("stop", { offset: .5, "stop-color": "var(--blue)" }), sv("stop", { offset: 1, "stop-color": "var(--violet)" }));
  const track = sv("path", { d: arc(1, 80), fill: "none", stroke: "var(--well)", "stroke-width": 15, "stroke-linecap": "round" }), fill = sv("path", { fill: "none", stroke: "url(#gr)", "stroke-width": 15, "stroke-linecap": "round" }), ticks = [];
  s.append(g, track, fill); for (let i = 0; i <= 48; i++) { const [a, b] = P(i / 48, 95), [d, e] = P(i / 48, 102), l = sv("line", { x1: a, y1: b, x2: d, y2: e, "stroke-width": 2, "stroke-linecap": "round" }); s.append(l); ticks.push(l); }
  const [ax, ay] = P(2 / max, 69), [bx, by] = P(2 / max, 107), [cx, cy] = P(2 / max, 114), mk = sv("text", { x: cx, y: cy, "text-anchor": "end" }), num = sv("text", { x: 120, y: 122, "text-anchor": "middle" }), cap1 = sv("text", { x: 120, y: 144, "text-anchor": "middle" });
  mk.textContent = "2 %"; mk.style.fontWeight = 600; num.style.cssText = "font:650 38px -apple-system,system-ui,sans-serif"; cap1.style.fill = "var(--soft)"; cap1.textContent = period("pce", last("pce")[0]); s.append(sv("line", { x1: ax, y1: ay, x2: bx, y2: by, stroke: "var(--ink)", "stroke-width": 3, "stroke-linecap": "round" }), mk, num, cap1);
  const set = f => { fill.setAttribute("d", arc(Math.max(.001, v / max * f), 80)); ticks.forEach((l, i) => l.setAttribute("stroke", i / 48 <= v / max * f ? "var(--violet)" : "var(--rule)")); }; set(1); num.textContent = fmt("pce", v);
  c.go.push(count(num, "pce", v, a => fmt("pce", a)), () => run(1300, set)); const o = past("pce", 3); c.append(s, wells([["Écart à 2 %", nf(v - 2, 1, true) + " pt"], ["Sous-jacente", fmt("corepce", last("corepce")[1])], ["Sur 3 mois", nf(v - o[1], 1, true) + " pt"]])); return c;
}
const ICO = { unrate: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5l5 5M21 5l-5 5", claims: "M6 3h9l4 4v14H6zM9 11h7M9 15h7", gdp: "M4 20h16M6 16v-4M11 16V8M16 16V4", eurusd: "M4 8h13l-3-3M20 16H7l3 3" };
function cTile(k, title, sub, d, u, n) {
  const c = card("half", "button"), h = el("div", "head"), i = el("span", "ico"), s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", stroke: col(k) }), r = +d.toFixed(n), p = el("span", "chg", r ? (r > 0 ? "▲ " : "▼ ") + nf(Math.abs(r), n) + u : "stable"), b = el("div", "big"); s.append(sv("path", { d: ICO[k] })); i.append(s); h.append(i, p);
  c.append(h, el("div", "t", title), b, el("div", "sub", sub)); c.go.push(count(b, k, last(k)[1], v => fmt(k, v)));
  if (k === "gdp") { const [q, all] = bars(k, 8, 140, 46); q.style.marginTop = "10px"; c.append(q); c.bars = all; } else { const [q, play] = mini(k); c.append(q); c.go.push(play); } c.onclick = () => openInd(k); return c;
}
function cHeat() {
  const c = card(), pts = D.ind.cpim.pts, m = new Map(pts), Y = +pts.at(-1)[0].slice(0, 4), read = el("div", "big"), sub = el("div", "sub"), g = el("div", "heat"), L = [[0, "teal", "baisse", .45], [.2, "teal", "0 à 0,2 %", 1], [.4, "blue", "0,2 à 0,4 %", 1], [.6, "pink", "0,4 à 0,6 %", 1], [99, "orange", "plus", 1]];
  head(c, "cpim", "Les prix, mois par mois", "Variation du CPI sur 1 mois"); g.append(el("span")); [..."JFMAMJJASOND"].forEach(a => g.append(el("span", "", a)));
  const put = (d, i) => { g.querySelector(".on")?.classList.remove("on"); i?.classList.add("on"); read.textContent = m.get(d) == null ? "Pas publié" : fmt("cpim", m.get(d)); sub.textContent = at(d, { month: "long", year: "numeric" }); };
  for (let y = Y - 4; y <= Y; y++) { g.append(el("span", "y", y)); for (let n = 1; n < 13; n++) { const d = `${y}-${String(n).padStart(2, "0")}-01`, i = el("i"), v = m.get(d); if (v != null) { const l = L.find(l => +v.toFixed(2) < l[0]) || L[4]; i.style.background = `var(--${l[1]})`; if (l[3] < 1) i.style.background = `color-mix(in srgb,var(--${l[1]}) 40%,var(--paper))`; } else if (m.has(d)) i.className = "no"; if (m.has(d)) i.dataset.d = d; i.style.transitionDelay = (n * 28 + (y - Y + 4) * 45) + "ms"; g.append(i); } }
  const mv = e => { const i = document.elementFromPoint(e.clientX, e.clientY); if (i?.dataset?.d) put(i.dataset.d, i); }; doigt(g); g.addEventListener("pointerdown", mv); g.addEventListener("pointermove", mv);
  const lev = el("div", "lev"); for (const l of L) { const s = el("span"), i = el("i"); i.style.background = l[3] < 1 ? `color-mix(in srgb,var(--${l[1]}) 40%,var(--paper))` : `var(--${l[1]})`; s.append(i, l[2]); lev.append(s); }
  const z = last("cpim")[0]; put(z, g.querySelector(`[data-d="${z}"]`)); sub.style.marginBottom = "12px"; c.append(read, sub, g, lev); return c;
}
function cJobs() {
  const c = card(), n = el("div", "big"), sub = el("div", "sub"), W = Math.min(innerWidth, 640) - 68, [s, all, , sw, p] = bars("payrolls", 12, W, 150, true), l = last("payrolls"); head(c, "payrolls", "Emplois créés", "Par mois, hors agriculture");
  const f = v => nf(Math.round(v) * 1000, 0, true), day = d => at(d, { month: "long", year: "numeric" }); sub.textContent = day(l[0]); sub.style.marginBottom = "12px"; c.go.push(count(n, "payrolls", l[1], f)); c.bars = all;
  const mv = e => { const r = s.getBoundingClientRect(), a = p[Math.max(0, Math.min(11, Math.floor((e.clientX - r.left) * W / r.width / sw)))]; if (a[1] != null) { n.textContent = f(a[1]); sub.textContent = day(a[0]); } }; doigt(s); s.addEventListener("pointerdown", mv); s.addEventListener("pointermove", mv);
  const k = known("payrolls"), mean = q => q.reduce((a, b) => a + b[1], 0) / q.length; c.append(n, sub, s, wells([["Moyenne 3 mois", f(mean(k.slice(-3)))], ["Moyenne 12 mois", f(mean(k.slice(-12)))]])); return c;
}
function cRates() {
  const c = card(); head(c, "fedhigh", "Taux d'intérêt", "Fed, et emprunts d'État américains"); const g = plot(["fedhigh", "us2y", "us10y"], ["Fed (max.)", "2 ans", "10 ans"], 190); c.append(g.box, pickRange(g)); c.go.push(g.play);
  const f = nextOf(e => e.kind === "fomc"), o = past("us10y", 1); c.append(wells([["Taux de la Fed", main("fedhigh")], ["10 ans, sur 1 mois", nf(last("us10y")[1] - o[1], 2, true) + " pt"]]), wells([["Écart 10 ans et 2 ans", nf(last("us10y")[1] - last("us2y")[1], 2, true) + " pt"], ["Prochaine décision", f ? new Date(f.t).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "n.c."]])); c.lastChild.style.marginTop = "10px"; return c;
}

/* ---------- Page ---------- */
const old = drawInd; // résumé « En bref » écrit par vue.js, repris tel quel
function brief() { const box = $("#ind"), keep = [...box.childNodes]; old(); const b = box.querySelector(".brief"); box.replaceChildren(...keep); if (b) { b.className = "card brief"; b.go = []; } return b; }
const play = c => { c.classList.remove("wait"); c.grown?.(); c.go.forEach(f => f()); };
drawInd = () => {
  const s = D.generated; if (s === sig && !replay && $("#ind").childElementCount) return; // rien de neuf : on ne bouge pas
  const first = replay, was = lastSig; lastSig = {}; sig = s; replay = false; if (first) shown = {};
  const diff = (k, m, pct) => { const a = last(k), o = past(k, m); return pct ? (a[1] / o[1] - 1) * 100 : a[1] - o[1]; }, pv = k => last(k)[1] - known(k).at(-2)[1], list = [];
  const add = (f, ...ks) => { try { const c = f(); if (!c) return; lastSig[f.name || ks[0]] = ks.map(k => known(k).slice(-2).join()).join("|"); c.moved = ks.length && was[f.name || ks[0]] !== lastSig[f.name || ks[0]]; list.push(c); } catch (e) { console.warn(e); } }; // une série manquante n'efface pas les autres cartes
  add(cNext); add(cPrices, "cpi", "corecpi"); add(cGoal, "pce", "corepce");
  add(() => cTile("unrate", "Chômage", at(last("unrate")[0], { month: "long" }), pv("unrate"), " pt", 1), "unrate"); add(() => cTile("claims", "Inscriptions au chômage", "semaine du " + dm(last("claims")[0]), pv("claims"), " k", 0), "claims");
  add(cHeat, "cpim"); add(cJobs, "payrolls"); add(() => cTile("gdp", "Croissance du PIB", period("gdp", last("gdp")[0]) + ", par an", pv("gdp"), " pt", 1), "gdp"); add(() => cTile("eurusd", "1 euro en dollars", "variation sur 1 mois", diff("eurusd", 1, true), " %", 1), "eurusd");
  add(cRates, "fedhigh", "us2y", "us10y"); add(brief);
  seen?.disconnect(); $("#ind").replaceChildren(...list); const live = first ? list : list.filter(c => c.moved); live.forEach(c => { if (c.bars) c.grown = grow(c.bars); });
  if (!first) live.forEach(c => c.classList.add("fresh"));
  if (still.matches || !("IntersectionObserver" in window)) { live.forEach(play); return; }
  if (first) list.forEach(c => c.classList.add("wait"));
  seen = new IntersectionObserver(l => l.filter(e => e.isIntersecting).forEach((e, i) => { seen.unobserve(e.target); setTimeout(play, i * 90, e.target); }), { threshold: .08 }); live.forEach(c => seen.observe(c));
};
const open1 = openInd; openInd = k => { $("#dlg").style.setProperty("--green", col(k)); open1(k); };
$("#dlg").addEventListener("close", () => $("#dlg").style.removeProperty("--green"));
const note1 = note; note = t => note1(/plus de 6 heures/.test(t) && Date.now() - new Date(D.generated) < 432e5 ? "" : t); // la collecte passe toutes les 4 à 7 heures
const tab2 = tab; tab = k => { const was = $("#ind").hidden; tab2(k); if (k === "ind" && was && D) { replay = true; drawInd(); } };
$("#refresh").addEventListener("click", () => { if (!$("#ind").hidden) { replay = true; scrollTo({ top: 0, behavior: "smooth" }); } });
setInterval(() => { if (!document.hidden && navigator.onLine) load(); }, 3e5);
setInterval(() => { if (D && !document.hidden && !loading) $("#when").textContent = "Données : " + ago(D.generated); }, 3e4);
let wide = innerWidth; addEventListener("resize", () => { if (innerWidth !== wide && D) { wide = innerWidth; sig = ""; drawInd(); } });
if (D) drawInd();
})();
