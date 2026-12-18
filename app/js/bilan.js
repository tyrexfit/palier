/* ---------- Bilan ---------- */
const big = n => nf(n >= 10000 ? Math.round(n / 1000) : n) + (n >= 10000 ? ' k' : '');
/* Nom et consigne d'un badge, traduits ; les badges de kilos s'affichent dans l'unité choisie. */
const bW = kgs => imperial ? `${Math.round(toW(kgs))} lb` : `${kgs} kg`;
const bName = b => b.k === 'kg' ? tx('{w} de progrès', { w: bW(b.of) }) : tx(b.name);
const bHow = b => b.k === 'kg' ? tx(b.of === 2 ? 'Avance de {w} vers ton objectif (moyenne sur 7 jours).' : 'Avance de {w} vers ton objectif.', { w: bW(b.of) }) : tx(b.how);
/* Trophées : page à part dans Profil */
function trophees() {
  const L = Calc.badges(state, today()), n = L.filter(b => b.ok).length;
  const num = (b, v) => b.k === 'kg' ? nf(Calc.r1(toW(v)), toW(v) % 1 && v < b.of ? 1 : 0) : big(v);
  view.innerHTML = `${subHead(tx('Trophées'))}<p class="mut">${tx('Tes badges')}</p><div class="hero">${n} <small>${tx('sur {n}', { n: L.length })}</small></div><p class="mut small" style="margin-top:4px">${tx('Touche un badge pour savoir comment le gagner.')}</p>
    <section class="badges">${L.map((b, i) => `<button class="badge${b.ok ? ' ok' : ''}" data-b="${i}" aria-label="${esc(bName(b))}, ${b.ok ? tx('débloqué') : tx('{a} sur {b}', { a: num(b, b.n), b: num(b, b.of) })}"><span class="medal" aria-hidden="true">${b.icon}</span><b>${bName(b)}</b>${b.ok ? `<small>${tx('Débloqué')}</small>` : `<small>${num(b, b.n)} / ${num(b, b.of)}</small><i class="bar"><i style="width:${b.n / b.of * 100}%"></i></i>`}</button>`).join('')}</section>`;
  view.querySelectorAll('[data-b]').forEach(x => x.onclick = () => { const b = L[x.dataset.b]; toast(`${b.icon} ${bHow(b)}`, 3500); });
  $('#pb').onclick = () => { pview = null; render(); };
}
/* Verdict de la semaine [titre, texte] : page Bilan (Profil) et carte du lundi sur Jour */
/* Ajustement de la semaine : réservé à Premium quand l'abonnement existe. Le bilan lui-même reste gratuit. */
const lockAdj = () => ABO && !premium;
function verdictOf(b) {
  const p = state.plan, pt = state.profile;
  const V = {
    pesees: ['Pas encore assez de pesées', txn(b.nW, '{n} sur les 7 derniers jours, il en faut au moins 4. Pèse-toi le matin à jeun.', '{n} sur les 7 derniers jours, il en faut au moins 4. Pèse-toi le matin à jeun.')],
    precedente: ['Première semaine en cours', tx('Il faut deux semaines de pesées pour comparer. Continue comme ça.')],
    recent: ['On laisse le plan agir', tx('Ton plan est récent. Un ajustement sera possible à partir du {d}.', { d: dt(Calc.addDays(state.planDate, 14)) })],
    calories: ['Encore une semaine de pesées', tx('Avec 3 semaines de pesées, je peux juger ton plan sur ton poids seul. Ou note tes repas au moins 5 jours sur 7 : c’est plus précis.')],
    ecart: ['Le plan n’a pas encore été suivi', tx('Ta moyenne de calories s’écarte de plus de 10 % de l’objectif. Vise d’abord la régularité avant de changer les chiffres.')],
    ok: ['Tu es dans le rythme', b.weightOnly ? tx('On ne change rien cette semaine. Jugé sur ton poids des deux dernières semaines.') : tx('On ne change rien cette semaine.')],
    plancher: ['Tu es au minimum de calories', tx('Je ne descends pas plus bas. Marche davantage ou choisis un rythme plus doux dans le profil.')],
    ajuster: [b.delta > 0 ? 'On remonte un peu les calories' : 'On baisse un peu les calories', b.weightOnly
      ? tx(b.delta > 0 ? 'Sur deux semaines, ton poids évolue de {a} par semaine, pour {b} prévus. Jugé sur ton poids seul, faute de repas notés : si tu manges déjà plus que ton objectif, garde ton plan.' : 'Sur deux semaines, ton poids évolue de {a} par semaine, pour {b} prévus. Jugé sur ton poids seul, faute de repas notés : si tu manges déjà moins que ton objectif, garde ton plan.', { a: sw(b.trend, 2), b: sw(p.rate, 2) })
      : tx('Ton poids évolue de {a} par semaine, pour {b} prévus.', { a: sw(b.change ?? 0, 2), b: sw(p.rate, 2) })]
  }[b.reason || b.status];
  return V && [tx(V[0]), V[1]];
}
function bilan() {
  const t = today(), b = Calc.weekly(state, t), p = state.plan, pt = state.profile, V = verdictOf(b);
  const day7 = (n, txt) => `${n ? txt : '–'}<small>${txn(n, '{n} jour noté sur 7', '{n} jours notés sur 7')}</small>`;
  view.innerHTML = `<p class="mut">${tx('Du {a} au {b}', { a: dt(b.from), b: dt(b.end) })}</p><section class="verdict">${rex('side', b.status === 'attente')}<h1>${V[0]}</h1><p>${V[1]}</p>${b.status === 'ajuster' ? (lockAdj() ? `<p class="small mut" style="margin-top:8px">${tx('Premium ajuste ton objectif chaque semaine, d’après ton poids et tes repas.')}</p><button class="btn" id="adjP">${CROWN} ${tx('Ajuster avec Premium')}</button>` : `<button class="btn" id="adj">${tx('Passer à {k} kcal ({d})', { k: nf(b.newKcal), d: signed(b.delta, 0) })}</button>`) : ''}</section>
    <section class="card"><dl><dt>${tx('Poids moyen')}</dt><dd>${day7(b.nW, wt(b.avg ?? 0))}</dd>
    <dt>${tx('Évolution')}</dt><dd>${b.change === null ? '–' : sw(b.change, 2)}<small>${p.rate ? tx('{w} prévus', { w: sw(p.rate, 2) }) : tx('stable prévu')}</small></dd>
    <dt>${tx('Calories')}</dt><dd>${day7(b.nK, nf(b.kcal ?? 0) + ' kcal')}</dd>
    <dt>${tx('Protéines atteintes')}</dt><dd>${day7(b.nP, tx('{n} j', { n: b.pHit }))}</dd><dt>${tx('Pas par jour')}</dt><dd>${day7(b.nS, nf(b.steps ?? 0))}</dd></dl></section>`;
  if ($('#adjP')) $('#adjP').onclick = aboOpen;
  if ($('#adj')) $('#adj').onclick = () => {
    const old = state, w = b.avg;
    state = { ...state, planDate: t, plan: { ...p, kcal: b.newKcal, ...Calc.macros(b.newKcal, pt, w) } };
    if (save()) { toast(tx('Nouvel objectif enregistré')); render(); } else state = old;
  };
}

