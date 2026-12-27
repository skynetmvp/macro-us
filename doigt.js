"use strict";
// Gestes communs à tous les graphiques : glisser de côté lit la courbe, glisser vers le haut ou le bas fait défiler la page.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
document.head.append(Object.assign(document.createElement("style"), { textContent: `
.touch{touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.brush{position:relative;height:50px;margin-top:10px;border-radius:12px;background:var(--well);box-shadow:inset 2px 2px 5px var(--lo),inset -2px -2px 5px var(--hi);cursor:grab}
.brush svg{position:absolute;left:0;top:7px;width:100%;height:24px;overflow:visible}.brush path{vector-effect:non-scaling-stroke}
.brush span{position:absolute;bottom:2px;font-size:11px;line-height:14px;color:var(--soft);transform:translateX(-50%)}
.brush u{position:absolute;top:0;bottom:0;background:var(--paper);opacity:.62}.brush u:first-of-type{left:0;border-radius:12px 0 0 12px}.brush u:last-of-type{right:0;border-radius:0 12px 12px 0}
.brush .win{position:absolute;top:0;bottom:0;border-radius:12px;border:2px solid var(--c);transition:box-shadow .25s}.brush.on .win{box-shadow:0 0 0 4px color-mix(in srgb,var(--c) 26%,transparent)}
.brush .win::before,.brush .win::after{content:"";position:absolute;top:calc(50% - 9px);width:4px;height:18px;border-radius:2px;background:var(--c)}.brush .win::before{left:3px}.brush .win::after{right:3px}
.card .sub.tip{margin-top:8px}
.duo{position:absolute;inset:0;pointer-events:none;z-index:3;opacity:0;transition:opacity .2s}.duo.on{opacity:1}
.duo .band{position:absolute;border:solid var(--ink);border-width:0 1.5px;background:color-mix(in srgb,var(--ink) 9%,transparent)}.duo i{position:absolute;width:11px;height:11px;margin:-5.5px;border-radius:50%;border:2px solid var(--paper);background:var(--c)}
.duo.mv .band,.duo.mv>i{transition:left .09s linear,width .09s linear,top .09s linear}
.duo .bub{position:absolute;width:max-content;padding:8px 13px 9px;border-radius:14px;background:var(--sheet);color:var(--ink);box-shadow:0 0 0 1px var(--rule),0 6px 18px var(--lo);font-size:14px;line-height:1.35;font-variant-numeric:tabular-nums;transform:translateY(-100%)}
.duo .bub small{display:block;font-size:12.5px;color:var(--soft)}.duo .bub p{display:flex;justify-content:space-between;align-items:baseline;gap:14px;margin:2px 0 0!important;white-space:nowrap}.duo .bub b{font-weight:650;font-size:16px}.duo .bub p span::before{content:"";display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--c);margin-right:6px}
@media(prefers-reduced-motion:reduce){.duo.mv .band,.duo.mv>i{transition:none}}` }));

