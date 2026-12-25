"use strict";
// Onglet DCA. Toutes les saisies restent dans ce navigateur (localStorage), rien n'est envoyé.
(() => {
const PS = 0.186, CAP = 150000; // prélèvements sociaux du PEA (2026) et plafond de versements
const EMPTY = { plan: null, buys: [], price: null, other: [] };
const today = () => new Date().toLocaleDateString("fr-CA");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let S = EMPTY, sim = { y: 20, r: 6, i: 2 };
try { S = { ...EMPTY, ...JSON.parse(store.get("dca") || "{}") }; sim = { ...sim, ...JSON.parse(store.get("sim") || "{}") }; } catch {}
const save = () => { try { localStorage.setItem("dca", JSON.stringify(S)); } catch { alert("Enregistrement impossible : le stockage du navigateur est bloqué ou plein."); } drawPf(); };
const eur = (v, d = 0) => nf(v, d) + " €", pct = (v, s = true) => nf(v * 100, 1, s) + " %";
const num = s => { const t = String(s).replace(/[\s  €%]/g, "").replace(",", "."); return t === "" ? NaN : Number(t); };
const dfr = (d, o = { day: "numeric", month: "long", year: "numeric" }) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", o);
const iso = d => d.toLocaleDateString("fr-CA");

document.head.append(Object.assign(document.createElement("style"), { textContent: `
#pf h2{margin-top:30px}#pf p{margin:8px 0}
.act{display:block;width:100%;min-height:50px;border-radius:4px;background:var(--band);color:var(--onband);text-align:center;font-weight:600;margin:12px 0}
.act.alt{background:none;color:var(--green);border:1px solid var(--rule)}
.next .act{background:var(--onband);color:var(--band);margin:12px 0 2px}
.kv{display:flex;justify-content:space-between;gap:14px;align-items:baseline;padding:11px 0;border-top:1px solid var(--rule);width:100%}
.kv span:last-child{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:500}.kv small{display:block;color:var(--soft);font-size:13px;font-weight:400}
.meter{height:8px;background:var(--rule);border-radius:4px;overflow:hidden;margin:4px 0 6px}.meter i{display:block;height:100%;background:var(--green)}
.key{display:flex;gap:18px;font-size:14px;color:var(--soft);margin:8px 0}.key i{display:inline-block;width:18px;height:0;border-top:3px solid var(--green);margin-right:6px;vertical-align:middle}.key i.b{border-top:2px dashed var(--soft)}
label.f{display:block;margin:14px 0;font-size:15px;font-weight:500}label.f small{display:block;color:var(--soft);font-weight:400;font-size:13px}
label.f input:not([type=checkbox]){display:block;width:100%;min-height:46px;margin-top:5px;padding:0 12px;font:16px -apple-system,system-ui,sans-serif;color:var(--ink);background:var(--paper);border:1px solid var(--rule);border-radius:4px;-webkit-appearance:none;appearance:none}
label.f input[type=checkbox]{width:22px;height:22px;vertical-align:middle;margin-right:8px;accent-color:var(--green)}
label.s{display:block;margin:14px 0;font-size:15px}label.s b{float:right;font-variant-numeric:tabular-nums}label.s input{width:100%;height:36px;accent-color:var(--green)}
.err{color:var(--seal);font-weight:600}` }));

/* ---------- Calculs ---------- */
const add = (d, n) => { const x = new Date(d + "T12:00:00"), q = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(q, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return iso(x); };
function position() {
  const p = S.plan || {}, o = { sh: p.sh0 || 0, cost: (p.sh0 || 0) * (p.pru0 || 0) };
  for (const b of S.buys) { o.sh += b.sh; o.cost += b.sh * b.px + b.fee; }
  o.pru = o.sh ? o.cost / o.sh : 0; return o;
}
const lastPrice = () => { const b = S.buys.at(-1); return S.price && (!b || S.price.d >= b.d) ? S.price : b ? { v: b.px, d: b.d } : S.price; };
function planned(d) { const p = S.plan; let a = p.amt; if (p.up && p.upd) for (let x = p.upd; x <= d; x = add(x, 12)) a *= 1 + p.up / 100; return a; }
function dueDate(y, m) { const x = new Date(y, m, Math.min(S.plan.day, new Date(y, m + 1, 0).getDate()), 12); while (x.getDay() % 6 === 0) x.setDate(x.getDate() + 1); return iso(x); }
function nextBuy() {
  const n = new Date(), ym = today().slice(0, 7), done = S.buys.some(b => b.d.slice(0, 7) === ym), d = dueDate(n.getFullYear(), n.getMonth());
  if (done) return { d: dueDate(n.getFullYear(), n.getMonth() + 1) };
  if (d < today() && S.plan.from > d) return { d: dueDate(n.getFullYear(), n.getMonth() + 1) };
  return { d, late: d < today() };
}
function project(y, r) { // versements en début de mois, arrêtés au plafond du PEA
  const m = (1 + r / 100) ** (1 / 12), pos = position(), px = lastPrice();
  let v = pos.sh * (px ? px.v : 0), put = Math.max(S.plan.dep0 || 0, 0) + S.buys.reduce((s, b) => s + b.sh * b.px + b.fee, 0), inv = pos.cost, full = null;
  const pts = [[0, v, inv]];
  for (let i = 1; i <= y * 12; i++) {
    const want = planned(add(today(), i)), a = Math.max(0, Math.min(want, CAP - put));
    if (a < want && full === null) full = i;
    put += a; inv += a; v = (v + a) * m;
    if (i % 12 === 0) pts.push([i / 12, v, inv]);
  }
  return { v, inv, net: v - Math.max(0, v - inv) * PS, full, pts };
}

/* ---------- Petits composants ---------- */
const kv = (a, b, sub) => { const r = el("div", "kv"), l = el("span", "", a); if (sub) l.append(el("small", "", sub)); r.append(l, el("span", "", b)); return r; };
const btn = (t, f, alt) => { const b = el("button", "act" + (alt ? " alt" : ""), t); b.type = "button"; b.onclick = f; return b; };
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
  const k = el("div", "key"); for (const [c, t] of [["", "Valeur"], ["b", "Versé"]]) { const q = el("span"); q.append(el("i", c), t); k.append(q); }
  const w = el("div"); w.append(k, s); return w;
}
function form(title, fields, ok, del) {
  const b = $("#sheet"), bar = el("div", "bar"), x = el("button", "", "Fermer"), f = el("form"), err = el("p", "err"), inp = {};
  err.setAttribute("role", "alert"); x.onclick = () => $("#dlg").close(); bar.append(el("h2", "", title), x);
  for (const [k, lab, type, val, help, opt] of fields) {
    const l = el("label", "f"), i = el("input"); inp[k] = i; i.name = k;
    if (type === "check") { i.type = "checkbox"; i.checked = !!val; l.append(i, lab); }
    else { i.type = type === "date" ? "date" : "text"; if (type === "num") i.inputMode = "decimal"; i.autocomplete = "off"; i.value = val == null ? "" : type === "num" ? String(val).replace(".", ",") : val; l.append(lab, i); }
    if (help) l.append(el("small", "", help)); f.append(l);
    i.dataset.opt = opt ? 1 : "";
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
    const m = ok(o); if (m) { err.textContent = m; return; }
    $("#dlg").close(); save();
  };
  b.replaceChildren(bar, f); $("#dlg").showModal(); b.parentNode.scrollTop = 0;
}

/* ---------- Formulaires ---------- */
const editPlan = () => { const p = S.plan || {}; form("Mon plan", [
  ["name", "Nom de l'ETF", "text", p.name || "ETF S&P 500"],
  ["amt", "Montant par mois (€)", "num", p.amt],
  ["day", "Jour d'achat dans le mois", "num", p.day || 5, "Un week-end, l'achat est décalé au lundi."],
  ["up", "Hausse annuelle du montant (%)", "num", p.up ?? 0],
  ["upd", "Date de la prochaine hausse", "date", p.upd || add(today(), 12)],
  ["sh0", "Parts déjà détenues", "num", p.sh0 ?? 0, "Avant de commencer le suivi ici."],
  ["pru0", "Prix de revient moyen de ces parts (€)", "num", p.pru0 ?? 0, "Le PRU affiché par ton courtier."],
  ["dep0", "Total déjà versé sur le PEA (€)", "num", p.dep0 ?? 0, "Pour suivre le plafond de 150 000 €."],
  ["open", "Date d'ouverture du PEA", "date", p.open, "Pour le cap des 5 ans.", true],
  ["hedge", "ETF couvert contre le risque de change", "check", p.hedge, "Le nom contient alors « Hedged » ou « H »."],
], o => {
  if (!(o.amt > 0)) return "Le montant par mois doit être supérieur à 0."; if (o.day < 1 || o.day > 31 || o.day % 1) return "Le jour doit être entre 1 et 31.";
  if (o.up > 50) return "La hausse annuelle semble trop élevée."; if (o.sh0 > 0 && !(o.pru0 > 0)) return "Indique le prix de revient de tes parts.";
  S.plan = { ...o, from: p.from || today() }; navigator.storage?.persist?.().catch(() => {}); }); };
const editBuy = b => { const px = lastPrice(), a = planned(today()), n = b ? b.sh : px ? Math.floor(a / px.v) : null;
  form(b ? "Modifier l'achat" : "Noter un achat", [
    ["d", "Date", "date", b ? b.d : today()], ["sh", "Nombre de parts", "num", n], ["px", "Prix par part (€)", "num", b ? b.px : px?.v], ["fee", "Frais (€)", "num", b ? b.fee : 0]],
  o => { if (!(o.sh > 0) || !(o.px > 0)) return "Parts et prix doivent être supérieurs à 0."; if (o.d > today()) return "La date est dans le futur.";
    if (b) Object.assign(b, o); else S.buys.push({ id: uid(), ...o }); S.buys.sort((x, y) => x.d < y.d ? -1 : 1); },
  b && (() => { S.buys = S.buys.filter(x => x.id !== b.id); })); };
const editPrice = () => form("Cours de l'ETF", [["v", "Dernier cours (€)", "num", lastPrice()?.v, "À recopier depuis ton courtier."]], o => { if (!(o.v > 0)) return "Le cours doit être supérieur à 0."; S.price = { v: o.v, d: today() }; });
const editOther = x => form(x ? "Modifier" : "Ajouter un placement", [["n", "Nom", "text", x?.n, "Par exemple LEP, PEE ou or."], ["v", "Valeur actuelle (€)", "num", x?.v]],
  o => { if (x) Object.assign(x, o, { d: today() }); else S.other.push({ id: uid(), ...o, d: today() }); }, x && (() => { S.other = S.other.filter(y => y.id !== x.id); }));

async function backup() {
  const f = new File([JSON.stringify({ app: "macro-us", ...S })], "sauvegarde-dca.json", { type: "application/json" });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === "AbortError") return; }
  const a = el("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function restore() {
  const i = el("input"); i.type = "file"; i.accept = ".json,application/json";
  i.onchange = async () => { try {
    const d = JSON.parse(await i.files[0].text()), pos = v => typeof v === "number" && isFinite(v) && v >= 0, day = v => /^\d{4}-\d\d-\d\d$/.test(v);
    if (d.app !== "macro-us" || !Array.isArray(d.buys) || !Array.isArray(d.other) || !d.buys.every(b => day(b.d) && pos(b.sh) && pos(b.px) && pos(b.fee)) || !d.other.every(o => pos(o.v)) || (d.plan && !(pos(d.plan.amt) && pos(d.plan.day)))) throw 0;
    if (!confirm("Remplacer les données actuelles par cette sauvegarde ?")) return;
    S = { plan: d.plan || null, buys: d.buys, price: d.price || null, other: d.other }; save();
  } catch { alert("Ce fichier n'est pas une sauvegarde valide."); } };
  i.click();
}

/* ---------- Page ---------- */
function drawPf() {
  const box = $("#pf"); box.replaceChildren();
  if (!S.plan) {
    const w = el("div", "empty"); w.style.maxWidth = "none";
    w.append(el("h2", "", "Suis ton DCA ici"), el("p", "", "Prochain achat, nombre de parts à acheter, prix de revient, gains, projection et plafond du PEA. Tes montants restent sur ce téléphone."), btn("Créer mon plan", editPlan), btn("Restaurer une sauvegarde", restore, true)); box.append(w); drawOther(box); return;
  }
  const p = S.plan, pos = position(), px = lastPrice(), nb = nextBuy(), amt = planned(nb.d), val = px ? pos.sh * px.v : 0;

  // Prochain achat
  const c = el("div", "next"), days = Math.round((new Date(nb.d) - new Date(today())) / 864e5);
  c.append(el("p", "", nb.late ? "Achat du mois pas encore noté" : "Prochain achat"), el("p", "what", eur(amt, amt % 1 ? 2 : 0) + (nb.late ? ", prévu le " + dfr(nb.d, { day: "numeric", month: "long" }) : days === 0 ? " aujourd'hui" : days === 1 ? " demain" : ` dans ${days} jours`)));
  if (px) { const n = Math.floor(amt / px.v); c.append(el("p", "", n ? `Environ ${n} part${n > 1 ? "s" : ""} à ${eur(px.v, 2)}, reste ${eur(amt - n * px.v, 2)}` : `Moins d'une part au cours de ${eur(px.v, 2)}`)); }
  else c.append(el("p", "", dfr(nb.d, { weekday: "long", day: "numeric", month: "long" })));
  c.append(btn("Noter un achat", () => editBuy())); box.append(c);

  // Position
  if (pos.sh) {
    const h = el("div", "hero"), t = el("div", "top"), n = el("div", "num", px ? eur(val) : "n.c."), s = el("small", "", px ? "Au cours du " + dfr(px.d, { day: "numeric", month: "long" }) : ""); n.style.fontSize = "46px"; t.append(n, s); h.append(t); box.append(h);
    if (px) box.append(kv(val >= pos.cost ? "Gain" : "Perte", nf(val - pos.cost, 0, true) + " € (" + pct(val / pos.cost - 1) + ")", "avant prélèvements"));
    box.append(kv("Investi", eur(pos.cost), "frais compris"), kv("Prix de revient moyen", eur(pos.pru, 2), nf(pos.sh, pos.sh % 1 ? 3 : 0) + " parts"));
    if (px && Math.round((new Date(today()) - new Date(px.d)) / 864e5) > 7) box.append(el("p", "meta", "Ce cours a plus d'une semaine."));
    box.append(btn("Mettre à jour le cours", editPrice, true));
    const o = { sh: p.sh0 || 0, cost: (p.sh0 || 0) * (p.pru0 || 0) }, hist = S.buys.map(b => { o.sh += b.sh; o.cost += b.sh * b.px + b.fee; return [+new Date(b.d), o.sh * b.px, o.cost]; });
    if (S.price && hist.length && +new Date(S.price.d) > hist.at(-1)[0]) hist.push([+new Date(S.price.d), val, pos.cost]);
    if (hist.length > 1 && hist[0][0] < hist.at(-1)[0]) box.append(el("h2", "", "Évolution"), lines(hist, t => new Date(t).toLocaleDateString("fr-FR", { month: "short", year: "numeric" }), "Valeur et montant versé au fil des achats"));
  } else box.append(btn(px ? "Mettre à jour le cours" : "Ajouter le cours de l'ETF", editPrice, true));

  // Contexte
  if (D) {
    const ev = D.events.filter(e => e.level === 3 && new Date(e.t) > Date.now() && dayKey(e.t) <= nb.d).slice(0, 4);
    box.append(el("h2", "", "D'ici ton prochain achat"));
    ev.forEach(e => box.append(kv(e.title, new Date(e.t).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }))));
    box.append(el("p", "meta", (ev.length ? "Ces dates peuvent faire bouger les cours. " : "Aucune grande publication prévue. ") + "Le principe du DCA est d'acheter à date fixe, sans chercher le bon moment."));
    box.append(el("h2", "", "Le contexte américain"));
    const L = k => known(k).at(-1)?.[1], a = L("pce"), a0 = known("pce").at(-2)?.[1], j = L("payrolls"), u = L("unrate"), t10 = L("us10y"), t2 = L("us2y"), fx = known("eurusd");
    if (a != null && a0 != null) box.append(kv("Inflation PCE", fmt("pce", a), `objectif de la Fed : 2 %, mois d'avant : ${fmt("pce", a0)}`));
    if (j != null && u != null) box.append(kv("Emploi", fmt("payrolls", j), "créations sur un mois, chômage à " + fmt("unrate", u)));
    if (t10 != null && t2 != null) box.append(kv("Écart 10 ans - 2 ans", nf(t10 - t2, 2, true) + " pt", t10 < t2 ? "courbe inversée, souvent vue avant un ralentissement" : "courbe normale, le 10 ans rapporte plus"));
    if (!p.hedge && fx.length > 1) box.append(kv("Euro face au dollar", pct(fx.at(-1)[1] / fx[0][1] - 1), "depuis le " + dfr(fx[0][0], { day: "numeric", month: "long" }) + ". Un euro qui monte réduit la valeur d'un ETF non couvert"));
    if (p.hedge) box.append(el("p", "meta", "Ton ETF est couvert : l'euro/dollar joue peu, mais la couverture a un coût lié à l'écart entre les taux américains et européens."));
  }

  // Projection
  box.append(el("h2", "", "Projection")); const out = el("div");
  const redraw = () => { const b = project(sim.y, sim.r), lo = project(sim.y, sim.r - 3), hi = project(sim.y, sim.r + 3), infl = (1 + sim.i / 100) ** sim.y;
    out.replaceChildren(lines(b.pts, x => x ? `dans ${x} ans` : "aujourd'hui", "Projection de la valeur et du montant versé"),
      kv("Valeur nette", eur(b.net), "après 18,6 % de prélèvements sur le gain"), kv("Dont versé", eur(b.inv)), kv("En euros d'aujourd'hui", eur(b.net / infl), `avec ${nf(sim.i, 1)} % d'inflation par an`),
      kv("Si le rendement est de " + nf(sim.r - 3, 1) + " %", eur(lo.net), "net"), kv("Si le rendement est de " + nf(sim.r + 3, 1) + " %", eur(hi.net), "net"));
    if (b.full) out.append(el("p", "meta", `Plafond de versements du PEA atteint dans environ ${nf(b.full / 12, 1)} ans. La projection arrête alors les achats.`));
    out.append(el("p", "meta", "C'est un calcul à rendement constant, pas une prévision. En vrai, les marchés montent et baissent fortement.")); store.set("sim", JSON.stringify(sim)); };
  for (const [k, t, a, b, st, u] of [["y", "Durée", 1, 40, 1, " ans"], ["r", "Rendement par an, frais de l'ETF déduits", 0, 12, .5, " %"], ["i", "Inflation par an", 0, 6, .5, " %"]]) {
    const l = el("label", "s", t), v = el("b", "", nf(sim[k], st < 1 ? 1 : 0) + u), i = el("input"); Object.assign(i, { type: "range", min: a, max: b, step: st }); i.value = sim[k]; i.oninput = () => { sim[k] = +i.value; v.textContent = nf(sim[k], st < 1 ? 1 : 0) + u; redraw(); }; l.append(v, i); box.append(l); }
  redraw(); box.append(out);

  // Résistance à une baisse
  if (val) { box.append(el("h2", "", "Et si le marché baisse ?")); for (const d of [.1, .2, .35, .5]) box.append(kv("Baisse de " + d * 100 + " %", eur(val * (1 - d)), `soit ${nf(-val * d, 0)} €, ${pct(val * (1 - d) / pos.cost - 1)} sur ton investi`)); box.append(el("p", "meta", "À regarder au calme, pour savoir à l'avance si tu garderais ton plan.")); }

  // PEA
  const dep = (p.dep0 || 0) + S.buys.reduce((s, b) => s + b.sh * b.px + b.fee, 0), m = el("div", "meter"), i = el("i"); i.style.width = Math.min(100, dep / CAP * 100) + "%"; m.append(i);
  box.append(el("h2", "", "Mon PEA"), kv("Versements", eur(dep) + " sur 150 000 €", "estimés à partir de tes achats"), m);
  if (p.open) { const five = add(p.open, 60); box.append(kv("Cap des 5 ans", five <= today() ? "Passé" : dfr(five), five <= today() ? "gains exonérés d'impôt sur le revenu, prélèvements sociaux dus" : "un retrait avant cette date est en principe taxé à 31,4 % et clôture le plan")); }

  // Historique
  if (S.buys.length) { box.append(el("h2", "", "Mes achats")); const all = [...S.buys].reverse(), wrap = el("div"), show = n => { wrap.replaceChildren(); all.slice(0, n).forEach(b => { const r = kv(dfr(b.d), eur(b.sh * b.px + b.fee, 2), `${nf(b.sh, b.sh % 1 ? 3 : 0)} × ${eur(b.px, 2)}`), q = el("button"); q.style.width = "100%"; q.append(r); q.onclick = () => editBuy(b); wrap.append(q); }); if (all.length > n) wrap.append(btn(`Voir les ${all.length} achats`, () => show(1e4), true)); }; show(6); box.append(wrap); }
  drawOther(box, val);
  box.append(el("h2", "", "Réglages"), btn("Modifier mon plan", editPlan, true), btn("Sauvegarder mes données", backup, true), btn("Restaurer une sauvegarde", restore, true), el("p", "meta", "Fais une sauvegarde de temps en temps : supprimer l'app ou changer de téléphone efface ces données."));
}
function drawOther(box, etf = 0) {
  box.append(el("h2", "", "Tout mon patrimoine")); const tot = etf + S.other.reduce((s, x) => s + x.v, 0), share = v => tot ? Math.round(v / tot * 100) + " % du total" : "";
  if (etf) box.append(kv(S.plan.name, eur(etf), share(etf)));
  S.other.forEach(x => { const q = el("button"); q.style.width = "100%"; q.append(kv(x.n, eur(x.v), share(x.v) + ", au " + dfr(x.d, { day: "numeric", month: "short" }))); q.onclick = () => editOther(x); box.append(q); });
  if (tot) box.append(kv("Total", eur(tot))); box.append(btn("Ajouter un placement", () => editOther(), true));
}

