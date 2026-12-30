"use strict";
// Carte « Le marché est-il cher ? » : CAPE du S&P 500 depuis 1881, calculé par cape.py. Repère de long terme, absent de la prévision à 10 jours.
(() => {
let K = null, busy = false, eye = null, shown = false;
const day = (d, m = "short") => new Date(d + "-15T12:00:00Z").toLocaleDateString("fr-FR", { month: m, year: "numeric" }), when = d => +new Date(d + "-15T12:00:00Z"), x1 = v => nf(v, 1);
const word = r => r >= 90 ? "Très cher" : r >= 70 ? "Cher" : r >= 30 ? "Dans la moyenne" : "Bon marché";
document.head.append(Object.assign(document.createElement("style"), { textContent: `
.capec .top{display:flex;align-items:center;gap:12px;margin-bottom:2px}.capec p{margin:12px 0 0;font-size:14.5px;line-height:1.4}.capec p.sub{font-size:13px}
.capec .plot{margin-top:10px;padding:8px}.capec svg{display:block;width:100%;overflow:visible}.capec .wells+.wells{margin-top:10px}` }));

function chart(read) {
  const P = K.pts, W = Math.min(innerWidth, 640) - 84, H = 190, T = 16, B = 22, R = 24, A = when(P[0][0]), Z = when(P.at(-1)[0]), hi = 50;
  const x = t => 1 + (t - A) / (Z - A) * (W - R - 5), y = v => T + (hi - v) / hi * (H - T - B), pts = P.map(p => [x(when(p[0])), y(p[1])]);
  const s = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `CAPE de 1881 à aujourd'hui : ${x1(K.now)}, pour une moyenne de ${x1(K.avg)}.` }), id = "capeclip", cp = sv("clipPath", { id }), veil = sv("rect", { x: -4, y: -6, width: W + 8, height: H + 12 }), g = sv("g", { "clip-path": `url(#${id})` });
  const tx = (X, Y, t, a = "start", c = "var(--soft)") => { const e = sv("text", { x: X, y: Y, "text-anchor": a }); e.textContent = t; e.style.fill = c; s.append(e); return e; };
  cp.append(veil); s.append(cp);
  for (const v of [0, 10, 20, 30, 40]) { s.append(sv("line", { x1: 0, x2: W - R, y1: y(v), y2: y(v), stroke: "var(--rule)" })); tx(W, y(v) + 4, v, "end"); }
  for (const a of [1900, 1940, 1980, 2020]) tx(x(Date.UTC(a, 0)), H - 4, a, "middle");
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(""); s.append(g);
  g.append(sv("path", { d: d + `L${pts.at(-1)[0]} ${y(0)}L${pts[0][0]} ${y(0)}Z`, fill: "var(--violet)", "fill-opacity": .13 }), sv("path", { d, fill: "none", stroke: "var(--violet)", "stroke-width": 1.8, "stroke-linejoin": "round" }));
  s.append(sv("line", { x1: 0, x2: W - R, y1: y(K.avg), y2: y(K.avg), stroke: "var(--ink)", "stroke-width": 1.5, "stroke-dasharray": "5 4" }));
  for (const [q, t] of [["1929-09", "1929"], ["1999-12", "1999"]]) { const p = P.find(p => p[0] === q); if (p) tx(x(when(q)), y(p[1]) - 6, t, "middle", "var(--ink)").style.fontWeight = 600; }
  const bar = sv("line", { y1: T, y2: H - B, stroke: "var(--ink)", opacity: 0 }), dot = sv("circle", { r: 4.5, fill: "var(--violet)", stroke: "var(--paper)", "stroke-width": 2 }); s.append(bar, dot);
  const go = glisse(X => { bar.setAttribute("x1", X); bar.setAttribute("x2", X); dot.setAttribute("cx", X); dot.setAttribute("cy", sur(pts, X)); }), end = pts.length - 1;
  const near = X => { let a = 0, b = end; while (b - a > 1) { const m = a + b >> 1; if (pts[m][0] <= X) a = m; else b = m; } return X - pts[a][0] < pts[b][0] - X ? a : b; };
  const put = (i, on, now) => { bar.setAttribute("opacity", on ? .5 : 0); go(pts[i][0], now); read(P[i], on); }; put(end, false, true);
  const mv = e => { const r = s.getBoundingClientRect(); put(near((e.clientX - r.left) * W / r.width), true); }, off = () => put(end, false);
  doigt(s, 1500, ecart({ el: () => s, W: () => W, band: [T, H - B], colors: ["var(--violet)"], at: X => { const i = near(X); return { x: pts[i][0], d: day(P[i][0]), y: [pts[i][1]], v: P[i][1] }; }, say: (a, b) => [["CAPE", `${x1(a.v)} → ${x1(b.v)}`, "var(--violet)"], ["Écart", nf((b.v / a.v - 1) * 100, 0, true) + " %", "var(--violet)"]] }));
  s.addEventListener("pointerdown", mv); s.addEventListener("pointermove", e => { if (e.pressure > 0 || e.pointerType === "mouse") mv(e); }); s.addEventListener("pointerleave", off);
  const play = () => { if (calm.matches) return; let t0 = 0; dot.setAttribute("opacity", 0); const f = t => { t0 ||= t; const k = Math.min(1, (t - t0) / 1300); veil.setAttribute("width", (W + 8) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); else dot.setAttribute("opacity", 1); }; requestAnimationFrame(f); };
  return { s, play };
}