// Deux doigts : duo, fait par ecart(), montre la différence entre les deux dates touchées.
// Le doigt : on attend de savoir s'il lit le graphique ou s'il fait défiler la page. keep : temps pendant lequel la valeur lue reste affichée.
function doigt(e, keep = 0, duo) {
  let x = 0, y = 0, on = 0, hold = 0, away = 0, gone = 0, ids = []; e.classList.add("touch"); // on : 0 rien, 1 on hésite, 2 lecture, 3 la page défile, 4 deux doigts, 5 un des deux est levé
  for (const k of ["pointerdown", "pointermove", "pointerup", "pointerleave", "pointercancel", "pointerout"]) e.addEventListener(k, v => { if (v.isTrusted && v.pointerType === "touch") v.stopImmediatePropagation(); }, true);
  const send = k => e.dispatchEvent(new PointerEvent(k, { clientX: x, clientY: y, pointerType: "touch", pressure: .5, bubbles: true }));
  const start = () => { clearTimeout(hold); on = 2; send("pointerdown"); };
  const stop = tap => { clearTimeout(hold); if (on === 1 && tap) start(); if (on === 2) { send("pointerup"); away = setTimeout(send, keep, "pointerleave"); } on = 0; };
  const both = v => { const p = ids.map(i => [...v.touches].find(t => t.identifier === i)); if (p[0] && p[1]) duo.on(p.map(t => t.clientX)); };
  e.addEventListener("touchstart", v => {
    clearTimeout(away); clearTimeout(gone);
    if (duo && v.touches.length === 2 && on !== 3 && [...v.touches].every(t => e.contains(t.target))) {
      if (v.cancelable) v.preventDefault(); if (!on) { x = v.touches[0].clientX; y = v.touches[0].clientY; }
      if (on < 4) { if (on !== 2) start(); send("pointerup"); send("pointerleave"); } // la lecture à un doigt s'efface
      on = 4; ids = [...v.touches].map(t => t.identifier); return both(v);
    }
    if (v.touches.length > 1) return on < 4 && stop(); duo?.off(); x = v.touches[0].clientX; y = v.touches[0].clientY; on = 1; clearTimeout(hold); hold = setTimeout(start, 160);
  }, { passive: !duo });
  e.addEventListener("touchmove", v => {
    if (on > 3) { if (v.cancelable) v.preventDefault(); if (on === 4) both(v); return; }
    const t = v.touches[0], a = Math.abs(t.clientX - x), b = Math.abs(t.clientY - y);
    if (on === 1) { if (b > 6 && b > a) { on = 3; clearTimeout(hold); } else { if (a >= b && v.cancelable) v.preventDefault(); if (a > 4) start(); } }
    if (on === 2) { if (v.cancelable) v.preventDefault(); x = t.clientX; y = t.clientY; send("pointermove"); }
  }, { passive: false });
  e.addEventListener("touchend", v => { if (on < 4) return stop(true); on = v.touches.length ? 5 : 0; if (!on) gone = setTimeout(duo.off, 3500); });
  e.addEventListener("touchcancel", () => { if (on < 4) return stop(); on = 0; duo.off(); });
  if (duo) e.addEventListener("gesturestart", v => v.preventDefault()); // Safari : pas de zoom de la page
}
// L'écart entre deux dates. o : el() le dessin, W() sa largeur interne, band [haut, bas], at(X) le point le plus proche { x, d, y: [], … }, colors, say(a, b) les lignes [nom, écart, couleur].
function ecart(o) {
  const l = el("div", "duo"), band = el("div", "band"), bub = el("div", "bub"), dots = [0, 1].flatMap(() => o.colors.map(c => { const i = el("i"); i.style.setProperty("--c", c); return i; })); l.append(band, ...dots, bub); let key = "";
  return {
    on(p) {
      const s = o.el(), box = s.parentNode; if (l.parentNode !== box) { box.style.position = "relative"; box.append(l); }
      const r = s.getBoundingClientRect(), q = box.getBoundingClientRect(), k = r.width / o.W(), L = r.left - q.left, T = r.top - q.top, [a, b] = p.map(v => (v - r.left) / k).sort((u, v) => u - v).map(o.at), id = a.x + "/" + b.x; if (id === key) return; key = id;
      band.style.cssText = `left:${L + a.x * k}px;width:${(b.x - a.x) * k}px;top:${T + o.band[0] * k}px;height:${(o.band[1] - o.band[0]) * k}px`;
      [a, b].forEach((m, n) => m.y.forEach((y, i) => { const e = dots[n * o.colors.length + i]; e.style.left = L + m.x * k + "px"; e.style.top = T + y * k + "px"; }));
      bub.replaceChildren(el("small", "", a.x === b.x ? "Écarte les doigts" : `${a.d} → ${b.d}`), ...o.say(a, b).map(([n, t, c]) => { const e = el("p"); e.style.setProperty("--c", c); e.append(el("span", "", n), el("b", "", t)); return e; }));
      bub.style.top = T - 5 + "px"; bub.style.left = Math.max(0, Math.min(q.width - bub.offsetWidth, L + (a.x + b.x) / 2 * k - bub.offsetWidth / 2)) + "px";
      if (!l.classList.contains("on")) { l.classList.add("on"); requestAnimationFrame(() => l.classList.add("mv")); }
    },
    off() { key = ""; l.classList.remove("on", "mv"); }
  };
}
// Écart d'un indicateur : en points s'il est déjà en %, sinon en % (et en valeur). Calculé sur les chiffres affichés.
const delta = (k, a, b) => { const i = D.ind[k], r = v => +v.toFixed(i.dec), d = r(b) - r(a); if (i.unit === "%") return nf(d, i.dec, true) + " pt"; const v = nf(d, i.dec, true) + U[i.unit]; return k === "payrolls" || !r(a) ? v : `${nf((r(b) / r(a) - 1) * 100, 1, true)} % (${v})`; };
const quand = (k, d) => D.ind[k].freq === "d" ? new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : period(k, d, false);
// Le curseur glisse vers sa cible au lieu de sauter d'un point à l'autre
function glisse(apply) {
  let x = null, to = 0, raf = 0, t0 = 0;
  const step = t => { const k = 1 - Math.exp(-Math.min(50, t - (t0 || t - 16)) / 38); t0 = t; x += (to - x) * k; if (Math.abs(to - x) < .15) x = to; apply(x); raf = x === to ? 0 : requestAnimationFrame(step); };
  return (v, now) => { to = v; if (x === null || now || calm.matches) { cancelAnimationFrame(raf); raf = 0; x = v; apply(x); } else if (!raf && x !== to) { t0 = 0; raf = requestAnimationFrame(step); } };
}
// Hauteur d'une ligne brisée [[x, y]…] à l'abscisse X ; marche d'escalier si step
function sur(p, X, step) {
  if (X <= p[0][0]) return p[0][1]; let a = 0, b = p.length - 1; if (X >= p[b][0]) return p[b][1];
  while (b - a > 1) { const m = a + b >> 1; if (p[m][0] <= X) a = m; else b = m; }
  return step ? p[a][1] : p[a][1] + (p[b][1] - p[a][1]) * (X - p[a][0]) / (p[b][0] - p[a][0] || 1);
}
// La frise sous un graphique : toute l'histoire, et une fenêtre qu'on déplace ou qu'on étire. set(a, b, direct) reçoit des dates en millisecondes.
function frise(color, A, B, d, set) {
  const DAY = 864e5, MIN = 182 * DAY, e = el("div", "brush"), s = sv("svg", { viewBox: "0 0 300 24", preserveAspectRatio: "none", "aria-hidden": "true" }), l = el("u"), r = el("u"), w = el("div", "win"), pc = t => (t - A) / (B - A) * 100; let a = A, b = B, g = null;
  e.style.setProperty("--c", color); s.append(sv("path", { d, fill: "none", stroke: color, "stroke-width": 1.6, "stroke-linejoin": "round" })); e.append(s);
  for (let y = new Date(A).getUTCFullYear() + 1; Date.UTC(y, 0) < B; y++) { const p = pc(Date.UTC(y, 0)); if (p < 5 || p > 95) continue; const n = el("span", "", y); n.style.left = p + "%"; e.append(n); }
  e.append(l, r, w); w.tabIndex = 0; w.setAttribute("role", "slider"); w.setAttribute("aria-label", "Période affichée"); w.setAttribute("aria-valuemin", 0); w.setAttribute("aria-valuemax", 100);
  const m = t => new Date(t).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }), show = (x, y) => { a = x; b = y; l.style.width = w.style.left = pc(a) + "%"; r.style.width = w.style.right = 100 - pc(b) + "%"; w.setAttribute("aria-valuenow", Math.round(pc(a))); w.setAttribute("aria-valuetext", m(a) + " à " + m(b)); };
  const slide = (x, len, direct) => { x = Math.max(A, Math.min(B - len, x)); set(x, x + len, direct); };
  e.addEventListener("pointerdown", v => {
    const q = e.getBoundingClientRect(), X = v.clientX - q.left, L = pc(a) / 100 * q.width, R = pc(b) / 100 * q.width, by = Math.min(20, (R - L) * .25); e.classList.add("on"); if (v.isTrusted) e.setPointerCapture(v.pointerId);
    const nl = Math.abs(X - L), nr = Math.abs(X - R), edge = X > L - 26 && X < L + by && nl <= nr ? "a" : X < R + 26 && X > R - by ? "b" : "";
    g = { x: v.clientX, u: (B - A) / q.width, a, b, how: edge || "m" };
    if (!edge && (X < L || X > R)) { const len = b - a, c = Math.max(A, Math.min(B - len, A + X * g.u - len / 2)); g.a = c; g.b = c + len; slide(c, len); } // un appui à côté amène la fenêtre sous le doigt
  });
  e.addEventListener("pointermove", v => { if (!g) return; const k = (v.clientX - g.x) * g.u; if (!k) return; if (g.how === "m") slide(g.a + k, g.b - g.a, true); else if (g.how === "a") set(Math.max(A, Math.min(g.b - MIN, g.a + k)), g.b, true); else set(g.a, Math.min(B, Math.max(g.a + MIN, g.b + k)), true); });
  for (const k of ["pointerup", "pointercancel"]) e.addEventListener(k, () => { g = null; e.classList.remove("on"); });
  w.addEventListener("keydown", v => { const k = { ArrowLeft: -1, ArrowRight: 1 }[v.key]; if (!k) return; v.preventDefault(); slide(a + k * 30.4 * DAY, b - a); });
  doigt(e); return { e, show };
}
