"use strict";
// Onglet Prévision : fourchette du S&P 500 sur 10 séances. Les montants du PEA sont lus et convertis sur le téléphone.
(() => {
const NAME = { cpi: ["CPI", "Inflation CPI", "les jours de CPI"], jobs: ["Emploi", "Rapport sur l'emploi", "les jours du rapport sur l'emploi"], fomc: ["Fed", "Décision de la Fed", "les jours de décision de la Fed"] };
let P = null, failed = false, pick = null;
const at = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", o), long = d => at(d, { day: "numeric", month: "long" }), short = d => at(d, { day: "numeric", month: "short" });
const pc = (v, d = 1) => nf(v, d, true) + " %", of = v => nf(v * 100, 0) + " %", eu = v => nf(v, 0, true) + " €";
const kv = (a, b, sub) => { const r = el("div", "kv"), l = el("span", "", a); if (sub) l.append(el("small", "", sub)); r.append(l, el("span", "", b)); return r; };

TABS.prev = "Prévision";
const sec = el("section"); sec.id = "prev"; sec.hidden = true; $("#news").before(sec);
document.head.append(Object.assign(document.createElement("style"), { textContent: `
nav button{font-size:11.5px;letter-spacing:-.01em}
#prev h2{margin-top:30px}#prev p{margin:8px 0}#prev .lead{padding:20px 0 2px}#prev .lead .num{font-size:42px;line-height:1.08;font-weight:500;letter-spacing:-.02em}#prev .lead p{color:var(--soft);font-size:16px;margin:6px 0 0}
.fan{margin-top:18px;touch-action:pan-y}.fan .ax{fill:var(--soft)}
.pickd{display:flex;justify-content:space-between;gap:12px;align-items:baseline;border-top:1px solid var(--rule);padding:10px 0 0;font-size:15px}.pickd b{font-weight:600}.pickd span:last-child{font-variant-numeric:tabular-nums;white-space:nowrap}
.leg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--soft);margin:8px 0 0}.leg i{display:inline-block;width:14px;height:14px;border-radius:3px;margin-right:6px;vertical-align:-2px;background:var(--green)}
.yr{display:grid;grid-template-columns:44px 1fr 46px;gap:10px;align-items:center;font-size:14px;padding:5px 0;font-variant-numeric:tabular-nums}.yr>span:last-child{text-align:right}
.yr div{position:relative;height:10px;background:var(--rule);border-radius:5px}.yr i{display:block;height:100%;background:var(--green);border-radius:5px}.yr div::after{content:"";position:absolute;left:80%;top:-4px;bottom:-4px;border-left:2px solid var(--ink)}
#prev .kv>span:first-child{min-width:0}#prev .small{font-size:14px;color:var(--soft)}` }));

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
  const put = (i, on) => { cur.setAttribute("x1", x(i)); cur.setAttribute("x2", x(i)); cur.setAttribute("opacity", on ? .6 : 0); dot.setAttribute("cx", x(i)); dot.setAttribute("cy", y(pts[i].q[4])); show(pts[i]); };
  s.append(cur, dot); put(pick ?? n, pick != null);
  const mv = e => { const r = s.getBoundingClientRect(), i = Math.round(((e.clientX - r.left) * W / r.width - 5) / (W - R - 12) * n); pick = Math.max(1, Math.min(n, i)); put(pick, true); };
  s.addEventListener("pointerdown", mv); s.addEventListener("pointermove", e => { if (e.pressure > 0 || e.pointerType === "mouse") mv(e); });
  return s;
}

/* ---------- Ton ETF, lu sur le téléphone ---------- */
function etf() {
  let S; try { S = JSON.parse(store.get("dca") || "{}"); } catch { return null; }
  const tx = S.tx || [], a = S.plan?.name || tx.find(t => t.t === "buy")?.a; if (!a) return null;
  const q = tx.reduce((s, t) => s + (t.a !== a ? 0 : t.t === "buy" ? t.q : t.t === "sell" ? -t.q : 0), 0);
  const px = [...tx.filter(t => t.a === a && t.px).map(t => ({ d: t.d, v: t.px })), ...(S.px?.[a] || [])].sort((x, y) => x.d < y.d ? -1 : 1).at(-1);
  return q > 0 && px ? { v: q * px.v, d: px.d, hedge: !!S.plan?.hedge } : null;
}

function method() {
  const b = $("#sheet"), bar = el("div", "bar"), x = el("button", "", "Fermer"); x.onclick = () => $("#dlg").close(); bar.append(el("h2", "", "La méthode"), x); b.replaceChildren(bar);
  const t = P.test, g = t.gain;
  for (const [h, p] of [
    ["1. L'agitation récente", "Un modèle GJR-GARCH mesure la nervosité du marché séance après séance. Une baisse l'augmente plus qu'une hausse, comme dans la réalité."],
    ["2. L'avis des options", "Les VIX à 9 jours et à 30 jours donnent l'agitation que le marché paie pour les prochaines semaines. Le modèle fait la moyenne des deux avis."],
    ["3. Le calendrier", "Les jours de CPI, d'emploi et de Fed comptent plus que les autres, selon ce qu'on a mesuré depuis 2017."],
    ["4. 60 000 scénarios", "L'ordinateur rejoue de vrais chocs passés, krachs compris, à l'échelle de l'agitation actuelle. L'éventail résume tous ces trajets."],
    ["Le contrôle", `Le modèle a été rejoué sur ${nf(t.n, 0)} dates depuis ${at(t.from, { month: "long", year: "numeric" })}, avec seulement ce qu'on savait à chaque date. Il est ${nf(g.complet * 100, 0)} % plus précis qu'une fourchette tirée du simple historique. Le mélange fait mieux que chaque avis pris seul (${nf(g.garch_seul * 100, 0)} % et ${nf(g.options_seules * 100, 0)} %). Les prévisions se chevauchent : il y a environ ${nf(t.n / 10, 0)} périodes vraiment distinctes.`],
    ["Ses limites", "Il ne voit pas venir une guerre, une faillite ou un krach soudain. Il donne une fourchette, pas une direction. Les modèles de BlackRock et des hedge funds sont secrets : celui-ci utilise des méthodes publiées de la même famille."],
  ]) b.append(el("h2", "", h), el("p", "", p));
  b.querySelectorAll("h2").forEach((e, i) => { if (i) { e.style.fontSize = "18px"; e.style.marginTop = "18px"; } });
  b.append(el("p", "meta", "Calculé à partir des données du Cboe, du Trésor américain, de la Fed de New York et du BLS.")); $("#dlg").showModal(); b.parentNode.scrollTop = 0;
}

/* ---------- Page ---------- */
function draw() {
  if (!P) { const e = el("div", "empty"); e.append(el("h2", "", failed ? "Prévision indisponible" : "Chargement"), el("p", "", failed ? "Touche « Actualiser » pour réessayer." : "Un instant.")); sec.replaceChildren(e); return; }
  const end = P.days.at(-1), q = end.q, t = P.test, v = P.vol, out = [];
  const lead = el("div", "lead"); lead.append(el("div", "num", `${pc(q[2])} à ${pc(q[6])}`), el("p", "", `Où le S&P 500 devrait finir le ${long(end.d)}, dans 8 cas sur 10. Départ : clôture du ${long(P.ref)}.`)); out.push(lead);
  const age = (Date.now() - new Date(P.ref + "T21:00:00Z")) / 864e5; if (age > 5) out.push(el("p", "small", "Cette prévision est ancienne : les nouveaux cours n'ont pas encore été reçus."));

  const info = el("div", "pickd"), box = el("div"); box.append(fan(p => { info.replaceChildren(el("b", "", at(p.d, { weekday: "short", day: "numeric", month: "short" })), el("span", "", `${pc(p.q[2])} à ${pc(p.q[6])}, milieu ${pc(p.q[4])}`)); }), info);
  const leg = el("div", "leg"); for (const [o, n] of [[.6, "5 cas sur 10"], [.36, "8 sur 10"], [.14, "19 sur 20"]]) { const s = el("span"), i = el("i"); i.style.opacity = o; s.append(i, n); leg.append(s); } box.append(leg, el("p", "small", "Touche le graphe pour lire chaque jour.")); out.push(box);

  out.push(el("h2", "", `D'ici le ${long(end.d)}`),
    kv("Finir plus haut", of(P.up), `Fréquence habituelle : ${of(t.up)}`),
    kv("Clôturer sous -3 % en chemin", of(P.touch[3])), kv("Clôturer sous -5 % en chemin", P.touch[5] < .01 ? "moins de 1 %" : of(P.touch[5])),
    kv("Si ça tourne vraiment mal", pc(P.es), "Moyenne des 5 % de scénarios les pires"));

  const e = etf(); out.push(el("h2", "", "Sur ton ETF"));
  if (e) out.push(kv("Variation probable", `${eu(e.v * q[2] / 100)} à ${eu(e.v * q[6] / 100)}`, `8 cas sur 10, pour ${nf(e.v, 0)} € au cours du ${short(e.d)}`), el("p", "small", e.hedge ? "Ordre de grandeur : ton ETF suit le S&P 500 en étant couvert contre le dollar." : "Ordre de grandeur, sans compter les mouvements de l'euro face au dollar."));
  else out.push(el("p", "small", "Importe ton fichier dans l'onglet Portefeuille pour voir la fourchette en euros."));
  const lab = el("label", "f", "Voir la fourchette en points"), inp = el("input"), res = el("p"); inp.inputMode = "decimal"; inp.autocomplete = "off"; inp.placeholder = `Niveau du S&P 500 le ${short(P.ref)}`;
  const calc = () => { const s = inp.value.replace(/[\s ]/g, ""), n = Number(/,\d{3}(\D|$)/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".")); store.set("spx", JSON.stringify({ d: P.ref, v: inp.value })); res.textContent = n > 500 && n < 1e5 ? `Entre ${nf(n * (1 + q[2] / 100), 0)} et ${nf(n * (1 + q[6] / 100), 0)} points, milieu ${nf(n * (1 + q[4] / 100), 0)}.` : ""; };
  try { const s = JSON.parse(store.get("spx") || "{}"); if (s.d === P.ref) inp.value = s.v; } catch {} inp.oninput = calc; if (inp.value) calc(); lab.append(inp); out.push(lab, res);

  const r = v.now / v.usual, mood = r < .85 ? "Plus calme que d'habitude" : r > 1.15 ? "Plus nerveux que d'habitude" : "Proche de la normale";
  out.push(el("h2", "", "Ce qui fait la fourchette"), kv("Agitation attendue", nf(v.now, 1) + " %", `${mood} (${nf(v.usual, 1)} %), par an`), kv("Selon les dernières séances", nf(v.garch, 1) + " %"), kv("Selon les options", nf(v.options, 1) + " %"));
  const ev = P.days.flatMap(d => d.ev.map(k => [k, d.d]));
  ev.forEach(([k, d]) => out.push(kv(`${NAME[k][1]}, ${short(d)}`, "+" + nf((Math.sqrt(P.cal.boost[k]) - 1) * 100, 0) + " %", "Mouvements plus forts que les autres jours")));
  if (!ev.length) out.push(el("p", "small", "Pas de CPI, d'emploi ni de Fed dans les 10 prochaines séances."));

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
  const m = el("button", "act alt", "Voir la méthode"); m.onclick = method; out.push(m, el("p", "small", "Des probabilités, pas une certitude ni un conseil d'investissement."));
  sec.replaceChildren(...out);
}
async function pull() {
  try { const r = await fetch("prev.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) throw r.status; const d = await r.json(); if (!d.days?.length) throw 0; if (P?.ref !== d.ref) pick = null; if (P?.t === d.t) return; P = d; } catch { failed = true; if (P) return; }
  draw();
}
const nav = document.querySelector('nav [data-tab="news"]');
addEventListener("DOMContentLoaded", () => {
  const b = el("button"), s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }); b.setAttribute("role", "tab"); b.dataset.tab = "prev"; b.setAttribute("aria-selected", "false");
  s.append(sv("path", { d: "M3.5 13.5l6-1M9.5 12.5L20.5 5M9.5 12.5l11 .5M9.5 12.5l11 7" })); b.append(s, el("span", "", "Prévision")); b.onclick = () => tab("prev"); nav.before(b);
});
const tab1 = tab; tab = k => { tab1(k); if (k === "prev") { pick = null; draw(); } };
$("#refresh").addEventListener("click", pull); document.addEventListener("visibilitychange", () => { if (!document.hidden) pull(); });
draw(); pull();
})();