function card() {
  const c = el("div", "card capec"), b = el("button", "open"), l = el("div"), top = el("div", "top"), big = el("div", "big"), tag = el("span", "chg", word(K.rank)), sub = el("div", "sub"), box = el("div", "plot"), Q = K.prime;
  l.append(el("h2", "", "Le marché est-il cher ?"), el("div", "sub", "CAPE du S&P 500, depuis 1881")); b.append(l); b.onclick = sheet; top.append(big, tag);
  const g = chart((p, on) => { big.textContent = x1(on ? p[1] : K.now); sub.textContent = on ? day(p[0], "long") : `${day(K.d, "long")}, plus haut que ${K.rank} % des mois`; tag.style.visibility = on ? "hidden" : ""; }); box.append(g.s);
  const wells = a => { const w = el("div", "wells"); for (const [n, v] of a) { const d = el("div"); d.append(el("span", "", n), el("b", "", v)); w.append(d); } return w; }, max = K.pts.find(p => p[0] === K.top);
  c.append(b, top, sub, box, wells([["Moyenne (pointillé)", x1(K.avg)], [`Record, ${day(K.top)}`, max ? x1(max[1]) : "n.c."]]));
  if (Q) c.append(wells([["Prime sur les taux", nf(Q.now, 1, true) + " pt"], ["Prime moyenne", nf(Q.avg, 1, true) + " pt"]]));
  c.append(el("p", "", "Un CAPE élevé annonce souvent des gains plus faibles sur 10 ans. Il ne dit pas quand ça va baisser."), el("p", "sub", "Source : Robert Shiller. Mis à jour une fois par mois."));
  c.play = g.play; return c;
}

