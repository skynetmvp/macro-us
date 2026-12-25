"use strict";
// Onglet Agenda : calendrier du mois et liste. L'achat DCA vient du téléphone, il n'est jamais envoyé.
(() => {
const KIND = { cpi: ["CPI", "prix"], pce: ["PCE", "prix"], jobs: ["Emploi", "emploi"], gdp: ["PIB", "eco"], stat: ["Stat", "eco"], fomc: ["Fed", "fed"], minutes: ["Minutes", "fed"], beige: ["Beige", "fed"], speech: ["Discours", "fed"], dca: ["DCA", "dca"] };
const NOTE = { cpi: "La hausse des prix sur un an, très suivie par la Fed.", pce: "L'indice de prix sur lequel la Fed fixe son objectif de 2 %.", jobs: "Créations d'emplois et taux de chômage du mois.", gdp: "La croissance du trimestre.", fomc: "La Fed annonce si elle monte, baisse ou garde ses taux.", minutes: "Le détail des débats de la dernière réunion de la Fed." };
let view = store.get("agv") || "mois", sel = null, month = null;
const at = d => new Date(d + "T12:00:00"), fr = (d, o) => at(d).toLocaleDateString("fr-FR", o), key = d => d.toLocaleDateString("fr-CA"), up = s => s[0].toUpperCase() + s.slice(1);
const shift = (m, n) => { const d = at(m + "-01"); d.setMonth(d.getMonth() + n); return key(d).slice(0, 7); };

document.head.append(Object.assign(document.createElement("style"), { textContent: `
:root{--k-fed:#174E37;--k-prix:#A33A22;--k-emploi:#27598A;--k-eco:#6A5710;--k-dca:#14291F;--onk:#fff}
@media(prefers-color-scheme:dark){:root{--k-fed:#5DB88A;--k-prix:#F09A80;--k-emploi:#92BFEA;--k-eco:#D8C36C;--k-dca:#E6EFE7;--onk:#14231D}}
.fed{--k:var(--k-fed)}.prix{--k:var(--k-prix)}.emploi{--k:var(--k-emploi)}.eco{--k:var(--k-eco)}.dca{--k:var(--k-dca)}
.agv{display:grid;grid-template-columns:1fr 1fr;background:var(--rule);border-radius:10px;padding:2px;margin:2px 0 14px}
.agv button{min-height:40px;text-align:center;border-radius:8px;font-size:15px}.agv [aria-pressed=true]{background:var(--sheet);font-weight:600}
.agh{display:flex;align-items:center;margin:0 0 6px}.agh h2{flex:1;margin:0;font-size:24px}.agh button{min-width:44px;min-height:44px;text-align:center;color:var(--green);font-size:15px;font-weight:600}
.agh button:disabled{opacity:.3}.agh svg{width:22px;height:22px;margin:auto;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));margin:0 -9px;border-bottom:1px solid var(--rule);touch-action:pan-y}
.cal .wd{text-align:center;font-size:13px;color:var(--soft);padding:4px 0 6px}
.cal button,.cal .void{min-height:66px;border-top:1px solid var(--rule)}
.cal button{display:flex;flex-direction:column;align-items:stretch;gap:2px;padding:3px 1px 4px;text-align:center;border-radius:0}
.cal .n{align-self:center;min-width:28px;line-height:28px;border-radius:14px;font-size:16px;font-variant-numeric:tabular-nums}
.cal .past .n,.cal .we .n{color:var(--soft)}.cal .past{opacity:.6}
.cal .today .n{color:var(--green);font-weight:700}.cal [aria-pressed=true] .n{background:var(--band);color:var(--onband);font-weight:700}
.pill{display:block;font-size:11px;line-height:16px;height:16px;border-radius:3px;overflow:hidden;white-space:nowrap;color:var(--k);box-shadow:inset 0 0 0 1px var(--k);font-weight:500}
.pill.big{background:var(--k);color:var(--onk);font-weight:600}.cal .more{font-size:11px;line-height:13px;color:var(--soft)}
.agd{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:22px 0 4px}.agd h2{margin:0}.agd span{color:var(--soft);font-size:14px;white-space:nowrap}
.item{display:grid;grid-template-columns:50px 4px 1fr;gap:11px;padding:11px 0;border-top:1px solid var(--rule)}
.item>time{font-size:15px;color:var(--soft);font-variant-numeric:tabular-nums}.item>i{background:var(--k);border-radius:2px}.item strong{font-weight:600;font-size:17px;line-height:1.3}
.item p{font-size:14px;color:var(--soft);margin-top:2px}.item a{display:inline-block;color:var(--green);font-size:15px;padding:9px 0 3px}
.item table{width:100%;border-collapse:collapse;font-size:14px;margin-top:6px}.item td,.item th{padding:3px 0 3px 8px;text-align:right;font-weight:400;font-variant-numeric:tabular-nums;vertical-align:top}
.item td:first-child,.item th:first-child{text-align:left;padding-left:0}.item th{color:var(--soft);font-size:13px}
.line{display:grid;grid-template-columns:44px 1fr;gap:12px;width:100%;padding:9px 0;border-top:1px solid var(--rule);align-items:start}
.line .dt{text-align:center;line-height:1.1}.line .dt b{display:block;font:500 24px/1.1 ui-serif,"New York",Georgia,serif}.line .dt small{font-size:12px;color:var(--soft)}
.line .e{display:grid;grid-template-columns:4px 1fr auto;gap:10px;padding:4px 0;font-size:16px;line-height:1.35}.line .e i{background:var(--k);border-radius:2px}.line .e time{color:var(--soft);font-size:14px;font-variant-numeric:tabular-nums;line-height:1.55}
.line .e.hi{font-weight:600}.line .e time{font-weight:400}` }));

// Achat DCA : lu sur le téléphone, décalé au lundi si le jour tombe un week-end
function buys(end) {
  let S; try { S = JSON.parse(store.get("dca") || "{}"); } catch { return []; }
  const p = S.plan; if (!p || !(p.day >= 1)) return [];
  const out = [], today = dayKey(Date.now()), done = (S.tx || []).filter(t => t.t === "buy" && t.a === p.name).map(t => t.d.slice(0, 7));
  for (let m = today.slice(0, 7); m <= end; m = shift(m, 1)) {
    const y = +m.slice(0, 4), n = +m.slice(5) - 1, d = new Date(y, n, Math.min(p.day, new Date(y, n + 1, 0).getDate()), 12); while (d.getDay() % 6 === 0) d.setDate(d.getDate() + 1);
    if (key(d) >= today && !done.includes(m)) out.push({ day: key(d), t: "", kind: "dca", level: 3, title: "Ton achat DCA", sub: p.up ? "" : nf(p.amt, 0) + " € prévus. Se règle dans Portefeuille, Plan DCA.", figs: [], link: "" });
  }
  return out;
}
function events() {
  const today = dayKey(Date.now()), l = D.events.map(e => ({ ...e, day: dayKey(e.t) })).filter(e => e.day >= today);
  const f = l.filter(e => filterE === "all" || (filterE === "imp" ? e.level >= 2 : KIND[e.kind]?.[1] === "fed"));
  return [...f, ...(filterE === "fed" ? [] : buys((l.at(-1)?.day || today).slice(0, 7)))].sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.t < b.t ? -1 : 1);
}
const inDays = d => { const n = Math.round((new Date(d) - new Date(dayKey(Date.now()))) / 864e5); return n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`; };
const cls = e => KIND[e.kind]?.[1] || "eco";
function item(e) {
  const r = el("div", "item " + cls(e)), b = el("div"), txt = e.sub || NOTE[e.kind]; b.append(el("strong", "", e.title)); if (txt) b.append(el("p", "", txt)); if (e.sub && NOTE[e.kind]) b.append(el("p", "", NOTE[e.kind]));
  if (e.figs.length) { const t = el("table"), h = el("tr"); ["", "Attendu", "Précédent"].forEach(x => h.append(el("th", "", x))); t.append(h); e.figs.forEach(f => { const q = el("tr"); [f.n || "Chiffre", f.f || "n.c.", f.p || "n.c."].forEach((x, i) => q.append(el("td", "", i ? x.replace(".", ",") : x))); t.append(q); }); b.append(t); }
  if (/^https?:/.test(e.link)) { const a = el("a", "", "Voir sur le site"); a.href = e.link; a.target = "_blank"; a.rel = "noopener"; b.append(a); }
  r.append(el("time", "", e.t ? hour(e.t) : ""), el("i"), b); return r;
}
function line(day, l) { // une journée dans une liste
  const r = el("button", "line"), d = el("span", "dt"), b = el("span"); d.append(el("small", "", fr(day, { weekday: "short" }).replace(".", "")), el("b", "", +day.slice(8)));
  l.forEach(e => { const q = el("span", "e " + cls(e) + (e.level === 3 ? " hi" : "")); q.append(el("i"), el("span", "", e.title), el("time", "", e.t ? hour(e.t) : "")); b.append(q); });
  r.append(d, b); r.onclick = () => { sel = day; month = day.slice(0, 7); setView("mois"); }; return r;
}
const group = l => { const m = new Map(); l.forEach(e => m.has(e.day) ? m.get(e.day).push(e) : m.set(e.day, [e])); return m; };
const setView = v => { view = v; store.set("agv", v); drawAgenda(); scrollTo(0, 0); };
const arrow = (d, name, f, off) => { const b = el("button"), s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }); s.append(sv("path", { d })); b.append(s); b.setAttribute("aria-label", name); b.disabled = off; b.onclick = f; return b; };

function drawMonth(box, l) {
  const today = dayKey(Date.now()), first = today.slice(0, 7), last = (l.at(-1)?.day || today).slice(0, 7), by = group(l);
  if (!sel || sel < today) sel = l[0]?.day || today; month ??= sel.slice(0, 7); if (month > last) month = last;
  const go = n => { const m = shift(month, n); if (m < first || m > last) return; month = m; sel = [...by.keys()].find(d => d.startsWith(m)) || (m === first ? today : m + "-01"); drawAgenda(); };
  const h = el("div", "agh"), now = el("button", "", "Auj."); now.setAttribute("aria-label", "Revenir à aujourd'hui"); now.onclick = () => { sel = today; month = first; drawAgenda(); };
  h.append(el("h2", "", up(fr(month + "-01", { month: "long", year: "numeric" }))), now, arrow("M15 5l-7 7 7 7", "Mois précédent", () => go(-1), month === first), arrow("M9 5l7 7-7 7", "Mois suivant", () => go(1), month === last));
  const g = el("div", "cal"), d0 = at(month + "-01"), n = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(), lead = (d0.getDay() + 6) % 7;
  ["L", "M", "M", "J", "V", "S", "D"].forEach(x => g.append(el("span", "wd", x))); for (let i = 0; i < lead; i++) g.append(el("span", "void"));
  for (let i = 1; i <= n; i++) {
    const day = month + "-" + String(i).padStart(2, "0"), ev = by.get(day) || [], b = el("button", [day < today && "past", day === today && "today", (lead + i - 1) % 7 > 4 && "we"].filter(Boolean).join(" "));
    b.append(el("span", "n", i)); const top = [...ev].sort((a, c) => c.level - a.level), max = ev.length > 2 ? 1 : 2;
    top.slice(0, max).forEach(e => b.append(el("span", "pill " + cls(e) + (e.level === 3 ? " big" : ""), KIND[e.kind]?.[0] || "Stat"))); if (ev.length > max) b.append(el("span", "more", "+" + (ev.length - max)));
    b.setAttribute("aria-pressed", day === sel); b.setAttribute("aria-label", fr(day, { weekday: "long", day: "numeric", month: "long" }) + (ev.length ? " : " + ev.map(e => e.title).join(", ") : "")); b.disabled = day < today; b.onclick = () => { sel = day; drawAgenda(); }; g.append(b);
  }
  for (let i = (lead + n) % 7; i && i < 7; i++) g.append(el("span", "void"));
  let x0 = null, y0 = 0; g.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  g.addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1); });
  box.append(h, g);
  const t = el("div", "agd"), ev = by.get(sel) || []; t.append(el("h2", "", up(fr(sel, { weekday: "long", day: "numeric", month: "long" }))), el("span", "", inDays(sel))); box.append(t);
  if (ev.length) ev.forEach(e => box.append(item(e))); else box.append(el("p", "gap", "Rien de prévu ce jour-là."));
  const rest = [...by].filter(([d]) => d !== sel && d.startsWith(month)); if (rest.length) { box.append(el("h2", "", "Ce mois-ci")); rest.forEach(([d, v]) => box.append(line(d, v))); }
}
function drawList(box, l) {
  let m = ""; if (!l.length) box.append(el("p", "empty", "Aucun événement connu pour ce filtre."));
  for (const [d, v] of group(l)) { if (d.slice(0, 7) !== m) { m = d.slice(0, 7); box.append(el("h2", "", up(fr(d, { month: "long", year: "numeric" })))); } box.append(line(d, v)); }
}
drawAgenda = () => {
  const box = $("#agenda"), s = el("div", "agv"), l = events();
  for (const [k, t] of [["mois", "Mois"], ["liste", "Liste"]]) { const b = el("button", "", t); b.setAttribute("aria-pressed", k === view); b.onclick = () => setView(k); s.append(b); }
  box.replaceChildren(s, chips([["imp", "Importants"], ["fed", "Fed"], ["all", "Tout"]], filterE, k => { filterE = k; store.set("fe", k); sel = month = null; drawAgenda(); }));
  (view === "liste" ? drawList : drawMonth)(box, l);
};
const tab0 = tab; tab = k => { tab0(k); if (k === "agenda" && D) drawAgenda(); };
if (D) drawAgenda();
})();