/* ---------- News triées et sources ---------- */
const YES = /\bfed\b|fomc|federal reserve|r[ée]serve f[ée]d[ée]rale|inflation|\bcpi\b|\bpce\b|\bjobs?\b|payroll|unemployment|ch[ôo]mage|emploi|s&p|nasdaq|dow jones|wall street|stocks?\b|stock market|bourse|actions am[ée]ricaines|treasury|yields?|bonds?|obligations|taux|rate (cut|hike)|interest rate|tariff|droits de douane|recession|r[ée]cession|\bgdp\b|\bpib\b|[ée]tats-unis|am[ée]ricain|earnings|dollar|\bbce\b|monetary|economy|economic projections|warsh|nvidia/i;
const NO = /^agencies|reserve board (announces|invites|finalizes|releases results|issues)|moneyist|enforcement action|bancorp|approval of application|my (brother|sister|parents|mother|father|wife|husband|son|daughter|nephew|niece|boss|co-worker)|property portfolio|college fed|secret santa|opening remarks|introductory remarks|appraisal|canad/i;
const good = n => YES.test(n.title) && !NO.test(n.title);
filterN = "ess";
drawNews = () => {
  const box = $("#news"); box.replaceChildren(chips([["ess", "Essentiel"], ["francais", "En français"], ["fed", "Fed"], ["all", "Tout"]], filterN, k => { filterN = k; drawNews(); }));
  const l = D.news.filter(n => filterN === "all" || (filterN === "ess" ? good(n) : n.tag === filterN));
  if (!l.length) box.append(el("p", "empty", "Pas de news récentes ici. Essaie « Tout »."));
  l.forEach(n => { const a = el("a", "news"), m = el("span", "meta", n.src + ", " + ago(n.t)); if (/^https?:/.test(n.link)) a.href = n.link; a.target = "_blank"; a.rel = "noopener"; if (prevSeen && n.t > prevSeen) m.append(" ", el("span", "new", "Nouveau")); a.append(el("b", "", n.title), m); box.append(a); });
  drawPf();
};
const SRC = { us10y: "Trésor américain", us2y: "Trésor américain", fedhigh: "Fed de New York", eurusd: "BCE", pce: "BEA, via FRED", corepce: "BEA, via FRED", gdp: "BEA, via FRED", claims: "Département du Travail, via FRED" };
const open0 = openInd; openInd = k => { open0(k); $("#sheet").lastElementChild.textContent = "Source : " + (SRC[k] || "BLS") + "."; };

TABS.pf = "Mon DCA"; document.querySelector('[data-tab="pf"]').textContent = "DCA";
if (!$("#pf").hidden) $("#title").textContent = TABS.pf;
D ? drawNews() : drawPf();
})();