const row = (...a) => `<mrow>${a.join("")}</mrow>`, mt = t => `<mtext>${t}</mtext>`, mo = t => `<mo>${t}</mo>`, frac = (a, b) => `<mfrac>${a}${b}</mfrac>`;
function sheet() {
  const b = $("#sheet"), bar = el("div", "bar"), x = el("button", "", "Fermer"), box = el("div", "calc"), Q = K.prime, F = K.after; x.onclick = () => $("#dlg").close(); bar.append(el("h2", "", "Le marché est-il cher ?"), x);
  const h = t => box.append(el("h3", "", t)), p = t => box.append(el("p", "", t)), now = t => box.append(el("p", "now", t));
  const f = m => { const e = el("div", "fx"); e.tabIndex = 0; e.setAttribute("role", "group"); e.setAttribute("aria-label", "Formule"); e.innerHTML = `<math display="block">${m}</math>`; box.append(e); };
  const dl = a => { const e = el("dl"); e.innerHTML = a.map(([m, t]) => `<dt><math>${m}</math></dt><dd>${t}</dd>`).join(""); box.append(e); }, E10 = `<msub><mover accent="true"><mi>E</mi><mo stretchy="false">¯</mo></mover><mn>10</mn></msub>`;
  p("Le CAPE, ou ratio de Shiller, compare le prix du S&P 500 aux bénéfices des entreprises. On prend la moyenne sur 10 ans, corrigée de l'inflation, pour effacer les bonnes et les mauvaises années.");
  f(row(mt("CAPE"), mo("="), frac("<mi>P</mi>", E10))); dl([["<mi>P</mi>", "le prix du S&amp;P 500, inflation déduite"], [E10, "le bénéfice moyen des 10 dernières années, inflation déduite"]]);
  now(`Aujourd'hui : on paie ${x1(K.now)} fois ces bénéfices, contre ${x1(K.avg)} fois en moyenne depuis 1881.`);
  if (Q) {
    h("Et par rapport aux taux ?");
    p("Le CAPE seul ignore les taux. La prime compare ce que rapportent les bénéfices à ce que rapporte l'emprunt d'État à 10 ans, une fois l'inflation retirée.");
    f(row(mt("prime"), mo("="), frac("<mn>1</mn>", mt("CAPE")), mo("−"), `<mo stretchy="false">(</mo>`, "<mi>r</mi>", mo("−"), "<mi>π</mi>", `<mo stretchy="false">)</mo>`)); dl([["<mi>r</mi>", "le taux américain à 10 ans"], ["<mi>π</mi>", "l'inflation par an, sur les 10 dernières années"]]);
    now(`${day(Q.d, "long")} : ${x1(Q.yield)} % − (${x1(Q.rate)} % − ${x1(Q.infl)} %) ≈ ${nf(Q.now, 1, true)} pt, contre ${nf(Q.avg, 1, true)} pt en moyenne.`);
    p("Plus la prime est basse, moins les actions paient le risque pris par rapport aux obligations.");
  }
  if (F) {
    h("Ce qui a suivi");
    p(`Quand le CAPE dépassait ${F.lim}, le S&P 500 a ensuite rapporté ${x1(F.med)} % par an sur 10 ans (médiane, inflation déduite, dividendes compris), contre ${x1(F.all)} % sur tout l'historique.`);
    now(`Mais l'écart est énorme : de ${nf(F.lo, 1, true)} % à ${nf(F.hi, 1, true)} % par an selon le mois de départ.`);
    p("Ces mois se suivent et viennent de quelques périodes seulement. C'est une tendance, pas une règle.");
  }
  h("À retenir"); p("Le CAPE donne une idée du rendement à attendre sur 10 ans. Il peut rester élevé pendant des années : ce n'est pas un signal pour acheter ou vendre, et la prévision à 10 jours ne s'en sert pas.");
  p("Source : Robert Shiller, shillerdata.com. Calculs de la prime et des rendements faits par l'appli.");
  b.replaceChildren(bar, box); $("#dlg").showModal(); b.parentNode.scrollTop = 0;
}

// La carte se place avant « En bref » et revient à chaque fois que l'onglet est redessiné
function place() {
  const box = $("#ind"); if (!K || !box.childElementCount || box.querySelector(".capec")) return;
  let c; try { c = card(); } catch (e) { console.warn(e); return; }
  const b = box.querySelector(".brief"); b ? b.before(c) : box.append(c); eye?.disconnect(); if (calm.matches || !("IntersectionObserver" in window)) return;
  if (!shown) c.classList.add("wait");
  eye = new IntersectionObserver(l => { if (!l.some(e => e.isIntersecting)) return; eye.disconnect(); shown = true; c.classList.remove("wait"); c.play(); }, { threshold: .08 }); eye.observe(c);
}
const d0 = drawInd; drawInd = () => { d0(); place(); };
async function pull() {
  if (busy) return; busy = true;
  try { const r = await fetch("cape.json?t=" + Date.now(), { cache: "no-store" }), j = r.ok ? await r.json() : null; if (j?.pts?.length && j.t !== K?.t) { K = j; $("#ind .capec")?.remove(); place(); } } catch {} // sans CAPE, le reste de l'appli marche
  busy = false;
}
$("#refresh").addEventListener("click", pull); document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
pull();
})();