/* ---------- Mes stats (Premium) ---------- */
const monthName = m => { const d = new Date(m + '-15T12:00'), y = m.slice(0, 4) !== today().slice(0, 4); return d.toLocaleDateString(LOC(), y ? { month: 'short', year: '2-digit' } : { month: 'long' }); };
function stats() {
  const pitch = tx('Tes chiffres mois par mois, ta dépense réelle calculée sur ton poids et tes repas, tes records en salle, et l’export de tout ton suivi dans un tableur.');
  if (!premium && !ABO) { view.innerHTML = `<span class="pbadge soon">${tx('Bientôt dans Dinokal Premium')}</span><p class="mut" style="margin-top:8px">${pitch}</p>`; return; }
  const t = today(), R = Calc.realTdee(state, t), RC = Calc.recal(state, t), M = Calc.months(state, t), G = Calc.regularity(state, t), REC = Calc.records(state, t), pl = state.plan;
  const tdee = R.ok ? `<div class="hero">${nf(R.kcal)} <small>${tx('kcal par jour')}</small></div>
      <p class="small mut">${tx('Sur tes 4 dernières semaines : {k} kcal notées par jour en moyenne, et un poids qui évolue de {w} par semaine.', { k: nf(R.intake), w: sw(R.perWeek, 2) })}${pl.tdee ? ' ' + tx('Ton plan l’estimait à {t} kcal.', { t: nf(pl.tdee) }) : ''}</p>
      <p class="small mut">${tx('Si tu oublies de noter des repas, ce chiffre sort trop bas.')}</p>${RC && Math.abs(RC.kcal - pl.kcal) >= 50 ? `<button class="btn" id="recal" style="margin-top:12px">${tx('Recaler mon plan sur {k} kcal par jour', { k: nf(RC.kcal) })}</button>
      <p class="small mut" style="margin-top:6px">${tx('Tu gardes ton rythme visé, avec des calories calées sur ce que tu dépenses vraiment.')}</p>` : ''}`
    : `<p>${tx('Il me faut 4 semaines de pesées et au moins 20 jours de repas notés sur les 28 derniers.')}</p><p class="small mut" style="margin-top:4px">${txn(R.n, 'Pour l’instant : {n} jour noté.', 'Pour l’instant : {n} jours notés.')}</p>`;
  const months = M.length ? `<h2>${tx('Mois par mois')}</h2><section class="card"><table class="mtab"><thead><tr><th>${tx('Mois')}</th><th>${tx('Poids')}</th><th>${tx('Kcal')}</th><th>${tx('Pas')}</th><th>${tx('Séances')}</th></tr></thead><tbody>${M.map(m => `<tr><td>${monthName(m.m)}</td>
      <td>${m.w === null ? '–' : wt(m.w)}${m.dw === null ? '' : `<small class="mut" style="display:block">${sw(m.dw)}</small>`}</td><td>${m.k === null ? '–' : nf(m.k)}</td><td>${m.s === null ? '–' : nf(Math.round(m.s / 100) * 100)}</td><td>${m.ses || '–'}</td></tr>`).join('')}</tbody></table>
      <p class="small mut" style="margin-top:8px">${tx('Moyennes des jours notés. Sous le poids : l’écart avec le mois d’avant.')}</p></section>` : '';
  const rec = REC.length ? `<h2>${tx('Records')}</h2><section class="card list">${REC.map(r => `<div class="frow"><span>${esc(r.n)}<small>${tx('le {d} · force estimée {k} sur 1 répétition', { d: dt(r.d), k: wt(r.e, 0) })}</small></span><b>${r.r} × ${wt(r.k, imperial ? 0 : r.k % 1 ? 1 : 0)}</b></div>`).join('')}</section>` : '';
  const html = `<h2 style="margin-top:0">${tx('Ta dépense réelle')}</h2><section class="card">${tdee}</section>
    ${months}
    <h2>${tx('Les 30 derniers jours')}</h2><section class="card"><dl><dt>${tx('Pesées')}</dt><dd>${G.w} / 30</dd><dt>${tx('Repas notés')}</dt><dd>${G.k} / 30</dd><dt>${tx('Séances')}</dt><dd>${G.ses}</dd><dt>${tx('Pas par jour')}</dt><dd>${G.s === null ? '–' : nf(Math.round(G.s / 10) * 10)}</dd></dl></section>
    ${rec}
    <h2>${tx('Exporter')}</h2><section class="card"><p>${tx('Une ligne par jour : poids, calories, macros, pas, mensurations et séances. S’ouvre dans Excel, Numbers ou Google Sheets.')}</p><button class="btn" id="csv" style="margin-top:12px">${tx('Exporter en tableur')}</button></section>`;
  if (!premium) { // tes vraies stats, floutées : on voit ce qu'on gagnerait
    view.innerHTML = `<div class="peek"><div class="peekin" aria-hidden="true" inert>${html.replace('id="csv"', '').replace('id="recal"', '')}</div>
      <section class="card peekcta"><span class="pbadge">${CROWN} Premium</span><h2>${tx('Tes stats t’attendent')}</h2><p class="mut small">${pitch}</p><button class="btn" data-abo style="margin-top:12px">${tx('Découvrir Premium')}</button></section></div>`;
    view.querySelector('[data-abo]').addEventListener('click', aboOpen);
    return;
  }
  view.innerHTML = html;
  if ($('#recal')) $('#recal').onclick = () => { const o = state; state = { ...state, plan: RC, planDate: t }; if (save()) { toast(tx('Plan recalé')); stats(); } else state = o; };
  $('#csv').onclick = async () => {
    const comma = DEC() === ',', w = wU(), l = lU();
    const head = [tx('Date'), `${tx('Poids')} (${w})`, tx('Calories'), `${tx('Protéines')} (g)`, `${tx('Glucides')} (g)`, `${tx('Lipides')} (g)`, tx('Pas'),
      `${tx('Tour de taille')} (${l})`, `${tx('Tour de cou')} (${l})`, `${tx('Tour de hanches')} (${l})`, tx('Séance'), tx('Séries'), `${tx('Volume')} (${w})`];
    const text = Calc.csv(state, t, { sep: comma ? ';' : ',', dec: DEC(), head, w: toW, l: toL });
    if (await giveFile(new File([text], `dinokal-${t}.csv`, { type: 'text/csv' }))) toast(tx('Tableur exporté'));
  };
}

