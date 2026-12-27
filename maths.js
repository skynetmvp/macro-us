"use strict";
// Fenêtre « Comprendre le calcul » : le raisonnement de la prévision, avec ses formules écrites en LaTeX et les chiffres du jour.
(() => {
const SYM = { alpha: "α", beta: "β", gamma: "γ", omega: "ω", mu: "μ", phi: "φ", sigma: "σ", epsilon: "ε", theta: "θ", times: "×", cdot: "·", le: "≤", ge: "≥", in: "∈", approx: "≈", infty: "∞", mid: "|", dots: "…", pm: "±" };
const BIG = { sum: "∑", int: "∫" }, FN = ["ln", "min", "max"], HAT = { hat: "^", bar: "¯", tilde: "~" };
/* Petit traducteur LaTeX vers MathML, que l'iPhone affiche sans bibliothèque ni connexion */
function tex(src) {
  const T = src.match(/\\text\{[^}]*\}|\\[a-zA-Z]+|\\.|\d+(?:,\d+)?|[^\s]/g); let i = 0;
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"), row = a => a.length === 1 ? a[0] : `<mrow>${a.join("")}</mrow>`;
  const list = end => { const out = []; while (i < T.length && T[i] !== end) out.push(full()); i++; return row(out); };
  const arg = () => T[i] === "{" ? (i++, list("}")) : atom();
  function atom() {
    const t = T[i++], k = t[0] === "\\" ? t.slice(1) : "";
    if (t.startsWith("\\text{")) return `<mtext>${esc(t.slice(6, -1)).replace(/^ | $/g, "\u00a0")}</mtext>`;
    if (t === "{") return list("}");
    if (t === "(" || t === "[") { const end = t === "(" ? ")" : "]", a = list(end), o = c => `<mo stretchy="${/<mfrac/.test(a)}">${c}</mo>`; return `<mrow>${o(t)}${a}${o(end)}</mrow>`; } // un groupe entier, pour porter une puissance
    if (k === "frac") { const a = arg(), b = arg(); return `<mfrac>${a}${b}</mfrac>`; }
    if (k === "sqrt") return `<msqrt>${arg()}</msqrt>`;
    if (k === "ind") return `<mn style="font-weight:700">1</mn>`;
    if (k === "," || k === ";") return `<mspace width="${k === "," ? .2 : .9}em"></mspace>`;
    if (HAT[k]) return `<mover accent="true">${arg()}<mo stretchy="false">${HAT[k]}</mo></mover>`;
    if (BIG[k]) return `<mo largeop="true" movablelimits="false">${BIG[k]}</mo>`;
    if (FN.includes(k)) return `<mi>${k}</mi>${/[\^_(]/.test(T[i] || "(") ? "" : `<mspace width=".17em"></mspace>`}`;
    if (SYM[k]) return /[α-ω∞]/.test(SYM[k]) ? `<mi>${SYM[k]}</mi>` : `<mo>${SYM[k]}</mo>`;
    if (/\d/.test(t)) return `<mn>${t}</mn>`;
    return /[a-zA-Z]/.test(t) ? `<mi>${t}</mi>` : `<mo stretchy="false">${t === "-" ? "−" : esc(k || t)}</mo>`;
  }
  function full() {
    const lim = /^\\(sum|min|max)$/.test(T[i]) && /[\^_]/.test(T[i + 1] || ""), b = atom(); let lo, hi;
    while (T[i] === "_" || T[i] === "^") { if (T[i++] === "_") lo = arg(); else hi = arg(); }
    const [a, c, d] = lim ? ["munder", "mover", "munderover"] : ["msub", "msup", "msubsup"];
    return lo && hi ? `<${d}>${b}${lo}${hi}</${d}>` : lo ? `<${a}>${b}${lo}</${a}>` : hi ? `<${c}>${b}${hi}</${c}>` : b;
  }
  return list();
}
document.head.append(Object.assign(document.createElement("style"), { textContent: `
.calc h3{font-size:18px;line-height:1.25;margin:30px 0 0}.calc p{margin:8px 0;font-size:16px}
.calc .fx{background:var(--paper);border-radius:12px;padding:12px 14px;margin:12px 0;overflow-x:auto;overflow-y:hidden}.calc .fx math{font-size:18px;display:block;width:max-content;margin:0 auto;padding:3px 0}.calc .fx math+math{margin-top:10px}
.calc p math{font-size:1.06em}.calc dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:10px 0;font-size:15px;color:var(--soft)}.calc dt{color:var(--ink)}.calc dd{margin:0}
.calc .now{border-top:1px solid var(--rule);border-bottom:1px solid var(--rule);padding:10px 0;margin:12px 0;font-size:15px;font-variant-numeric:tabular-nums}` }));

window.calcul = P => {
  const b = $("#sheet"), bar = el("div", "bar"), x = el("button", "", "Fermer"), box = el("div", "calc"); x.onclick = () => $("#dlg").close(); bar.append(el("h2", "", "Comprendre le calcul"), x);
  const m = s => `<math>${tex(s)}</math>`, rich = s => s.replace(/\$([^$]+)\$/g, (_, f) => m(f)), n = (v, d = 1, s) => nf(v, d, s);
  const h = t => box.append(el("h3", "", t)), html = (tag, c, s) => { const e = el(tag, c); e.innerHTML = rich(s); box.append(e); }, p = s => html("p", "", s), now = s => html("p", "now", "<b>Aujourd'hui.</b> " + s);
  const f = (...a) => { const e = el("div", "fx"); e.tabIndex = 0; e.setAttribute("role", "group"); e.setAttribute("aria-label", "Formule"); e.innerHTML = a.map(s => `<math display="block">${tex(s)}</math>`).join(""); box.append(e); };
  const dl = a => html("dl", "", a.map(([k, v]) => `<dt>$${k}$</dt><dd>${v}</dd>`).join(""));
  const A = P.par, V = P.vol, t = P.test, q = P.days.at(-1).q, more = A.mu != null, phi = A.a + A.g / 2 + A.b, B = P.cal.boost, H = P.days.length;
  const day = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" });

  p(`Personne ne sait calculer le prochain cours du S&amp;P 500. Ce qu'on sait estimer, c'est la <b>loi de probabilité</b> de son rendement sur ${H} séances. Voici le raisonnement, dans l'ordre du programme.`);

  h("1. Passer du cours au rendement");
  p("On travaille sur le rendement logarithmique, parce que les rendements de plusieurs séances s'additionnent. On le coupe en deux : une tendance et une surprise.");
  f("r_t = \\ln \\frac{P_t}{P_{t-1}} = \\mu + \\epsilon_t");
  p("La tendance $\\mu$ se mesure très mal sur quelques années. On la ramène donc vers 6 % par an, comme une crédibilité avec $K = 2520$ séances (10 ans).");
  f("\\mu = \\frac{\\sum_t r_t + K \\mu_0}{n + K} \\;\\; \\mu_0 = \\frac{6 \\text{ %}}{252}");
  if (more) now(`$\\mu$ = ${n(A.mu, 3, true)} % par séance, soit environ ${n(A.mu * 252, 1, true)} % par an.`);

  h("2. Couper la surprise en trois");
  p("Le signe de la surprise est presque impossible à prévoir. Sa taille, si : les grosses séances arrivent en groupe.");
  f("\\epsilon_t = \\sqrt{h_t \\, m_t} \\, z_t");
  dl([["h_t", "la variance attendue, connue la veille au soir"], ["m_t", "l'effet du calendrier : CPI, emploi, Fed"], ["z_t", "le choc pur, de moyenne nulle"]]);

  h("3. L'agitation : le GARCH");
  p("La variance de demain dépend de celle d'aujourd'hui et du choc qu'on vient de prendre. La version GJR ajoute un terme qui ne compte que les baisses, car elles inquiètent plus que les hausses.");
  f("h_{t+1} = \\omega + (\\alpha + \\gamma \\, \\ind_{e_t < 0}) \\, e_t^2 + \\beta h_t", "e_t = \\sqrt{h_t} \\, z_t");
  dl([["\\omega", "un plancher, qui ramène vers la normale"], ["\\alpha", "l'effet d'un choc, hausse ou baisse"], ["\\gamma", "le supplément si c'est une baisse"], ["\\beta", "la mémoire de l'agitation passée"]]);
  now(`$\\alpha$ = ${n(A.a, 3)}, $\\gamma$ = ${n(A.g, 3)}, $\\beta$ = ${n(A.b, 3)}. ${A.a < .01 ? "Avec $\\alpha$ proche de zéro, une hausse n'ajoute presque pas d'agitation : seules les baisses comptent." : "Une baisse pèse $\\alpha + \\gamma$ = " + n(A.a + A.g, 3) + ", une hausse seulement $\\alpha$."}`);
  if (more) { const next = (e, down) => Math.sqrt(A.lt ** 2 * (1 - phi) + (A.a + (down ? A.g : 0)) * e * e * 252 * A.sz ** 2 + A.b * V.garch ** 2);
    p(`Exemple : le GARCH voit ${n(V.garch)} % d'agitation par an. Après une surprise de -2 %, il passerait à <b>${n(next(2, true))} %</b>. Après +2 %, à <b>${n(next(2, false))} %</b>.`); }
  p("L'agitation revient ensuite vers sa moyenne $\\bar{h}$, à une vitesse donnée par la persistance $\\phi$ :");
  f("\\phi = \\alpha + \\frac{\\gamma}{2} + \\beta \\;\\; \\bar{h} = \\frac{\\omega}{1 - \\phi}", "E[h_{t+k}] \\approx \\bar{h} + \\phi^{k-1} (h_{t+1} - \\bar{h})");
  now(`$\\phi$ = ${n(phi, 3)}. La moitié d'un écart à la moyenne disparaît en ${n(Math.log(.5) / Math.log(phi), 0)} séances ($\\ln 0,5 / \\ln \\phi$).${more ? ` Le niveau moyen est de ${n(A.lt)} % par an.` : ""}`);

  h("4. Trouver les paramètres");
  p("On cherche $\\theta = (\\alpha, \\gamma, \\beta)$ qui rend les séances observées depuis 2011 les plus vraisemblables. La loi de Student à 6 degrés de liberté évite qu'un seul krach dicte tout. $\\omega$ se déduit de la variance moyenne.");
  f("\\min_{\\theta} \\sum_t [ \\frac{1}{2} \\, \\ln h_t + \\frac{7}{2} \\, \\ln ( 1 + \\frac{e_t^2}{4 h_t} ) ]");

  h("5. Ajouter l'avis des options");
  p(`Le GARCH regarde en arrière. Les options regardent devant : leur prix contient l'agitation attendue. ${H} séances font 14 jours, donc on interpole entre le VIX à 9 jours et celui à 30 jours.`);
  f("\\sigma^2 = \\frac{1}{14} ( 9 \\cdot \\frac{16}{21} \\text{VIX}_9^2 + 30 \\cdot \\frac{5}{21} \\text{VIX}_{30}^2 )");
  p("On met $\\sigma^2$ à l'échelle du GARCH, car les options coûtent en général plus que l'agitation réelle. Cela donne $v_t$. Puis on prend la moyenne géométrique des deux avis. Le poids des options s'efface de 5 % par séance.");
  f("\\tilde{h}_{t+j} = h_{t+j} ( \\frac{v_t}{h_{t+1}} )^{w_j}", "w_j = 0,5 \\times 0,95^{j-1}");
  now(`GARCH ${n(V.garch)} %, options ${n(V.options)} %. Mélange : $\\sqrt{${n(V.garch)} \\times ${n(V.options)}}$ = <b>${n(V.now)} %</b> par an.`);

  h("6. Tenir compte du calendrier");
  p("On compare $M$, la moyenne de $z^2$, entre les jours de publication et les jours ordinaires. Comme il y a peu d'exemples, on applique une crédibilité $n / (n + 30)$, sans jamais descendre sous 1.");
  f("m = 1 + \\frac{n}{n + 30} ( \\frac{M_{\\text{pub}}}{M_{\\text{ord}}} - 1 )");
  now(`$m$ vaut ${n(B.cpi, 2)} pour le CPI, ${n(B.jobs, 2)} pour l'emploi et ${n(B.fomc, 2)} pour la Fed. Les mouvements grandissent de $\\sqrt{m}$, donc de ${n((Math.sqrt(B.jobs) - 1) * 100, 0)} % un jour d'emploi.`);

  h("7. Simuler 60 000 avenirs");
  p(`Il n'existe pas de formule simple pour la loi à ${H} séances, puisque l'agitation change en route. On la simule donc. Chaque $z$ est tiré au hasard parmi ${more ? "les " + n(A.nz, 0) : "les"} chocs réels du passé, krachs compris, et non dans une loi normale.`);
  f("R_j = R_{j-1} + \\mu + \\sqrt{\\tilde{h}_{t+j} \\, m_{t+j}} \\, z_j", `S = e^{R_{${H}}} - 1`);
  p("Chaque trait du graphique est une suite $R_1, R_2, \\dots$ Après une baisse simulée, l'agitation de ce scénario monte : c'est ce qui creuse le bas du graphique.");

  h("8. Lire le résultat");
  p("Les $N$ = 60 000 arrivées donnent directement la fourchette, la probabilité de hausse et la perte moyenne des 5 % de scénarios les pires.");
  f("[ q_{10 \\text{ %}} , q_{90 \\text{ %}} ] \\;\\; p = \\frac{1}{N} \\sum_{i=1}^N \\ind_{S_i > 0}", "\\text{ES} = E[ S \\mid S \\le q_{5 \\text{ %}} ]");
  now(`Fourchette de ${n(q[2], 1, true)} à ${n(q[6], 1, true)} %, $p$ = ${n(P.up * 100)} %, ES = ${n(P.es, 1, true)} %.`);
  if (more) { const s = V.now * Math.sqrt(H / 252), c = A.mu * H;
    p("Tu peux vérifier l'ordre de grandeur à la main, avec une simple loi normale :");
    f(`${H} \\mu \\pm 1,28 \\, \\sigma \\sqrt{\\frac{${H}}{252}}`);
    p(`On obtient ${n(c - 1.2816 * s, 1, true)} à ${n(c + 1.2816 * s, 1, true)} %, et une ES de ${n(c - 2.0627 * s, 1, true)} %. L'écart avec le modèle vient de ce que la loi normale ignore : les krachs, et l'agitation qui monte quand ça baisse.`); }

  h("9. Vérifier sur le passé");
  p(`Le modèle a été rejoué sur ${n(t.n, 0)} dates depuis ${day(t.from)}, avec seulement ce qu'on savait à chaque date. On note chaque prévision avec le CRPS : l'écart entre la loi prévue $F$ et le résultat réel $y$. Plus il est petit, mieux c'est.`);
  f("\\text{CRPS} = \\int_{-\\infty}^{\\infty} ( F(x) - \\ind_{y \\le x} )^2 \\, dx");
  p(`Résultat : ${n(t.gain.complet * 100)} % de mieux qu'une fourchette tirée du simple historique (GARCH seul ${n(t.gain.garch_seul * 100)} %, options seules ${n(t.gain.options_seules * 100)} %). C'est un petit gain. La fourchette à 80 % a contenu le vrai résultat dans ${n(t.in80 * 100, 0)} % des cas. Les périodes se chevauchent : il y en a environ ${n(t.n / H, 0)} vraiment distinctes.`);

  h("Ce que ces formules ne voient pas");
  p("Une guerre, une faillite ou un krach soudain. Le modèle donne une fourchette, pas une direction : la probabilité de hausse vient surtout de $\\mu$, la tendance de long terme. Les modèles de BlackRock et des hedge funds sont secrets. Celui-ci utilise des méthodes publiées de la même famille.");
  box.append(el("p", "meta", "Calculé à partir des données du Cboe, du Trésor américain, de la Fed de New York et du BLS. Ce n'est pas un conseil d'investissement."));
  b.replaceChildren(bar, box); if (!$("#dlg").open) $("#dlg").showModal(); b.parentNode.scrollTop = 0;
};
})();
