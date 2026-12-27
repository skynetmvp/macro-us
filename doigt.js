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
.card .sub.tip{margin-top:8px}` }));

// Le doigt : on attend de savoir s'il lit le graphique ou s'il fait défiler la page. keep : temps pendant lequel la valeur lue reste affichée.
function doigt(e, keep = 0) {
  let x = 0, y = 0, on = 0, hold = 0, away = 0; e.classList.add("touch"); // on : 0 rien, 1 on hésite, 2 lecture, 3 la page défile
  for (const k of ["pointerdown", "pointermove", "pointerup", "pointerleave", "pointercancel", "pointerout"]) e.addEventListener(k, v => { if (v.isTrusted && v.pointerType === "touch") v.stopImmediatePropagation(); }, true);
  const send = k => e.dispatchEvent(new PointerEvent(k, { clientX: x, clientY: y, pointerType: "touch", pressure: .5, bubbles: true }));
  const start = () => { clearTimeout(hold); on = 2; send("pointerdown"); };
  const stop = tap => { clearTimeout(hold); if (on === 1 && tap) start(); if (on === 2) { send("pointerup"); away = setTimeout(send, keep, "pointerleave"); } on = 0; };
  e.addEventListener("touchstart", v => { clearTimeout(away); if (v.touches.length > 1) return stop(); x = v.touches[0].clientX; y = v.touches[0].clientY; on = 1; clearTimeout(hold); hold = setTimeout(start, 160); }, { passive: true });
  e.addEventListener("touchmove", v => {
    const t = v.touches[0], a = Math.abs(t.clientX - x), b = Math.abs(t.clientY - y);
    if (on === 1) { if (b > 6 && b > a) { on = 3; clearTimeout(hold); } else { if (a >= b && v.cancelable) v.preventDefault(); if (a > 4) start(); } }
    if (on === 2) { if (v.cancelable) v.preventDefault(); x = t.clientX; y = t.clientY; send("pointermove"); }
  }, { passive: false });
  e.addEventListener("touchend", () => stop(true)); e.addEventListener("touchcancel", () => stop());
}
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