/* ---------- Conseils ---------- */
const SRC = {
  iraki: ['Iraki et coll., 2019', 'https://pubmed.ncbi.nlm.nih.gov/31247944/'], morton: ['Morton et coll., 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
  helms: ['Helms et coll., 2014', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492'], garthe: ['Garthe et coll., 2011', 'https://pubmed.ncbi.nlm.nih.gov/21558571/'],
  murphy: ['Murphy et Koehler, 2022', 'https://pubmed.ncbi.nlm.nih.gov/34623696/'], volume: ['Revue sur le volume, 2022', 'https://pubmed.ncbi.nlm.nih.gov/35291645/'],
  freq: ['Schoenfeld et coll., 2016', 'https://pubmed.ncbi.nlm.nih.gov/27102172/'], crea: ['ISSN, position sur la créatine', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5469049/'],
  nice: ['NICE, NG246', 'https://www.nice.org.uk/guidance/ng246/chapter/identifying-and-assessing-overweight-obesity-and-central-adiposity'], pas: ['Paluch et coll., 2022', 'https://pubmed.ncbi.nlm.nih.gov/35247352/'],
  usda: ['MyFoodData, d’après l’USDA', 'https://myfooddata.com/articles/foods-highest-in-protein.php']
};
function conseils() {
  const me = state.profile, g = cgoal || me.goal, t = today(), w = Calc.avg7(state.entries, t) ?? Calc.lastWeight(state.entries, t) ?? 75;
  const p = g === me.goal ? me : { ...me, goal: g, target: w, pace: 0.1 }, z = g === 'recomp' ? null : Calc.paceZones(p, w);
  const pl = g === me.goal ? state.plan : Calc.computePlan({ ...p, pace: z?.suggest, target: w + (g === 'prise' ? 5 : -5) }, w);
  const ref = Calc.refWeight(p, w), lo = Math.round(ref * 1.6 / 5) * 5, hi = Math.round(ref * 2.2 / 5) * 5, gap = pl.kcal - pl.tdee;
  const card = (title, big, text, ...src) => `<section class="card tipc"><h2>${tx(title)}</h2>${big ? `<p class="range">${big}</p>` : ''}<p>${text}</p>${src.length ? `<p class="src">${tx('Source :')} ${src.map(k => `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${tx(SRC[k][0])}</a>`).join(', ')}</p>` : ''}</section>`;
  const kcal0 = { prise: 'Vise un surplus modéré, de 10 à 20 % au-dessus de ta dépense. Manger beaucoup plus ajoute surtout du gras.', perte: 'Au-delà de 500 kcal de déficit par jour, la force tient, mais prendre du muscle devient difficile.', recomp: 'Reste proche de ta dépense. C’est plus lent, et ça marche surtout si tu débutes, si tu reprends ou si tu as du gras à perdre.' }[g], kcal = tx(kcal0);
  const prot0 = { prise: 'Le gain de muscle plafonne en moyenne vers 1,6 g par kilo. Aller jusqu’à 2,2 g laisse une marge, plus n’apporte rien de clair.', perte: 'En déficit, vise le haut de la fourchette, surtout si tu es déjà sec : ça aide à garder ton muscle.', recomp: 'Vise le milieu ou le haut de la fourchette : tu construis du muscle sans surplus de calories.' }[g], prot = tx(prot0);
  view.innerHTML = `<div class="row between"><h1>${tx('Conseils pour toi')}</h1>${rex('mini')}</div>
    <div class="seg" style="margin-top:12px" role="group" aria-label="${tx('Objectif')}">${[['perte', 'Perte'], ['prise', 'Prise'], ['recomp', 'Recompo']].map(([v, l]) => `<button data-g="${v}" aria-pressed="${g === v}">${tx(l)}</button>`).join('')}</div>
    ${g === me.goal ? '' : `<p class="mut small" style="margin:0 4px 12px">${tx('Chiffres calculés pour toi, à titre d’exemple. Ton plan ne change pas.')}</p>`}
    ${noel ? card('Repas de fêtes', '', tx('Un gros repas ne fait pas grossir en une soirée. Le poids qui monte le lendemain, c’est surtout de l’eau et du sel : il redescend en quelques jours. Profite, puis reprends ton plan normal dès le repas suivant, sans sauter de repas pour compenser.')) : ''}
    ${card('Protéines par jour', tx('{a} à {b}', { a: lo, b: `${hi} g` }), `${prot} ${tx('Ton objectif : {n} g.', { n: pl.p })}`, ...(g === 'perte' ? ['morton', 'helms'] : ['morton', 'iraki']))}
    ${card('Protéines par repas', tx('{a} à {b}', { a: Math.round(ref * .4 / 5) * 5, b: `${Math.round(ref * .55 / 5) * 5} g` }), tx('Sur 3 à 6 repas. Le total de la journée compte plus que l’heure exacte.'), 'iraki')}
    ${card('Où les trouver', '', `${tx('Protéines pour 100 g, en valeurs arrondies. L’étiquette fait foi.')}<table><tbody>${[['Blanc de poulet cuit', 31], ['Thon en boîte, égoutté', 25], ['Œufs entiers (2 environ)', 12], ['Yaourt grec', 10], ['Lentilles cuites', 9]].map(([a, b]) => `<tr><td>${tx(a)}</td><td>${b} g</td></tr>`).join('')}</tbody></table>`, 'usda')}
    ${card('Calories par jour', `${nf(pl.kcal)} kcal`, `${gap ? tx('Soit {d} kcal par rapport à ta dépense estimée.', { d: signed(gap, 0) }) + ' ' : ''}${kcal}`, g === 'prise' ? 'iraki' : 'murphy')}
    ${z ? card('Rythme par semaine', tx('{a} à {b}', { a: nf(toW(z.lo), 2), b: `${nf(toW(z.hi), 2)} ${wU()}` }), tx(g === 'prise' ? (me.level === 'avance' ? 'À ton niveau, le muscle vient lentement : reste à 0,25 % de ton poids ou moins.' : 'Soit 0,25 à 0,5 % de ton poids. Si ton tour de taille grimpe vite, ralentis.') : 'La recherche conseille 0,5 à 1 % du poids. Chez des athlètes, 0,7 % a mieux préservé le muscle que 1,4 %. L’app te garde du côté prudent.'), ...(g === 'prise' ? ['iraki'] : ['helms', 'garthe'])) : ''}
    ${card('Musculation', tx('12 à 20 séries'), tx('Par muscle et par semaine si tu es entraîné, en passant chaque muscle au moins deux fois. Si tu débutes, moins suffit. Ajoute des charges ou des répétitions petit à petit, et n’insiste pas sur une articulation douloureuse.'), 'volume', 'freq')}
    ${card('Lipides par jour', `${pl.f} g`, tx('La fourchette conseillée va de 0,5 à 1,5 g par kilo. Le reste des calories vient des glucides, utiles pour t’entraîner fort.'), 'iraki')}
    ${card('Créatine', tx('3 à 5 g par jour'), tx('Facultative. C’est l’un des compléments les mieux étudiés pour la force et le muscle. Elle peut faire monter la balance à cause de l’eau. Problème de reins ou traitement : demande à ton médecin.'), 'crea')}
    ${card('Marche', `${nf(pl.steps)} ${tx('pas')}`, tx('Le bénéfice santé plafonne vers 8 000 à 10 000 pas avant 60 ans, et 6 000 à 8 000 ensuite.'), 'pas')}
    ${card('Tour de taille', tx('Moins de {c}', { c: len(me.height / 2, toL(me.height / 2) % 1 ? 1 : 0) }), tx('Garde-le sous la moitié de ta taille. Note-le une fois par semaine dans Mesures.'), 'nice')}
    <p class="mut small" style="margin-top:16px">${tx('Ces repères valent pour des adultes en bonne santé. Ils ne remplacent pas un avis médical.')}</p>`;
  view.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { cgoal = b.dataset.g; render(false); });
}
