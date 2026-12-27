"use strict";
// Agenda, Prévision, News et Portefeuille : range chaque page en cartes et l'anime. Les calculs restent dans les autres fichiers.
(() => {
const still = matchMedia("(prefers-reduced-motion: reduce)"), ease = t => 1 - (1 - t) ** 3, SECS = ["agenda", "prev", "news", "pf"], HUES = ["blue", "teal", "violet", "orange", "pink", "leaf"];
const all = (r, s) => [...r.querySelectorAll(s)], shown = {}, sigs = {}, spots = {}, eyes = {};

document.head.append(Object.assign(document.createElement("style"), { textContent: `
:root{--k-fed:#8F4E00;--k-prix:#0A5CB5;--k-emploi:#176B33;--k-eco:#0B6B5D;--k-dca:#B01F70;--onk:#fff}
@media(prefers-color-scheme:dark){:root{--k-fed:#EDA24C;--k-prix:#6FB1FA;--k-emploi:#62C982;--k-eco:#3CC7B0;--k-dca:#F57FBC;--onk:#14181F}}
#prev{--green:var(--blue)}
#agenda,#prev,#news,#pf{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;padding:6px 0 10px}#agenda[hidden],#prev[hidden],#news[hidden],#pf[hidden]{display:none}
.card.wait,.wait>.r{transition:none}
.r{transition:opacity .45s ease calc(var(--i)*45ms + 90ms),transform .55s cubic-bezier(.2,.8,.2,1) calc(var(--i)*45ms + 90ms)}.wait>.r{opacity:0;transform:translateY(14px)}
section .card h2,#pf .card h2,#prev .card h2{font:600 18px/1.25 -apple-system,system-ui,sans-serif;margin:0 0 8px}
.card .hero,#prev .card .lead{padding:0 0 10px}.card .hero .top{display:block}.card .hero .num{display:block}.card .hero small{display:block;text-align:left;margin-top:6px}#prev .card .lead .num{font-size:min(38px,9.6vw);font-weight:650;white-space:nowrap}
.card .hero .num{font-weight:650}.card>:last-child{margin-bottom:0}.card .empty{padding:14px 0}
.card .pill.big{font:600 11px/16px -apple-system,system-ui,sans-serif;letter-spacing:0}

.chips{position:relative;padding:4px 6px 8px;margin:0 -6px;gap:10px}.chips button{border:0;box-shadow:3px 3px 8px var(--lo),-3px -3px 7px var(--hi);position:relative;z-index:1}
.agv{position:relative;margin:0;padding:4px;border-radius:15px;background:var(--well);box-shadow:inset 2px 2px 5px var(--lo),inset -2px -2px 5px var(--hi)}.agv button{border-radius:12px;position:relative;z-index:1}
.agv [aria-pressed=true],.agv .ghost{background:var(--paper);box-shadow:2px 2px 6px var(--lo)}.chips .ghost{background:var(--band)}
.ghost{position:absolute;z-index:0}.chips .fly[aria-pressed=true],.agv .fly[aria-pressed=true]{background:none;box-shadow:none;color:var(--ink)}
.card .meter+.act,.card .meter+button.act{margin-top:18px}.card label.s{font-size:14.5px}.act{border-radius:14px;transition:transform .25s}.act.alt{border:0;box-shadow:3px 3px 8px var(--lo),-3px -3px 7px var(--hi)}label.f input:not([type=checkbox]){border-radius:12px}
.chips button,.line,.news,.kv{transition:transform .25s,opacity .25s}.chips button:active,.act:active{transform:scale(.96)}.line:active,.news:active,button:active>.kv{opacity:.55}
section .next{border-radius:20px;box-shadow:6px 6px 16px var(--lo),-6px -6px 14px var(--hi)}section .next .act{border-radius:12px}

.card.month{padding:12px 8px 10px;margin:0 -8px;overflow:hidden}.month .agh{padding:0 4px 0 8px}.month .agh h2{font-size:21px}.month .cal{margin:0;border-bottom:0}.month .cal button,.month .cal .void{min-height:62px}
.card .agd{margin:0 0 6px}.card .agd h2{margin:0}.card.jour .item:first-of-type{border-top:0}
.pill{letter-spacing:-.01em}.r .line,.card .line{padding:9px 0}

.meter{height:10px;border-radius:5px;background:var(--well);box-shadow:inset 1px 1px 3px var(--lo);margin:0 0 12px}.meter i{border-radius:5px;background:var(--c,var(--blue));transition:width 1s cubic-bezier(.2,.8,.2,1) .25s}.wait .meter i,.wait .yr i{width:0!important;transition:none}
.yr div{background:var(--well)}.yr i{transition:width .9s cubic-bezier(.2,.8,.2,1) calc(var(--i)*55ms + 150ms)}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:8px;background:var(--c)}
.card .fan,.card .well svg{width:calc(100% + 14px);margin:14px -7px 0}.card .fan text,.card .well text{font-size:12.6px}.fan .ax{font-size:12px}
.well .key i{border-color:var(--blue)}.well .key i.b{border-color:var(--soft)}
.draw{stroke:var(--blue);stroke-dasharray:1;transition:stroke-dashoffset 1.5s cubic-bezier(.4,.1,.2,1) .2s}.wait .draw{stroke-dashoffset:1;transition:none}.under{fill:var(--blue);opacity:.13;transition:opacity .9s ease .9s}.wait .under{opacity:0;transition:none}
.donut{display:block;width:min(260px,82%);margin:2px auto 14px}.donut text{fill:var(--ink);font:650 32px -apple-system,system-ui,sans-serif;letter-spacing:-.02em}.donut text.s{fill:var(--soft);font:14px -apple-system,system-ui,sans-serif;letter-spacing:0}
.plus{color:var(--gain)}.minus{color:var(--loss)}:root{--gain:#176B33;--loss:#A8232E}@media(prefers-color-scheme:dark){:root{--gain:#62C982;--loss:#F58890}}

.card .news{display:grid;grid-template-columns:38px minmax(0,1fr);gap:12px;align-items:start;padding:12px 0}.card h2+.news{border-top:0;padding-top:4px}.card .news b{font-size:16px}
.src{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:var(--c);box-shadow:3px 3px 7px var(--lo),-3px -3px 7px var(--hi)}.src svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
nav [aria-selected=true]{border-top-color:transparent}nav>i{position:absolute;left:0;top:0;height:3px;border-radius:0 0 3px 3px;background:var(--green);transition:transform .45s cubic-bezier(.3,1.15,.4,1),width .3s}nav button{transition:color .25s}nav svg{transition:transform .35s cubic-bezier(.3,1.5,.5,1)}nav [aria-selected=true] svg{transform:translateY(-1px) scale(1.1)}
@keyframes sheet{from{transform:translateY(100%)}}@keyframes dim{from{opacity:0}}dialog[open]{animation:sheet .42s cubic-bezier(.2,.9,.25,1);border-radius:22px 22px 0 0}dialog[open]::backdrop{animation:dim .3s ease}
@media(max-width:350px){.card .pill,.card .pill.big{font-size:10.2px;letter-spacing:-.03em}.card .kv>span:last-child{white-space:normal}}
@media(prefers-reduced-motion:reduce){.r,.meter i,.yr i,.draw,.under,.chips button,.act,nav>i,nav svg{transition:none!important}dialog[open],dialog[open]::backdrop{animation:none}}` }));

/* ---------- Mouvement ---------- */
function run(t, step) { if (still.matches) return step(1); let a = 0; const f = n => { a ||= n; const x = Math.min(1, (n - a) / t); step(ease(x), x); if (x < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
const move = (e, frames, t = 380) => still.matches || !e?.animate ? null : e.animate(frames, { duration: t, easing: "cubic-bezier(.2,.8,.2,1)" });
// Fait défiler tous les nombres d'un texte, puis remet le texte exact
const RX = /[+-]?\d(?:[\d\s]*\d)?(?:,\d+)?/g, val = s => Number(s.replace(/\s/g, "").replace(",", "."));
function roll(card, e, key) {
  const txt = e.textContent, to = (txt.match(RX) || []).map(val), old = shown[key]; shown[key] = to; if (!to.length || to.some(isNaN)) return;
  const at = (from, x) => { let i = 0; return txt.replace(RX, s => { const n = i++; return nf(from[n] + (to[n] - from[n]) * x, s.includes(",") ? s.split(",")[1].length : 0, /^[+-]/.test(s)); }); };
  const go = from => run(1000, (x, end) => { if (e.isConnected) e.textContent = end === undefined || end === 1 ? txt : at(from, x); });
  card.go.push([() => { if (!still.matches) e.textContent = at(to.map(() => 0), 0); }, () => go(to.map(() => 0))]);
  if (old?.length === to.length && old.some((v, i) => v !== to[i])) card.live = () => go(old);
}
function enter(k, cards) { // les cartes montent l'une après l'autre quand elles arrivent à l'écran
  if (still.matches || !("IntersectionObserver" in window)) return; cards = cards.filter(Boolean); cards.forEach(c => { c.classList.add("wait"); c.go.forEach(g => g[0]()); });
  const io = eyes[k] ||= new IntersectionObserver(l => l.filter(e => e.isIntersecting).forEach((e, i) => { io.unobserve(e.target); setTimeout(() => { e.target.classList.remove("wait"); e.target.go.forEach(g => g[1]()); }, i * 80); }), { rootMargin: "0px 0px -5% 0px" });
  cards.forEach(c => io.observe(c));
}
function glide(box, key) { // le bouton choisi glisse depuis l'ancien
  const b = box.querySelector("[aria-pressed=true]"); if (!b) return; if (!b.offsetWidth) { delete spots[key]; return; }
  const n = { left: b.offsetLeft, top: b.offsetTop, width: b.offsetWidth, height: b.offsetHeight, name: b.textContent }, o = spots[key]; spots[key] = n; if (!o || o.name === n.name || still.matches) return;
  const g = el("i", "ghost"), px = r => ({ left: r.left + "px", width: r.width + "px" }); Object.assign(g.style, px(n), { top: n.top + "px", height: n.height + "px", borderRadius: getComputedStyle(b).borderRadius }); b.classList.add("fly"); box.append(g);
  const end = () => { g.remove(); b.classList.remove("fly"); }, a = move(g, [px(o), px(n)], 300); if (a) { a.onfinish = a.oncancel = end; } else end();
}

/* ---------- Mise en cartes ---------- */
const card = cls => { const c = el("div", "card" + (cls ? " " + cls : "")); c.go = []; return c; };
function group(box) {
  let c = null; const out = [];
  for (const e of [...box.childNodes]) {
    if (e.matches(".chips,.agv,.next,.card")) { c = null; out.push(e); if (e.matches(".next")) { e.go = []; } continue; }
    if (!c || e.matches("h2,.hero,.lead,.agh,.agd")) out.push(c = card(e.matches(".agh") ? "month" : e.matches(".agd") ? "jour" : ""));
    if (e.matches(".kv,.line,.item,.yr,p,button,.meter,label")) { e.classList.add("r"); e.style.setProperty("--i", Math.min(9, c.childElementCount)); }
    c.append(e);
  }
  box.replaceChildren(...out); return out.filter(e => e.go);
}

/* ---------- Agenda ---------- */
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2027, i, 15).toLocaleDateString("fr-FR", { month: "long" })), rank = t => { const [m, y] = t.toLowerCase().split(" "); return +y * 12 + MONTHS.indexOf(m); };
let was = null;
function agenda(box, cards, fresh) {
  const cal = box.querySelector(".cal"); if (!cal) { was = null; return; }
  const m = rank(box.querySelector(".agh h2").textContent), day = box.querySelector(".agd h2").textContent, [mon, dayCard, ...rest] = cards, o = was; was = { m, day }; follow(cal);
  if (fresh || !o || box.hidden) return;
  if (o.m !== m) { const x = (m > o.m ? 1 : -1) * 70; move(cal, [{ transform: `translateX(${x}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 420); move(box.querySelector(".agh h2"), [{ transform: `translateX(${x / 3}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], 420); enter("agenda", [dayCard, ...rest]); }
  else if (o.day !== day) { move(cal.querySelector("[aria-pressed=true] .n"), [{ transform: "scale(.5)" }, { transform: "scale(1.15)", offset: .6 }, { transform: "none" }], 340); enter("agenda", [dayCard]); }
}
function follow(g) { // le calendrier suit le doigt ; agenda.js change de mois au lâcher
  let x = null, y = 0, d = 0;
  g.addEventListener("touchstart", e => { x = e.touches[0].clientX; y = e.touches[0].clientY; d = 0; }, { passive: true });
  g.addEventListener("touchmove", e => { const a = e.touches[0].clientX - x, b = e.touches[0].clientY - y; if (still.matches || (!d && Math.abs(a) < 2 * Math.abs(b))) return; d = a * .6; g.style.transform = `translateX(${d}px)`; g.style.opacity = 1 - Math.min(.5, Math.abs(d) / 300); }, { passive: true });
  const end = () => { if (!d) return; g.style.transform = g.style.opacity = ""; if (g.isConnected) move(g, [{ transform: `translateX(${d}px)` }, { transform: "none" }], 300); d = 0; }; g.addEventListener("touchend", end); g.addEventListener("touchcancel", end);
}

/* ---------- Prévision ---------- */
function unfold(c, s) { // l'éventail part de la ligne du milieu et s'ouvre
  const read = p => p.getAttribute("d").match(/-?\d+(?:\.\d+)?/g).map(Number), P = all(s, "path"), mid = P.find(p => p.getAttribute("fill") === "none"), fans = P.filter(p => p !== mid).map(p => ({ p, d: p.getAttribute("d"), v: read(p) })); if (!mid || !fans.length) return;
  const m = read(mid), md = mid.getAttribute("d"), n = m.length / 2, y0 = m[1], dot = s.querySelector("circle"), cy = +dot.getAttribute("cy"), atEnd = Math.abs(cy - m.at(-1)) < 1;
  const set = f => { const M = i => y0 + (m[2 * i + 1] - y0) * f; if (atEnd && +dot.getAttribute("cx") > m.at(-2) - 1) dot.setAttribute("cy", f === 1 ? cy : M(n - 1)); for (const { p, d, v } of fans) { if (f === 1) { p.setAttribute("d", d); continue; } let t = ""; for (let i = 0; i < 2 * n; i++) { const c = M(i < n ? i : 2 * n - 1 - i); t += (i ? "L" : "M") + v[2 * i] + " " + (c + (v[2 * i + 1] - c) * f).toFixed(1); } p.setAttribute("d", t + "Z"); }
    mid.setAttribute("d", f === 1 ? md : m.reduce((t, _, i) => i % 2 ? t : t + (i ? "L" : "M") + m[i] + " " + M(i / 2).toFixed(1), "")); };
  c.go.push([() => set(0), () => run(1500, set)]);
}
function prev(box, cards) {
  const [a, b] = cards, s = box.querySelector(".fan"); if (!s) return; roll(a, box.querySelector(".lead .num"), "prev"); unfold(a, s);
  for (const r of all(b, ".kv")) { const v = r.lastElementChild.textContent; if (!/^\d+ %$/.test(v)) continue; const m = el("div", "meter"), i = el("i"); i.style.width = val(v.replace("%", "")) + "%"; r.style.paddingBottom = "7px"; m.style.setProperty("--c", r.firstElementChild.textContent.startsWith("Finir") ? "var(--teal)" : "var(--pink)"); m.append(i); r.after(m); }
  all(box, ".yr").forEach((r, i) => r.style.setProperty("--i", i));
}

/* ---------- News ---------- */
const SRC = { fed: ["orange", "M4 9l8-5 8 5M5 20h14M6.5 9.5V17M12 9.5V17M17.5 9.5V17"], marches: ["blue", "M4 18l5-6 4 3 7-9M15 6h5v5"], francais: ["violet", "M5 5h14v11H11l-4 4v-4H5zM8.5 9h7M8.5 12h4"] };
function news(box) {
  const by = new Map(D.news.map(n => [n.link, n])), today = dayKey(Date.now()), yest = dayKey(Date.now() - 864e5), week = dayKey(Date.now() - 6 * 864e5), out = []; let name = "", c = null;
  for (const a of all(box, ".news")) {
    const n = by.get(a.getAttribute("href")), d = n ? dayKey(n.t) : "", t = d >= today ? "Aujourd'hui" : d === yest ? "Hier" : d > week ? "Cette semaine" : "Plus ancien"; if (t !== name || !c) { name = t; c = card(); c.append(el("h2", "", t)); out.push(c); }
    const [hue, path] = SRC[n?.tag] || SRC.marches, i = el("span", "src"), s = sv("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }), w = el("span"); s.append(sv("path", { d: path })); i.append(s); i.style.setProperty("--c", `var(--${hue})`); w.append(...a.childNodes); a.append(i, w);
    a.classList.add("r"); a.style.setProperty("--i", Math.min(9, c.childElementCount)); c.append(a);
  }
  if (out.length) box.replaceChildren(box.querySelector(".chips"), ...out); else return group(box); return out;
}

/* ---------- Portefeuille ---------- */
function donut(c) { // répartition : une couleur par placement, reprise sur sa ligne
  const hero = c.querySelector(".hero"), rows = all(c, ":scope>.meter").map(m => ({ m, r: m.previousElementSibling, p: parseFloat(m.firstElementChild.style.width) / 100 })); if (!hero || !rows.length) return;
  const R = 92, L = 2 * Math.PI * R, s = sv("svg", { viewBox: "0 0 240 240", class: "donut", role: "img", "aria-label": rows.map(x => x.r.querySelector(".kv>span").firstChild.textContent + " " + nf(x.p * 100, 0) + " %").join(", ") }), arcs = []; let a = 0;
  s.append(sv("circle", { cx: 120, cy: 120, r: R, fill: "none", stroke: "var(--well)", "stroke-width": 24 }));
  rows.forEach((x, i) => { const hue = `var(--${HUES[i % HUES.length]})`, q = sv("circle", { cx: 120, cy: 120, r: R, fill: "none", stroke: hue, "stroke-width": 24, transform: "rotate(-90 120 120)" }), dot = el("i", "dot"); x.m.style.setProperty("--c", hue); dot.style.setProperty("--c", hue); x.r.querySelector(".kv>span").prepend(dot); arcs.push([q, a, a + x.p]); a += x.p; s.append(q); });
  const set = f => arcs.forEach(([q, from, to]) => { const g = arcs.length > 1 ? 3 : 0, len = Math.max(0, (Math.min(to, f * a) - from) * L - g); q.setAttribute("stroke-dasharray", `${len.toFixed(1)} ${L.toFixed(1)}`); q.setAttribute("stroke-dashoffset", (-from * L - g / 2).toFixed(1)); q.setAttribute("opacity", len ? 1 : 0); }); set(1);
  const t = sv("text", { x: 120, y: 126, "text-anchor": "middle" }), u = sv("text", { x: 120, y: 150, "text-anchor": "middle", class: "s" }); t.textContent = hero.querySelector(".num").textContent; u.textContent = "au total, brut"; s.append(t, u); hero.replaceWith(s); c.go.push([() => set(0), () => run(1400, set)]); return t;
}
function curve(w) { // courbe Valeur / Versé
  const s = w.querySelector("svg"), p = s && all(s, "path").find(x => !x.hasAttribute("stroke-dasharray")); if (!p || w.classList.contains("well")) return; w.classList.add("well"); const q = p.getAttribute("d").match(/-?\d+(?:\.\d+)?/g), base = s.viewBox.baseVal.height - 24;
  p.before(sv("path", { d: p.getAttribute("d") + `L${q.at(-2)} ${base}L${q[0]} ${base}Z`, class: "under" })); p.setAttribute("pathLength", 1); p.setAttribute("class", "draw");
}
function pf(box, cards) {
  const c = cards.find(c => c.querySelector(".hero")), t = c && (donut(c) || c.querySelector(".hero .num")); if (t) roll(c, t, "pf" + box.querySelector(".chips [aria-pressed=true]")?.textContent);
  for (const k of all(box, ".key")) { const w = k.parentElement, o = w.parentElement; curve(w); if (!o.classList.contains("card")) new MutationObserver(() => { const k = o.querySelector(".key"); if (k) curve(k.parentElement); }).observe(o, { childList: true }); }
  for (const c of cards) if (/^(Mes gains|D'où vient)/.test(c.querySelector("h2")?.textContent || "")) all(c, ".kv>span:last-child").forEach(v => { const s = v.textContent[0]; if (s === "+" || s === "-") v.className = s === "+" ? "plus" : "minus"; });
}

/* ---------- Branchement : chaque page est rangée juste après avoir été dessinée ---------- */
const DO = { agenda, prev, pf }, see = new MutationObserver(l => { const k = new Set(l.map(r => r.target.id)); k.forEach(x => dress(x)); });
function dress(k, opening) {
  const box = $("#" + k); if (!box.childElementCount) return;
  let cards = [...box.children].filter(e => e.go);
  if (!cards.length || !box.dataset.ok || [...box.children].some(e => !e.go && !e.matches(".chips,.agv"))) {
    const sig = all(box, ":scope>.chips [aria-pressed=true],:scope>.agv [aria-pressed=true]").map(b => b.textContent).join() + (k === "prev" ? !!box.querySelector(".lead") : ""), fresh = opening || sig !== sigs[k]; sigs[k] = sig;
    try { cards = k === "news" && D ? news(box) : group(box); DO[k]?.(box, cards, fresh); } catch (e) { console.warn(e); } // au pire, la page reste lisible sans animation
    box.dataset.ok = 1; see.takeRecords(); all(box, ":scope>.chips,:scope>.agv").forEach(c => glide(c, k + c.className));
    if (!box.hidden) { if (fresh && !opening) enter(k, cards); else if (!opening) cards.forEach(c => c.live?.()); } cards.forEach(c => delete c.live);
  }
  see.takeRecords(); return cards;
}
SECS.forEach(k => { see.observe($("#" + k), { childList: true }); dress(k); });
const tab0 = tab; tab = k => {
  const from = $("#" + k).hidden; tab0(k); mark(); if (!from) return; move($("#title"), [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 300);
  if (SECS.includes(k)) { const c = dress(k, true); if (c) enter(k, c); }
};
const bar = el("i"); function mark() { const b = document.querySelector("nav [aria-selected=true]"); if (!b?.offsetWidth) return; bar.style.width = b.offsetWidth + "px"; bar.style.transform = `translateX(${b.offsetLeft}px)`; }
addEventListener("DOMContentLoaded", () => { $("nav").append(bar); mark(); }); addEventListener("resize", mark);
document.addEventListener("touchstart", () => {}, { passive: true }); // sans cela, l'iPhone n'affiche pas l'appui sur les boutons
})();
