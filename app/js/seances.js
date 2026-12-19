/* ---------- Séances (onglet à part) ----------
   Plusieurs séances par jour (Calc.daySessions) : [{ t: type, x: exercices }].
   Les séances types (state.tpl) sont des modèles : nom, exercices, mode et nombre de séries.
   En lancer une propose en gris l'objectif du jour, calculé sur la dernière fois ; on coche ✓ ou on ajuste avec − et +.
   Seules les séries remplies sont enregistrées. Une séance enregistrée se rouvre depuis l'historique.
   La séance en cours est gardée sur le téléphone à chaque saisie : rien n'est perdu si l'app se ferme.
   Modes d'exercice (Calc.cleanEx) : 'r' répétitions × charge, 't' durée × charge, 'c' cardio : minutes et distance. */
// Charges gardées en kg et distances en km, montrées en kg/lb et km/mi ; 0 kg = poids du corps.
const loadNum = k => num1(Calc.r1(toW(k)));
const kgTxt = k => k ? `${loadNum(k)} ${wU()}` : tx('PDC');
const MI = 0.621371, toD = km => imperial ? km * MI : km, fromD = v => imperial ? v / MI : v, dU = () => imperial ? 'mi' : 'km';
const durTxt = s => s >= 60 ? `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
const distTxt = km => `${num1(Calc.r1(toD(km)))} ${dU()}`;
const setTxt = (z, m = 'r') => m === 't' ? (z[1] ? `${durTxt(z[0])} × ${kgTxt(z[1])}` : durTxt(z[0])) : m === 'c' ? (z[1] ? `${z[0]} min · ${distTxt(z[1])}` : `${z[0]} min`) : `${z[0]} × ${kgTxt(z[1])}`;
const modeOf = o => Calc.exMode(o?.m);
// Mode deviné d'après le nom, pour un exercice jamais fait.
function autoMode(n) {
  const k = Calc.norm(n);
  if (/\b(fente|lunge|zancada|afundo|avanco|ausfallschritt|split squat|affondi|affondo|uitvalspas|lunge|wykrok|przysiad bułgarski|lunge|bulgarian)/.test(k)) return 'r';
  if (/\b(gainage|plank|planche|chaise|wall sit|hollow|l sit|suspension|dead hang|plancha|prancha|cadeirinha|isometri|unterarmstutz|seitstutz|wandsitzen|sedia al muro|plank laterale|tenuta|zijplank|wall sit|deska|krzesełko|plank|duvarda oturma)/.test(k)) return 't';
  if (/\b(course|courir|footing|jogging|run|running|velo|bike|cycling|spinning|rameur|rower|rowing machine|elliptique|elliptical|corde a sauter|jump rope|natation|swim|danse|dance|zumba|tapis|treadmill|escalier|stair|marche|walk|hiit|cardio|correr|carrera|bici|ciclismo|eliptica|comba|natacion|nadar|baile|cinta|escalera|caminar|caminata|maquina de remo|corrida|caminhada|bicicleta|natacao|danca|esteira|escada|pular corda|eliptico|remo ergometro|laufen|lauf|joggen|gehen|spazier|radfahren|fahrrad|heimtrainer|rudergerat|crosstrainer|seilspringen|schwimmen|tanzen|laufband|treppe|wandern|corsa|camminata|cyclette|bici|vogatore|ellittica|scale|salto della corda|nuoto|danza|tapis roulant|nuotare|correre|hardlopen|wandelen|lopen|fietsen|hometrainer|roeimachine|crosstrainer|traplopen|touwtjespringen|zwemmen|dansen|loopband|bieganie|bieżnia|chodzenie|rowerek|rower|wioślarz|orbitrek|schody|skakanka|pływanie|taniec|koşu|yürüyüş|bisiklet|kürek|eliptik|merdiven|ip atlama|yüzme|dans)/.test(k)) return 'c';
  return 'r';
}
const TYPES_EN = ['Push', 'Pull', 'Legs', 'Upper body', 'Lower body', 'Full body', 'Chest and back', 'Arms and shoulders', 'Cardio'];
const TYPES = ['Push', 'Pull', 'Jambes', 'Haut du corps', 'Bas du corps', 'Full body', 'Pecs-dos', 'Bras-épaules', 'Cardio'];
// Toutes les séances, de la plus récente à la plus ancienne : { d, i (rang dans le jour), t, x }.
const sessions = () => Object.keys(state.entries).sort().reverse().flatMap(d => Calc.daySessions(state.entries[d]).map((g, i) => ({ d, i, t: g.t, x: g.x })).reverse());
const typeOf = g => g.t || tx('Séance');
const exoNames = () => [...new Map([...sessions().flatMap(g => g.x.map(o => o.n)), ...(state.exo || []).map(o => o.n), ...(state.tpl || []).flatMap(p => p.ex.map(o => o.n)), ...EXO_LIST.map(o => lx(o.fr, o.en))].map(n => [exKey(n), exLbl(n)])).values()];
/* Liste d'exercices (dans ce fichier, pour qu'elle arrive toujours avec le code qui s'en sert).
   Une ligne : nom français | nom anglais | mode (r répétitions, t durée, c cardio) | muscles surtout | muscles aussi.
   Muscles (Calc.MUSCLES) : pec pecs, dos dos (trapèzes et lombaires compris), epa épaules, bic biceps, tri triceps,
   avb avant-bras, qua quadriceps, isc ischios, fes fessiers, mol mollets, abs abdos.
   Les noms déjà proposés avant cette liste sont gardés tels quels, pour que l'historique s'y retrouve. */
const EXO_LIST = `Développé couché|Bench press|r|pec|tri,epa
Développé couché haltères|Dumbbell bench press|r|pec|tri,epa
Développé incliné barre|Incline bench press|r|pec|epa,tri
Développé incliné haltères|Incline dumbbell press|r|pec|epa,tri
Développé décliné|Decline bench press|r|pec|tri
Écarté haltères|Dumbbell fly|r|pec|epa
Écarté poulie|Cable fly|r|pec|epa
Pec deck|Pec deck|r|pec|
Presse pectorale|Chest press machine|r|pec|tri,epa
Pompes|Push-ups|r|pec|tri,epa,abs
Dips|Dips|r|pec,tri|epa
Tractions|Pull-ups|r|dos|bic,avb
Tractions supination|Chin-ups|r|dos,bic|avb
Tirage vertical|Lat pulldown|r|dos|bic
Tirage vertical prise serrée|Close-grip lat pulldown|r|dos|bic
Rowing barre|Barbell row|r|dos|bic,epa
Rowing haltère|Dumbbell row|r|dos|bic,epa
Tirage horizontal|Seated cable row|r|dos|bic,epa
Rowing assis machine|Machine row|r|dos|bic
T-bar row|T-bar row|r|dos|bic
Pull-over poulie|Straight-arm pulldown|r|dos|
Soulevé de terre|Deadlift|r|dos,fes,isc|qua,avb
Shrugs|Shrugs|r|dos|avb
Extension lombaire|Back extension|r|dos|fes,isc
Face pull|Face pull|r|epa|dos
Développé militaire|Overhead press|r|epa|tri,abs
Développé haltères assis|Seated dumbbell press|r|epa|tri
Développé Arnold|Arnold press|r|epa|tri
Élévations latérales|Lateral raises|r|epa|
Élévations latérales poulie|Cable lateral raises|r|epa|
Élévations frontales|Front raises|r|epa|pec
Oiseau|Reverse fly|r|epa|dos
Rowing menton|Upright row|r|epa|dos,bic
Curl biceps|Biceps curl|r|bic|avb
Curl barre|Barbell curl|r|bic|avb
Curl marteau|Hammer curl|r|bic,avb|
Curl incliné|Incline dumbbell curl|r|bic|
Curl pupitre|Preacher curl|r|bic|
Curl poulie|Cable curl|r|bic|avb
Curl concentré|Concentration curl|r|bic|
Extension triceps poulie|Triceps pushdown|r|tri|
Extension triceps corde|Rope pushdown|r|tri|
Barre au front|Skull crushers|r|tri|
Extension nuque haltère|Overhead triceps extension|r|tri|
Développé couché prise serrée|Close-grip bench press|r|tri|pec,epa
Dips sur banc|Bench dips|r|tri|pec,epa
Kickback triceps|Triceps kickback|r|tri|
Curl poignets|Wrist curl|r|avb|
Marche du fermier|Farmer’s walk|t|avb|dos,abs
Squat|Squat|r|qua,fes|isc
Front squat|Front squat|r|qua|fes,abs
Squat goblet|Goblet squat|r|qua|fes,abs
Presse à cuisses|Leg press|r|qua|fes,isc
Hack squat|Hack squat|r|qua|fes
Fentes|Lunges|r|qua,fes|isc
Fentes bulgares|Bulgarian split squat|r|qua,fes|isc
Leg extension|Leg extension|r|qua|
Step-up|Step-ups|r|qua,fes|
Chaise|Wall sit|t|qua|
Soulevé de terre roumain|Romanian deadlift|r|isc,fes|dos
Soulevé de terre sumo|Sumo deadlift|r|fes,qua|isc,dos
Leg curl|Leg curl|r|isc|
Leg curl allongé|Lying leg curl|r|isc|
Leg curl assis|Seated leg curl|r|isc|
Good morning|Good morning|r|isc|fes,dos
Hip thrust|Hip thrust|r|fes|isc
Pont fessier|Glute bridge|r|fes|isc
Abduction machine|Hip abduction|r|fes|
Kickback fessier poulie|Cable glute kickback|r|fes|isc
Kettlebell swing|Kettlebell swing|r|fes,isc|dos,abs
Mollets debout|Standing calf raises|r|mol|
Mollets assis|Seated calf raises|r|mol|
Mollets à la presse|Calf press|r|mol|
Gainage|Plank|t|abs|
Gainage latéral|Side plank|t|abs|
Hollow hold|Hollow hold|t|abs|
Crunch|Crunches|r|abs|
Crunch poulie|Cable crunch|r|abs|
Relevés de jambes|Hanging leg raises|r|abs|
Relevés de genoux|Knee raises|r|abs|
Roue abdominale|Ab wheel rollout|r|abs|dos
Russian twist|Russian twist|r|abs|
Mountain climbers|Mountain climbers|r|abs|qua
Burpees|Burpees|r|qua,pec|abs,epa
Wall balls|Wall balls|r|qua,epa|fes,abs
Poussée de traîneau|Sled push|t|qua,fes|mol,abs
Tirage de traîneau|Sled pull|t|dos,isc|bic,avb
Course|Running|c||
Course sur tapis|Treadmill run|c||
Marche|Walk|c||
Marche inclinée|Incline walk|c||
Vélo|Bike|c||
Vélo d’appartement|Stationary bike|c||
Rameur|Rowing machine|c||
Elliptique|Elliptical|c||
Escaliers|Stair climber|c||
Corde à sauter|Jump rope|c||
Ski erg|SkiErg|c||
Natation|Swimming|c||
Danse|Dance|c||
HIIT|HIIT|c||`.split('\n').map(l => { const [fr, en, m, p, s] = l.split('|'), mus = v => v ? v.split(',') : []; return { fr, en, m, p: mus(p), s: mus(s) }; });
/* Muscles d'un exercice : d'abord ce que l'utilisateur a précisé (state.exo), sinon la liste (exos.js). */
const MUS = () => ({ pec: tx('Pecs'), dos: tx('Dos'), epa: tx('Épaules'), bic: tx('Biceps'), tri: tx('Triceps'), avb: tx('Avant-bras'), qua: tx('Quadriceps'), isc: tx('Ischios'), fes: tx('Fessiers'), mol: tx('Mollets'), abs: tx('Abdos') });
// noms français, anglais et de la langue choisie (construit au premier usage, une fois la langue chargée)
let exIx = null; const EXO_IX = { get: k => (exIx ||= new Map(EXO_LIST.flatMap(o => [[Calc.norm(o.fr), o], [Calc.norm(o.en), o], [Calc.norm(lx(o.fr, o.en)), o]]))).get(k) };
// Un exercice de la liste a deux noms (français, anglais) : même clé pour l'historique, nom affiché dans la langue choisie.
const exKey = n => { const k = Calc.norm(String(n ?? '').trim()), o = EXO_IX.get(k); return o ? Calc.norm(o.fr) : k; };
const exLbl = n => { const o = (state.exo || []).some(x => Calc.norm(x.n) === Calc.norm(String(n ?? '').trim())) ? null : EXO_IX.get(Calc.norm(String(n ?? '').trim())); return o ? lx(o.fr, o.en) : n; };
const lastEx = (n, d, i) => Calc.lastEx(state.entries, n, d, i, exKey);
function exoInfo(n) {
  const k = Calc.norm(String(n ?? '').trim()); if (!k) return null;
  const c = (state.exo || []).find(o => Calc.norm(o.n) === k); if (c) return { ...c, m: modeOf(c), mine: true };
  const o = EXO_IX.get(k); return o ? { n: lx(o.fr, o.en), m: o.m, p: o.p, s: o.s } : null;
}
// Mode d'un exercice : celui de son historique, sinon de la liste, sinon deviné d'après le nom.
const guessMode = n => { const p = lastEx(n, today(), 99); return p ? modeOf(p) : exoInfo(n)?.m || autoMode(n); };
// En-tête d'une carte d'exercice : son nom (fixe) et les muscles qu'il travaille, ou « Préciser » s'il est inconnu.
const exHead = (o, j, btns) => { const i = exoInfo(o.n), m = modeOf(o);
  const mus = i ? esc(musTxt(i)) : m === 'c' ? tx('Cardio') : `${tx('Muscles non précisés')} · <button type="button" class="link" data-mk="${j}">${tx('Préciser')}</button>`;
  return `<div class="row between exh"><div class="exn2"><b>${esc(exLbl(o.n))}</b><small>${mus}</small></div>${btns}</div>`; };
// Ouvrir « Préciser » depuis une séance ou une séance type : le type se choisit seulement si l'exercice n'a jamais été fait.
const preciseFrom = (back, j, o) => { mk = { n: o.n, m: modeOf(o), p: [], s: [], fixed: true, lockM: !!(o.old || o.s?.some(filled) || lastEx(o.n, today(), 99)), back, j }; render(); };
const musTxt = i => { if (i?.m === 'c') return tx('Cardio'); if (!i?.p?.length) return tx('Muscles non précisés'); const M = MUS(), j = L => L.map(k => M[k]).join(', ');
  return i.s.length ? tx('{p} · aussi {s}', { p: j(i.p), s: j(i.s) }) : j(i.p); };
const PEN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>';
const filled = z => Number.isFinite(z[0]) || Number.isFinite(z[1]);
const MODES = () => [['r', tx('Répétitions')], ['t', tx('Durée')], ['c', tx('Cardio')]];
// Champs d'une série selon le mode : en-têtes, pas des boutons − / +, conversion du 2e champ, maximum du 1er.
const FD = m => m === 't' ? { ha: tx('Sec.'), hb: imperial ? 'Lb' : 'Kg', sa: 5, sb: imperial ? 5 : 2.5, la: 'Secondes, série {n}', lb: imperial ? 'Livres, série {n}' : 'Kilos, série {n}', toB: toW, fromB: fromW, max: 3600 }
  : m === 'c' ? { ha: tx('Min'), hb: imperial ? 'Mi' : 'Km', sa: 1, sb: 0.5, la: 'Minutes, série {n}', lb: imperial ? 'Miles, série {n}' : 'Kilomètres, série {n}', toB: toD, fromB: fromD, max: 600 }
  : { ha: tx('Rép.'), hb: imperial ? 'Lb' : 'Kg', sa: 1, sb: imperial ? 5 : 2.5, la: 'Répétitions, série {n}', lb: imperial ? 'Livres, série {n}' : 'Kilos, série {n}', toB: toW, fromB: fromW, max: 100 };
let xh = null, gtpl = null, sview = null, pick = null, mk = null, prog = null; // historique d'un exercice : { n } ; séance type en édition : { j, n, ex } ; liste ouverte : 'h' historique, 'x' exercices ;
// choix d'exercices : { to: 'gym' | 'tpl', q: recherche, g: groupe, sel: [noms] } ; création ou muscles d'un exercice : { n, m, p, s, fixed, back }
// Première ouverture : chaque type déjà utilisé devient une séance type, avec les exercices de sa dernière séance.
function tplInit() {
  if (state.tpl) return;
  const seen = new Map(); for (const g of sessions()) { const k = g.t.trim().toLowerCase(); if (k && !seen.has(k)) seen.set(k, { n: g.t, ex: g.x.map(o => ({ n: o.n, k: o.s.length, m: o.m })) }); }
  state.tpl = Calc.cleanTpl([...seen.values()]); save();
}

/* Séance en cours, gardée à chaque saisie (NaN devient null en JSON). */
const GYMK = 'palier.gym';
const gymKeep = () => { try { gym ? localStorage.setItem(GYMK, JSON.stringify(gym)) : localStorage.removeItem(GYMK); } catch { /* stockage plein : la séance reste en mémoire */ } };
function gymRestore() {
  try {
    const g = JSON.parse(localStorage.getItem(GYMK));
    if (!state || !g || !Calc.isDate(g.d) || !Array.isArray(g.ex)) return;
    g.ex.forEach(o => { o.n = String(o.n ?? ''); o.s = (o.s || []).map(z => [z[0] ?? NaN, z[1] ?? NaN]); });
    if (g.edit && g.i === undefined) g.i = 0; // brouillon d'avant les séances multiples
    if (!g.dirty) return localStorage.removeItem(GYMK); // ouverte mais rien noté : on l'oublie
    gym = g; // l'app s'ouvre toujours sur Jour ; la séance attend dans l'onglet Séances
  } catch { localStorage.removeItem(GYMK); }
}

/* Une ligne par séance où l'exercice a été fait, de la plus ancienne à la plus récente. */
function exoData(name) {
  const k = exKey(name); if (!k) return [];
  return sessions().map(g => ({ d: g.d, i: g.i, o: g.x.find(o => exKey(o.n) === k) })).filter(x => x.o).reverse();
}
/* Ce qu'on suit pour un exercice : force estimée (Epley), répétitions (poids du corps), durée, distance ou temps de cardio. */
function metric(H) {
  const m = H.length ? modeOf(H.at(-1).o) : 'r', all = H.filter(x => modeOf(x.o) === m).flatMap(x => x.o.s);
  if (m === 't') return { m, sc: z => z[0] * 1000 + z[1], v: z => z[0], unit: durTxt, label: tx('Durée max') };
  if (m === 'c') return all.some(z => z[1]) ? { m, sc: z => z[1], v: z => Calc.r1(toD(z[1])), unit: v => `${num1(v)} ${dU()}`, label: tx('Distance') }
    : { m, sc: z => z[0], v: z => z[0], unit: v => `${v} min`, label: tx('Durée') };
  return all.every(z => !z[1]) ? { m, sc: z => z[0], v: z => z[0], unit: v => txn(v, '{n} répétition', '{n} répétitions'), label: tx('Répétitions max') }
    : { m, sc: Calc.e1rm, v: z => toW(Calc.e1rm(z)), unit: v => `${nf(Math.round(v))} ${wU()}`, label: tx('Force estimée'), est: true };
}
const bestOf = (s, sc) => s.reduce((a, z) => sc(z) > sc(a) ? z : a);

/* Objectif du jour, à partir de la dernière fois :
   même charge et mêmes répétitions partout → on monte la charge (ou +1 rép au poids du corps, +5 s en durée) ;
   même charge mais des séries ratées → une rép de plus sur celles-là ; sinon (pyramide, cardio) → refaire pareil. */
// Semaine légère en cours ? (jours où on a fait une séance)
const lightNow = () => Calc.lightWeek([...new Set(sessions().filter(g => g.x.length).map(g => g.d))].sort(), today());
function progress(old, m, r, light) {
  if (!old?.length) return null;
  const sameB = old.every(z => z[1] === old[0][1]), top = Math.max(...old.map(z => z[0]));
  // Semaine légère : mêmes répétitions, charge à −10 % (arrondie au disque) ; le reste, on refait pareil
  if (light) { if (m !== 'r' || !old[0][1] || !sameB) return { s: old, why: '' };
    const st = imperial ? 5 / 2.2046226 : old[0][1] >= 20 ? 2.5 : 1, k = Math.round(Math.max(st, Math.round(old[0][1] * 0.9 / st) * st) * 100) / 100;
    return { s: old.map(z => [z[0], k]), why: 'light', k }; }
  if (m === 'c' || !sameB) return { s: old, why: '' };
  // Programme avec une fourchette (ex. 8-10) : on monte les répétitions jusqu'au haut, puis la charge en repartant du bas
  if (r && m === 'r' && old[0][1]) {
    if (old.some(z => z[0] < r[1])) return { s: old.map(z => [Math.min(r[1], z[0] + 1), z[1]]), why: 'range', r };
    const inc = imperial ? (toW(old[0][1]) >= 20 ? 5 : 2.5) / 2.2046226 : old[0][1] >= 20 ? 2.5 : 1, k = Math.min(500, Math.round((old[0][1] + inc) * 100) / 100);
    return { s: old.map(() => [r[0], k]), why: 'load', k };
  }
  if (old.some(z => z[0] < top)) return { s: old.map(z => [Math.min(top, z[0] + 1), z[1]]), why: 'miss' };
  if (m === 't') return { s: old.map(z => [Math.min(3600, z[0] + 5), z[1]]), why: 'time' };
  if (!old[0][1]) return { s: old.map(z => [Math.min(100, z[0] + 1), 0]), why: 'bw' };
  const inc = imperial ? (toW(old[0][1]) >= 20 ? 5 : 2.5) / 2.2046226 : old[0][1] >= 20 ? 2.5 : 1, k = Math.min(500, Math.round((old[0][1] + inc) * 100) / 100);
  return { s: old.map(z => [z[0], k]), why: 'load', k };
}

function seances() {
  if (prog) return progView();
  if (mk) return mkView();
  if (pick) return pickView();
  if (xh) return exoHist();
  if (gtpl) return tplView();
  if (gym) return gymView();
  if (sview) return listView();
  tplInit();
  const t = today(), L = sessions(), T = state.tpl, mine = L.filter(g => g.d === t), nx = new Set(L.flatMap(g => g.x.map(o => exKey(o.n)))).size;
  const both = `<div class="row" style="gap:10px;margin-top:12px"><button class="btn ghost" id="tnew">${tx('+ Séance type')}</button><button class="btn ghost" id="gfree">${tx('Séance libre')}</button></div>`
    + `<button class="aib" id="progs"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span><b>${tx('Programmes tout prêts')}${premium ? '' : ABO ? ` ${CROWN}` : ` <i class="pbadge">${tx('Bientôt')}</i>`}</b><small>${tx('Full body, haut / bas, push / pull / legs…')}</small></span></button>`;
  view.innerHTML = !L.length && !T.length ? `<div class="empty">${rex('hi')}<h1>${tx('Note ta première séance')}</h1><p class="mut">${tx('Crée tes séances types (Push, Jambes…) avec leurs exercices. À chaque fois, tu les reprends en un geste et l’app te montre ce que tu as fait la dernière fois.')}</p>${both}</div>`
    : `<h2 style="margin-top:4px">${tx('Mes séances types')}</h2>
      ${T.length ? `<section class="card list">${T.map((p, i) => `<div class="mrow"><button class="frow" data-go="${i}"><span>${esc(p.n)}<small>${esc(p.ex.map(o => exLbl(o.n)).join(', '))}</small></span><b aria-hidden="true">›</b></button><button class="del" data-te="${i}" aria-label="${tx('Modifier {n}', { n: esc(p.n) })}">${PEN}</button></div>`).join('')}</section>`
        : `<p class="mut small">${tx('Crée tes séances types (Push, Jambes…) pour les reprendre en un geste.')}</p>`}
      ${both}
      ${mine.length ? `<h2>${tx('Aujourd’hui')}</h2><section class="card list">${mine.map(g => `<button class="frow" data-d="${g.d}" data-i="${g.i}"><span>${esc(typeOf(g))}<small>${esc(g.x.map(o => o.n).join(', '))}</small></span><b aria-hidden="true">›</b></button>`).join('')}</section>` : ''}
      ${L.length ? volCard() : ''}
      ${L.length ? `<section class="card list" style="margin-top:24px"><button class="frow" id="hall"><span>${tx('Historique')}<small>${txn(L.length, '{n} séance', '{n} séances')}</small></span><b aria-hidden="true">›</b></button><button class="frow" id="xall"><span>${tx('Mes exercices')}<small>${txn(nx, '{n} exercice', '{n} exercices')}</small></span><b aria-hidden="true">›</b></button></section>` : ''}`;
  // La dernière fois qu'on a fait cet exercice, si c'était dans le même mode.
  const prevOf = (n, m, d, i) => { const p = lastEx(n, d, i); return p && modeOf(p) === m ? { old: p.s, od: p.d } : { old: null, od: null }; };
  const go = g => { gym = g; if (!gym.ex.length) pick = { to: 'gym', q: '', g: null, sel: [] }; gymKeep(); render(); };
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const p = T[b.dataset.go]; // séance type : ses exercices, l'objectif du jour en gris
    go({ d: t, i: null, t: p.n, ex: p.ex.map(o => { const m = modeOf(o); return { n: o.n, ...(m === 'r' ? {} : { m }), ...(o.r ? { r: o.r } : {}), ...prevOf(o.n, m, t, 99), s: Array.from({ length: o.k }, () => [NaN, NaN]) }; }) }); });
  view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => openSession(b.dataset.d, +b.dataset.i));
  view.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { const p = T[b.dataset.te]; gtpl = { j: +b.dataset.te, n: p.n, ex: p.ex.map(o => ({ ...o, mp: true })) }; render(); });
  if ($('#hall')) { $('#hall').onclick = () => { sview = 'h'; render(); }; $('#xall').onclick = () => { sview = 'x'; render(); }; }
  $('#tnew').onclick = () => { if (T.length >= 30) return toast(tx('30 séances types au maximum.')); gtpl = { j: null, n: '', ex: [] }; render(); };
  $('#gfree').onclick = () => go({ d: t, i: null, t: '', ex: [] });
  $('#progs').onclick = () => { prog = {}; render(); };
}
/* Programmes tout prêts (Premium) : chaque séance devient une séance type, avec ses séries et sa fourchette de répétitions.
   Exercices tirés de la liste de l'app ; [nom, séries, mini, maxi] (sans fourchette : durée ou maximum). */
// Niveau (onglets) et lieu (filtre) : s salle, h maison avec haltères, c maison sans matériel.
const PROG_L = [['deb', 'Débutant'], ['int', 'Intermédiaire'], ['ava', 'Avancé']];
const PROGS = [
  { l: 'deb', w: 's', n: 'Full body A / B', d: '3 jours par semaine, A et B en alternance', s: [
    ['Full body A', [['Squat', 3, 8, 10], ['Développé couché', 3, 8, 10], ['Rowing barre', 3, 8, 10], ['Élévations latérales', 2, 12, 15], ['Gainage', 3]]],
    ['Full body B', [['Soulevé de terre roumain', 3, 8, 10], ['Développé militaire', 3, 8, 10], ['Tirage vertical', 3, 10, 12], ['Fentes', 2, 8, 12], ['Curl biceps', 2, 10, 12]]]] },
  { l: 'int', w: 's', n: 'Haut / Bas', d: '4 jours par semaine', s: [
    ['Haut 1', [['Développé couché', 4, 6, 8], ['Rowing barre', 4, 6, 8], ['Développé haltères assis', 3, 8, 10], ['Tirage vertical', 3, 8, 10], ['Curl barre', 2, 10, 12], ['Extension triceps corde', 2, 10, 12]]],
    ['Bas 1', [['Squat', 4, 6, 8], ['Soulevé de terre roumain', 3, 8, 10], ['Presse à cuisses', 3, 10, 12], ['Leg curl', 3, 10, 12], ['Mollets debout', 3, 12, 15], ['Relevés de jambes', 3, 10, 15]]],
    ['Haut 2', [['Développé incliné haltères', 4, 8, 10], ['Tractions', 4, 6, 10], ['Développé militaire', 3, 8, 10], ['Rowing haltère', 3, 8, 12], ['Élévations latérales', 3, 12, 15], ['Barre au front', 2, 10, 12]]],
    ['Bas 2', [['Soulevé de terre', 3, 5, 8], ['Fentes bulgares', 3, 8, 10], ['Hip thrust', 3, 8, 12], ['Leg extension', 3, 10, 15], ['Mollets assis', 3, 12, 15], ['Gainage', 3]]]] },
  { l: 'int', w: 's', n: 'Push / Pull / Legs', d: '3 jours par semaine, ou 6 en faisant le cycle deux fois', s: [
    ['Push', [['Développé couché', 4, 6, 8], ['Développé incliné haltères', 3, 8, 10], ['Développé militaire', 3, 8, 10], ['Élévations latérales', 3, 12, 15], ['Extension triceps corde', 3, 10, 12], ['Dips', 2]]],
    ['Pull', [['Tractions', 4, 6, 10], ['Rowing barre', 3, 8, 10], ['Tirage horizontal', 3, 10, 12], ['Face pull', 3, 12, 15], ['Curl barre', 3, 8, 10], ['Curl marteau', 2, 10, 12]]],
    ['Legs', [['Squat', 4, 6, 8], ['Soulevé de terre roumain', 3, 8, 10], ['Presse à cuisses', 3, 10, 12], ['Leg curl', 3, 10, 12], ['Mollets debout', 4, 12, 15], ['Gainage', 3]]]] },
  { l: 'deb', w: 'h', n: 'Maison avec haltères', d: '3 jours par semaine, la même séance', s: [
    ['Maison full body', [['Squat goblet', 3, 10, 15], ['Pompes', 3, 8, 15], ['Rowing haltère', 3, 8, 12], ['Fentes', 3, 8, 12], ['Développé haltères assis', 3, 8, 12], ['Pont fessier', 3, 12, 15], ['Gainage', 3]]]] },
  { l: 'deb', w: 's', n: 'Full body 2 jours', d: '2 jours par semaine, quand tu as peu de temps', s: [
    ['Full body 2 jours A', [['Squat', 3, 6, 10], ['Développé couché', 3, 6, 10], ['Tirage vertical', 3, 8, 12], ['Soulevé de terre roumain', 2, 8, 10], ['Élévations latérales', 2, 12, 15], ['Gainage', 2]]],
    ['Full body 2 jours B', [['Soulevé de terre', 3, 5, 8], ['Développé militaire', 3, 6, 10], ['Rowing haltère', 3, 8, 12], ['Fentes bulgares', 2, 8, 12], ['Curl biceps', 2, 10, 12], ['Extension triceps corde', 2, 10, 12]]]] },
  { l: 'deb', w: 's', n: 'Tout en machines', d: '3 jours par semaine, des mouvements guidés pour apprendre sans risque', s: [
    ['Full body machines', [['Presse à cuisses', 3, 10, 12], ['Presse pectorale', 3, 10, 12], ['Tirage vertical', 3, 10, 12], ['Rowing assis machine', 3, 10, 12], ['Leg curl assis', 2, 10, 15], ['Élévations latérales poulie', 2, 12, 15], ['Crunch poulie', 2, 12, 15]]]] },
  { l: 'int', w: 's', n: 'Full body 3 jours', d: '3 jours par semaine, trois séances différentes', s: [
    ['Full body 1', [['Squat', 4, 6, 8], ['Développé couché', 4, 6, 8], ['Rowing barre', 3, 8, 10], ['Élévations latérales', 3, 12, 15], ['Curl marteau', 2, 10, 12]]],
    ['Full body 2', [['Soulevé de terre', 3, 4, 6], ['Développé militaire', 4, 6, 8], ['Tractions', 3, 6, 10], ['Fentes bulgares', 3, 8, 12], ['Extension triceps corde', 2, 10, 12]]],
    ['Full body 3', [['Front squat', 3, 8, 10], ['Développé incliné haltères', 3, 8, 12], ['Tirage horizontal', 3, 10, 12], ['Hip thrust', 3, 8, 12], ['Face pull', 3, 12, 15], ['Gainage', 3]]]] },
  { l: 'int', w: 's', n: 'Force et volume, 4 jours', d: '4 jours par semaine : deux séances lourdes, deux séances de volume', s: [
    ['Haut force', [['Développé couché', 4, 4, 6], ['Rowing barre', 4, 4, 6], ['Développé militaire', 3, 5, 8], ['Tractions', 3, 5, 8], ['Curl barre', 2, 6, 10], ['Barre au front', 2, 6, 10]]],
    ['Bas force', [['Squat', 4, 4, 6], ['Soulevé de terre', 3, 3, 5], ['Presse à cuisses', 3, 8, 10], ['Leg curl', 3, 6, 10], ['Mollets debout', 4, 6, 10]]],
    ['Haut volume', [['Développé incliné haltères', 4, 8, 12], ['Écarté poulie', 3, 12, 15], ['Tirage horizontal', 4, 8, 12], ['Rowing haltère', 3, 10, 12], ['Élévations latérales', 4, 12, 15], ['Curl incliné', 3, 10, 12], ['Extension triceps corde', 3, 10, 12]]],
    ['Bas volume', [['Front squat', 4, 8, 10], ['Soulevé de terre roumain', 3, 8, 12], ['Fentes bulgares', 3, 10, 12], ['Leg extension', 3, 12, 15], ['Leg curl assis', 3, 12, 15], ['Mollets assis', 4, 12, 15]]]] },
  { l: 'ava', w: 's', n: 'Push / Pull / Legs 6 jours', d: '6 jours par semaine, deux versions de chaque séance', s: [
    ['Push A', [['Développé couché', 4, 6, 8], ['Développé militaire', 3, 8, 10], ['Développé incliné haltères', 3, 8, 12], ['Élévations latérales', 4, 12, 15], ['Extension triceps corde', 3, 10, 12]]],
    ['Pull A', [['Soulevé de terre', 3, 5, 8], ['Tractions', 3, 6, 10], ['Rowing haltère', 3, 8, 12], ['Face pull', 3, 12, 15], ['Curl barre', 3, 8, 12]]],
    ['Legs A', [['Squat', 4, 6, 8], ['Soulevé de terre roumain', 3, 8, 10], ['Fentes bulgares', 3, 8, 12], ['Leg curl', 3, 10, 12], ['Mollets debout', 4, 10, 15]]],
    ['Push B', [['Développé haltères assis', 4, 8, 10], ['Développé incliné barre', 3, 6, 10], ['Écarté poulie', 3, 12, 15], ['Élévations latérales poulie', 3, 12, 15], ['Barre au front', 3, 8, 12], ['Dips', 2]]],
    ['Pull B', [['Rowing barre', 4, 6, 10], ['Tirage vertical', 3, 8, 12], ['Tirage horizontal', 3, 10, 12], ['Oiseau', 3, 12, 15], ['Curl incliné', 3, 10, 12], ['Curl marteau', 2, 10, 12]]],
    ['Legs B', [['Hack squat', 3, 8, 12], ['Hip thrust', 3, 8, 12], ['Presse à cuisses', 3, 10, 15], ['Leg curl assis', 3, 10, 15], ['Leg extension', 3, 12, 15], ['Mollets assis', 4, 12, 15]]]] },
  { l: 'ava', w: 's', n: 'Split 5 jours', d: '5 jours par semaine, un groupe de muscles par jour', s: [
    ['Pecs', [['Développé couché', 4, 6, 10], ['Développé incliné haltères', 3, 8, 12], ['Presse pectorale', 3, 10, 12], ['Écarté poulie', 3, 12, 15], ['Dips', 2]]],
    ['Dos', [['Tractions', 4, 6, 10], ['Rowing barre', 4, 6, 10], ['Tirage horizontal', 3, 10, 12], ['Pull-over poulie', 3, 12, 15], ['Shrugs', 3, 10, 15]]],
    ['Jambes', [['Squat', 4, 6, 10], ['Presse à cuisses', 3, 10, 12], ['Soulevé de terre roumain', 3, 8, 10], ['Leg curl', 3, 10, 12], ['Leg extension', 3, 12, 15], ['Mollets debout', 4, 10, 15]]],
    ['Épaules', [['Développé militaire', 4, 6, 10], ['Élévations latérales', 4, 12, 15], ['Élévations latérales poulie', 3, 12, 15], ['Oiseau', 3, 12, 15], ['Face pull', 3, 12, 15]]],
    ['Bras', [['Curl barre', 3, 8, 12], ['Barre au front', 3, 8, 12], ['Curl incliné', 3, 10, 12], ['Extension triceps corde', 3, 10, 12], ['Curl marteau', 3, 10, 12], ['Kickback triceps', 2, 12, 15]]]] },
  { l: 'ava', w: 's', n: 'Arnold split', d: '6 jours par semaine en faisant le cycle deux fois : pecs-dos, épaules-bras, jambes, le split des culturistes à l’ancienne', s: [
    ['Pecs et dos', [['Développé couché', 4, 6, 10], ['Tractions', 4, 6, 10], ['Développé incliné haltères', 3, 8, 12], ['Rowing barre', 3, 8, 10], ['Écarté haltères', 3, 10, 12], ['Pull-over poulie', 3, 12, 15]]],
    ['Épaules et bras', [['Développé militaire', 4, 6, 10], ['Élévations latérales', 4, 12, 15], ['Oiseau', 3, 12, 15], ['Curl barre', 3, 8, 12], ['Barre au front', 3, 8, 12], ['Curl marteau', 2, 10, 12], ['Extension triceps corde', 2, 10, 12]]],
    ['Jambes et abdos', [['Squat', 4, 6, 10], ['Soulevé de terre roumain', 3, 8, 10], ['Presse à cuisses', 3, 10, 12], ['Leg curl', 3, 10, 12], ['Mollets debout', 4, 10, 15], ['Relevés de jambes', 3, 10, 15]]]] },
  { l: 'deb', w: 's', n: 'Force 5 × 5', d: '3 jours par semaine, A et B en alternance : le grand classique pour devenir fort', s: [
    ['5 × 5 A', [['Squat', 5, 5, 5], ['Développé couché', 5, 5, 5], ['Rowing barre', 5, 5, 5]]],
    ['5 × 5 B', [['Squat', 5, 5, 5], ['Développé militaire', 5, 5, 5], ['Soulevé de terre', 1, 5, 5]]]] },
  { l: 'ava', w: 's', n: 'Les 3 grands mouvements', d: '4 jours par semaine : squat, développé couché et soulevé de terre, et ce qui les renforce', s: [
    ['Jour squat', [['Squat', 5, 3, 5], ['Front squat', 3, 6, 8], ['Leg curl', 3, 8, 10], ['Gainage', 3]]],
    ['Jour développé couché', [['Développé couché', 5, 3, 5], ['Développé couché prise serrée', 3, 6, 8], ['Rowing barre', 4, 6, 8], ['Face pull', 3, 12, 15]]],
    ['Jour soulevé de terre', [['Soulevé de terre', 3, 3, 5], ['Soulevé de terre roumain', 3, 6, 8], ['Tractions', 4, 5, 8], ['Relevés de jambes', 3, 8, 12]]],
    ['Jour épaules', [['Développé militaire', 4, 4, 6], ['Dips', 3], ['Rowing haltère', 3, 8, 10], ['Curl barre', 3, 8, 10]]]] },
  { l: 'int', w: 'h', n: 'Haltères à la maison, Haut / Bas', d: '4 jours par semaine avec une paire d’haltères', s: [
    ['Haut maison', [['Développé couché haltères', 4, 8, 12], ['Rowing haltère', 4, 8, 12], ['Développé haltères assis', 3, 8, 12], ['Élévations latérales', 3, 12, 15], ['Curl marteau', 3, 10, 12], ['Extension nuque haltère', 3, 10, 12]]],
    ['Bas maison', [['Squat goblet', 4, 10, 15], ['Fentes bulgares', 3, 8, 12], ['Soulevé de terre roumain', 3, 10, 12], ['Pont fessier', 3, 12, 15], ['Mollets debout', 3, 15, 20], ['Gainage', 3]]]] },
  { l: 'deb', w: 'c', n: 'Poids du corps, sans matériel', d: '3 jours par semaine, n’importe où', s: [
    ['Poids du corps', [['Pompes', 4], ['Squat', 4, 15, 25], ['Fentes', 3, 10, 15], ['Pont fessier', 3, 15, 20], ['Dips sur banc', 3, 10, 15], ['Mountain climbers', 3, 20, 30], ['Gainage', 3], ['Gainage latéral', 2]]]] },
  { l: 'int', w: 'h', n: 'Circuit cardio et renfo', d: '2 à 3 fois par semaine : enchaîne les exercices avec peu de repos', s: [
    ['Circuit', [['Kettlebell swing', 4, 15, 20], ['Squat goblet', 4, 12, 15], ['Pompes', 4], ['Rowing haltère', 4, 10, 12], ['Burpees', 4, 8, 12], ['Mountain climbers', 4, 20, 30]]]] },
  { l: 'int', w: 's', n: 'Fessiers et jambes, 3 jours', d: '3 jours par semaine : deux séances bas du corps, une haut du corps', s: [
    ['Fessiers A', [['Hip thrust', 4, 8, 12], ['Squat', 3, 6, 10], ['Fentes bulgares', 3, 8, 12], ['Abduction machine', 3, 12, 20], ['Kickback fessier poulie', 2, 12, 15]]],
    ['Haut du corps', [['Développé haltères assis', 3, 8, 12], ['Tirage vertical', 3, 8, 12], ['Rowing assis machine', 3, 10, 12], ['Développé couché haltères', 3, 8, 12], ['Élévations latérales', 3, 12, 15], ['Gainage', 3]]],
    ['Fessiers B', [['Soulevé de terre roumain', 4, 8, 10], ['Presse à cuisses', 3, 10, 15], ['Step-up', 3, 10, 12], ['Pont fessier', 3, 12, 15], ['Leg curl assis', 3, 10, 15], ['Abduction machine', 2, 15, 20]]]] },
  // Nouveaux
  { l: 'deb', w: 's', n: 'Haut / Bas', d: '4 jours par semaine, deux séances simples à répéter', s: [
    ['Haut', [['Développé couché', 3, 8, 12], ['Tirage vertical', 3, 8, 12], ['Développé haltères assis', 3, 8, 12], ['Rowing assis machine', 3, 10, 12], ['Curl biceps', 2, 10, 12]]],
    ['Bas', [['Squat goblet', 3, 8, 12], ['Presse à cuisses', 3, 10, 12], ['Leg curl assis', 3, 10, 12], ['Pont fessier', 3, 10, 15], ['Gainage', 3]]]] },
  { l: 'deb', w: 's', n: 'Push / Pull / Legs', d: '3 jours par semaine, la version légère pour découvrir le split', s: [
    ['Push', [['Développé couché', 3, 8, 12], ['Développé haltères assis', 3, 8, 12], ['Élévations latérales', 2, 12, 15], ['Extension triceps poulie', 2, 10, 12]]],
    ['Pull', [['Tirage vertical', 3, 8, 12], ['Tirage horizontal', 3, 8, 12], ['Face pull', 2, 12, 15], ['Curl biceps', 2, 10, 12]]],
    ['Legs', [['Squat goblet', 3, 8, 12], ['Presse à cuisses', 3, 10, 12], ['Leg curl', 3, 10, 12], ['Gainage', 3]]]] },
  { l: 'int', w: 's', n: 'Hyrox', d: '3 jours par semaine : une séance force, une séance stations, une séance course', s: [
    ['Hyrox force', [['Squat', 4, 6, 8], ['Soulevé de terre roumain', 3, 8, 10], ['Développé militaire', 3, 8, 10], ['Rowing barre', 3, 8, 10], ['Fentes', 3, 10, 12], ['Gainage', 3]]],
    ['Hyrox stations', [['Ski erg', 2], ['Poussée de traîneau', 4], ['Tirage de traîneau', 4], ['Rameur', 2], ['Marche du fermier', 3], ['Wall balls', 4, 15, 20], ['Burpees', 3, 10, 15]]],
    ['Hyrox course', [['Course', 6], ['Wall balls', 3, 15, 20], ['Fentes', 3, 12, 20]]]] },
  { l: 'ava', w: 's', n: 'PPL + Haut / Bas', d: '5 jours par semaine : push, pull, legs, puis haut et bas', s: [
    ['Push', [['Développé couché', 4, 6, 8], ['Développé incliné haltères', 3, 8, 10], ['Développé militaire', 3, 8, 10], ['Élévations latérales', 4, 12, 15], ['Extension triceps corde', 3, 10, 12]]],
    ['Pull', [['Tractions', 4, 6, 10], ['Rowing barre', 4, 6, 10], ['Tirage horizontal', 3, 10, 12], ['Face pull', 3, 12, 15], ['Curl barre', 3, 8, 12]]],
    ['Legs', [['Squat', 4, 6, 8], ['Soulevé de terre roumain', 3, 8, 10], ['Fentes bulgares', 3, 8, 12], ['Leg curl', 3, 10, 12], ['Mollets debout', 4, 10, 15]]],
    ['Haut', [['Développé incliné barre', 4, 6, 10], ['Rowing haltère', 4, 8, 12], ['Développé haltères assis', 3, 8, 12], ['Tirage vertical', 3, 8, 12], ['Curl incliné', 3, 10, 12], ['Barre au front', 3, 10, 12]]],
    ['Bas', [['Soulevé de terre', 3, 3, 5], ['Hack squat', 3, 8, 12], ['Hip thrust', 3, 8, 12], ['Leg extension', 3, 12, 15], ['Leg curl assis', 3, 10, 15], ['Relevés de jambes', 3, 10, 15]]]] },
];
const PROGF = 'palier.progf'; // dernier filtre choisi (niveau, lieu), gardé sur le téléphone
function progView() {
  if (!prog.l) { let f = {}; try { f = JSON.parse(localStorage.getItem(PROGF)) || {}; } catch { /* rien */ }
    prog.l = PROG_L.some(([v]) => v === f.l) ? f.l : ({ debutant: 'deb', intermediaire: 'int', avance: 'ava' })[state.profile.level] || 'deb';
    prog.w = ['s', 'h', 'c'].includes(f.w) ? f.w : 's'; }
  const T = state.tpl || [], open = prog.i ?? null, L = PROGS.map((p, i) => [p, i]).filter(([p]) => p.l === prog.l && p.w === prog.w);
  const other = PROG_L.filter(([v]) => v !== prog.l && PROGS.some(p => p.l === v && p.w === prog.w));
  const seg = (k, opts, cur) => `<div class="seg" style="margin:0 0 10px" role="group">${opts.map(([v, l]) => `<button data-${k}="${v}" aria-pressed="${cur === v}">${tx(l)}</button>`).join('')}</div>`;
  const sesTxt = ex => ex.map(([n, k, a, b]) => `${esc(exLbl(n))} <span class="mut">${a ? a === b ? `${k} × ${a}` : `${k} × ${a}-${b}` : txn(k, '{n} série', '{n} séries')}</span>`).join('<br>');
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Programmes tout prêts')}</h1></div>
    ${premium ? `<p class="mut small" style="margin-bottom:12px">${tx('Choisis un programme : ses séances s’ajoutent à tes séances types. Quand tu fais le haut de la fourchette sur toutes les séries, l’app te propose de monter la charge.')}</p>`
      : `<p class="pbadge" style="margin-bottom:8px">${ABO ? `${CROWN} Premium` : tx('Bientôt dans Dinokal Premium')}</p><p class="mut small" style="margin-bottom:12px">${tx('Des programmes prêts à suivre : chaque séance arrive préremplie, et l’app te dit quand monter la charge.')}</p>${ABO ? `<button class="btn" data-abo style="margin-bottom:14px">${tx('Découvrir Premium')}</button>` : ''}`}
    ${seg('pl', PROG_L, prog.l)}
    <p class="small mut" style="margin:4px 2px 6px">${tx('Où tu t’entraînes ?')}</p>
    <div class="chips" style="margin-bottom:${prog.w === 's' ? 14 : 8}px" role="group" aria-label="${tx('Où tu t’entraînes ?')}">${[['s', 'Salle'], ['m', 'Maison']].map(([v, l]) => `<button data-pw="${v}" aria-pressed="${v === 's' ? prog.w === 's' : prog.w !== 's'}">${tx(l)}</button>`).join('')}</div>
    ${prog.w === 's' ? '' : `<div class="chips" style="margin-bottom:14px" role="group" aria-label="${tx('Matériel')}">${[['h', 'Avec haltères'], ['c', 'Sans matériel']].map(([v, l]) => `<button data-pw="${v}" aria-pressed="${prog.w === v}">${tx(l)}</button>`).join('')}</div>`}
    ${L.length ? '' : `<section class="card"><p class="mut">${tx('Pas de programme de ce niveau pour ce choix.')}</p>${other.length ? `<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${other.map(([v, l]) => `<button class="btn ghost" data-pl="${v}">${tx('Voir {n}', { n: tx(l) })}</button>`).join('')}</div>` : ''}</section>`}
    ${L.map(([p, i]) => `<section class="card prog"><button class="frow" data-pi="${i}" aria-expanded="${open === i}"><span>${tx(p.n)}<small>${tx(p.d)}</small></span><b aria-hidden="true">${open === i ? '⌃' : '⌄'}</b></button>
      ${open === i ? `${p.s.map(([n, ex]) => `<div class="pses"><b>${tx(n)}</b><p class="small">${sesTxt(ex)}</p></div>`).join('')}
        ${premium ? `<button class="btn" data-pa="${i}" style="margin-top:12px">${tx('Ajouter à mes séances types')}</button>` : ''}` : ''}</section>`).join('')}`;
  const keep = () => { try { localStorage.setItem(PROGF, JSON.stringify({ l: prog.l, w: prog.w })); } catch { /* rien */ } };
  view.querySelectorAll('[data-pl]').forEach(b => b.onclick = () => { prog = { l: b.dataset.pl, w: prog.w }; keep(); render(false); });
  view.querySelectorAll('[data-pw]').forEach(b => b.onclick = () => { const v = b.dataset.pw; prog = { l: prog.l, w: v === 'm' ? (prog.w === 's' ? 'h' : prog.w) : v }; keep(); render(false); });
  $('#fb').onclick = () => { prog = null; render(); };
  view.querySelector('[data-abo]')?.addEventListener('click', aboOpen);
  view.querySelectorAll('[data-pi]').forEach(b => b.onclick = () => { prog = { ...prog, i: open === +b.dataset.pi ? null : +b.dataset.pi }; render(false); });
  view.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => {
    const p = PROGS[b.dataset.pa], have = new Set(T.map(x => x.n.toLowerCase()));
    const add = p.s.map(([n, ex]) => { let name = tx(n), j = 2; while (have.has(name.toLowerCase())) name = `${tx(n)} ${j++}`; have.add(name.toLowerCase());
      return { n: name, ex: ex.map(([e, k, a, c]) => { const m = exoInfo(e)?.m || 'r'; return { n: lang === 'fr' ? e : exLbl(e), k, ...(m === 'r' ? {} : { m }), ...(a ? { r: [a, c] } : {}) }; }) }; });
    if (T.length + add.length > 30) return toast(tx('30 séances types au maximum.'));
    const before = state.tpl; state.tpl = Calc.cleanTpl([...T, ...add]);
    if (save()) { toast(txn(add.length, '{n} séance type ajoutée', '{n} séances types ajoutées')); prog = null; render(); } else state.tpl = before;
  });
}
/* Volume des 7 derniers jours : séries par muscle, en barres. */
function volCard() {
  const t = today(), { v, unknown } = Calc.muscleVolume(state.entries, Calc.addDays(t, -6), t, exoInfo), M = MUS();
  const on = Calc.MUSCLES.filter(k => v[k]).sort((a, b) => v[b] - v[a]), off = Calc.MUSCLES.filter(k => !v[k]), top = Math.max(20, ...on.map(k => v[k]));
  const n = x => txn(x, '{n} série', '{n} séries', { n: num1(x) });
  return `<h2>${tx('Volume des 7 derniers jours')}</h2><section class="card vol">
    ${on.length ? on.map(k => `<div class="vrow"><span>${M[k]}</span><div class="vbar" aria-hidden="true"><i style="width:${Math.max(3, v[k] / top * 100).toFixed(1)}%"></i></div><b>${n(v[k])}</b></div>`).join('')
      : `<p class="mut small">${tx('Aucune série de musculation ces 7 derniers jours.')}</p>`}
    ${!on.length || !off.length ? '' : off.length <= 4 ? `<p class="small mut" style="margin-top:10px">${tx('Pas encore travaillés cette semaine : {m}', { m: off.map(k => M[k]).join(', ') })}</p>` // une longue liste après une seule séance décourage : on la garde pour la fin de semaine
      : `<p class="small mut" style="margin-top:10px">${tx('Les autres muscles viendront avec tes prochaines séances.')}</p>`}
    ${unknown ? `<p class="small mut" style="margin-top:6px">${txn(unknown, '{n} exercice sans muscles précisés n’est pas compté.', '{n} exercices sans muscles précisés ne sont pas comptés.')}</p>` : ''}
    <p class="small mut" style="margin-top:10px">${tx('Une série compte entière pour les muscles travaillés surtout, et à moitié pour les autres. Repère : 12 à 20 séries par muscle et par semaine si tu es entraîné, moins si tu débutes.')}</p></section>`;
}
// Rouvrir une séance enregistrée pour la modifier.
function openSession(d, i) {
  const g = Calc.daySessions(state.entries[d])[i]; if (!g) return;
  gym = { d, i, edit: true, t: g.t, ex: g.x.map(o => { const m = modeOf(o), p = lastEx(o.n, d, i), ok = p && modeOf(p) === m; return { n: o.n, ...(o.m ? { m: o.m } : {}), old: ok ? p.s : null, od: ok ? p.d : null, s: o.s.map(z => [...z]) }; }) };
  sview = null; gymKeep(); render();
}

/* Historique complet ou liste des exercices, ouverts depuis l'écran Séances. */
function listView() {
  const t = today(), L = sessions();
  const exos = [...new Map(L.flatMap(g => g.x.map(o => [exKey(o.n), exLbl(o.n)]))).values()];
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${sview === 'h' ? tx('Historique') : tx('Mes exercices')}</h1></div>
    <section class="card list">${sview === 'h'
      ? L.slice(0, 300).map(g => `<button class="frow" data-d="${g.d}" data-i="${g.i}"><span>${esc(typeOf(g))}<small>${esc(g.x.map(o => exLbl(o.n)).join(', '))}</small></span><b>${g.d === t ? tx('Aujourd’hui') : dt(g.d, { day: 'numeric', month: 'short', year: g.d.slice(0, 4) === t.slice(0, 4) ? undefined : 'numeric' })}</b></button>`).join('')
      : exos.map((n, i) => { const H = exoData(n), M = metric(H), b = bestOf(H.filter(x => modeOf(x.o) === M.m).flatMap(x => x.o.s), M.sc); return `<button class="frow" data-xn="${i}"><span>${esc(n)}<small>${txn(H.length, '{n} séance', '{n} séances')}</small></span><b>${tx('Record : {s}', { s: setTxt(b, M.m) })}</b></button>`; }).join('')}</section>`;
  view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => openSession(b.dataset.d, +b.dataset.i));
  view.querySelectorAll('[data-xn]').forEach(b => b.onclick = () => { xh = { n: exos[b.dataset.xn] }; render(); });
  $('#fb').onclick = () => { sview = null; render(); };
}

/* Créer ou modifier une séance type : nom, exercices dans l'ordre, mode et nombre de séries. */
function tplView() {
  const T = state.tpl;
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${gtpl.j === null ? tx('Nouvelle séance type') : tx('Modifier la séance type')}</h1></div><form novalidate>
    <div class="q" style="margin-top:0"><label for="tn">${tx('Nom')}</label><div class="field"><input id="tn" autocomplete="off" maxlength="40" placeholder="${tx('Push, jambes, haut du corps…')}" value="${esc(gtpl.n)}"></div></div>
    <h2>${tx('Exercices')}</h2>
    ${gtpl.ex.map((o, j) => `<section class="card exo" data-ti="${j}">${exHead(o, j, `<button type="button" class="del" data-tx="${j}" aria-label="${tx('Retirer {n}', { n: esc(exLbl(o.n)) })}">×</button>`)}
      <div class="row between tpe"><div class="row"><button type="button" class="del" data-up="${j}" ${j ? '' : 'disabled'} aria-label="${tx('Monter')}">↑</button><button type="button" class="del" data-dn="${j}" ${j < gtpl.ex.length - 1 ? '' : 'disabled'} aria-label="${tx('Descendre')}">↓</button></div>
      <div class="row step"><button type="button" class="del" data-km="${j}" ${o.k > 1 ? '' : 'disabled'} aria-label="${tx('Une série de moins')}">−</button><span aria-live="polite">${txn(o.k, '{n} série', '{n} séries')}</span><button type="button" class="del" data-kp="${j}" ${o.k < 20 ? '' : 'disabled'} aria-label="${tx('Une série de plus')}">+</button></div></div></section>`).join('')}
    <button type="button" class="btn ghost" id="tadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="te" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance type')}</button>${gtpl.j !== null ? `<button type="button" class="btn link danger" id="tdel" style="background:none">${tx('Supprimer cette séance type')}</button>` : ''}</div></form>`;
  const read = () => { gtpl.n = $('#tn').value; };
  const redraw = focus => { const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  const act = (k, fn) => view.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => { read(); fn(+b.dataset[k]); redraw(); });
  const swap = (a, b) => { [gtpl.ex[a], gtpl.ex[b]] = [gtpl.ex[b], gtpl.ex[a]]; };
  act('up', j => swap(j, j - 1)); act('dn', j => swap(j, j + 1));
  act('km', j => { gtpl.ex[j].k = Math.max(1, gtpl.ex[j].k - 1); }); act('kp', j => { gtpl.ex[j].k = Math.min(20, gtpl.ex[j].k + 1); });
  act('tx', j => { gtpl.ex.splice(j, 1); });
  view.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { read(); preciseFrom('tpl', +b.dataset.mk, gtpl.ex[b.dataset.mk]); });
  $('#tadd').onclick = () => { read(); if (gtpl.ex.length >= 30) return toast(tx('30 exercices au maximum.')); pick = { to: 'tpl', q: '', g: null, sel: [] }; render(); };
  const back = () => { gtpl = null; render(); };
  $('#fb').onclick = back;
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const n = gtpl.n.trim().replace(/\s+/g, ' '), ex = gtpl.ex.filter(o => o.n.trim()).map(o => ({ n: o.n, k: o.k, m: o.m, ...(o.r ? { r: o.r } : {}) }));
    const err = !n ? ['#tn', tx('Donne un nom à ta séance type.')] : T.some((p, j) => j !== gtpl.j && p.n.toLowerCase() === n.toLowerCase()) ? ['#tn', tx('Tu as déjà une séance type « {n} ».', { n })] : !ex.length ? ['#tadd', tx('Ajoute au moins un exercice.')] : null;
    if (err) { $('#te').textContent = err[1]; return (view.querySelector(err[0]) || $('#tadd')).focus(); }
    const L = [...T], p = { n, ex }; if (gtpl.j === null) L.push(p); else L[gtpl.j] = p;
    const before = state.tpl; state.tpl = Calc.cleanTpl(L);
    if (save()) { toast(tx('Séance type enregistrée')); back(); } else state.tpl = before;
  };
  if ($('#tdel')) $('#tdel').onclick = () => ask(tx('Supprimer la séance type « {n} » ? Tes séances déjà notées restent.', { n: T[gtpl.j].n }), tx('Supprimer'), () => {
    const before = state.tpl; state.tpl = T.filter((_, j) => j !== gtpl.j); if (save()) { toast(tx('Séance type supprimée')); back(); } else state.tpl = before; });
}

function gymView() {
  const val = v => Number.isFinite(v) ? String(v).replace('.', DEC()) : '';
  const showB = (v, m) => Number.isFinite(v) ? val(Calc.r1(FD(m).toB(v))) : ''; // 2e champ (kg, km) -> unité affichée
  const LW = gym.edit ? null : lightNow(), goal = o => gym.edit ? null : progress(o.old, modeOf(o), o.r, LW);
  // Ce que propose chaque série : l'objectif du jour, sinon la série d'au-dessus.
  const sug = (o, i) => { const G = goal(o)?.s || o.old; return G?.[i] || o.s.slice(0, i).reverse().find(z => Number.isFinite(z[0]) && Number.isFinite(z[1])) || G?.at(-1) || null; };
  // ▲ / ▼ par rapport à la dernière fois : force estimée en répétitions, charge puis durée, distance sinon temps en cardio.
  const better = (n, o, m) => {
    if (!o || !Number.isFinite(n[0]) || (m === 'r' && !Number.isFinite(n[1]))) return '';
    const b = Number.isFinite(n[1]) ? n[1] : 0;
    const d = m === 't' ? (b - o[1] || n[0] - o[0]) : m === 'c' ? (b && o[1] ? b - o[1] : n[0] - o[0]) : b || o[1] ? Calc.e1rm([n[0], b]) - Calc.e1rm(o) : n[0] - o[0];
    return d > 0.05 ? 'up' : d < -0.05 ? 'down' : '';
  };
  const why = o => { const G = goal(o); return !G?.why ? '' : G.why === 'light' ? tx('Semaine légère : {k} pour récupérer.', { k: kgTxt(G.k) }) : G.why === 'load' ? tx('Toutes tes séries réussies la dernière fois : on monte à {k}.', { k: kgTxt(G.k) }) : G.why === 'miss' ? tx('Même charge : vise une répétition de plus sur les séries ratées.') : G.why === 'range' ? tx('Même charge : une répétition de plus par série, jusqu’à {b}. Ensuite, on montera la charge.', { b: G.r[1] }) : G.why === 'bw' ? tx('Toutes tes séries réussies : vise une répétition de plus par série.') : tx('Tiens 5 secondes de plus par série.'); };
  const hasH = n => exoData(n).some(x => x.d !== gym.d || x.i !== gym.i);
  const stepBtn = (j, i, f, dir, lab) => `<button type="button" class="st" data-st="${j}.${i}.${f}.${dir}" aria-label="${tx(dir > 0 ? 'Plus : {f}' : 'Moins : {f}', { f: lab })}">${dir > 0 ? '+' : '−'}</button>`;
  const exo = (o, j) => { const m = modeOf(o), F = FD(m), w = why(o); return `<section class="card exo" data-j="${j}">${exHead(o, j, `<div class="row">${hasH(o.n) ? `<button type="button" class="del" data-xh="${j}" aria-label="${tx('Historique de {n}', { n: esc(o.n) })}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16M7 15l4-4 3 3 5-6"/></svg></button>` : ''}<button type="button" class="del" data-dx="${j}" aria-label="${tx('Retirer {n}', { n: esc(exLbl(o.n)) })}">×</button></div>`)}
    ${o.old ? `<p class="small mut exlast">${tx('Dernière fois ({d}) : {s}', { d: o.od ? dt(o.od, { day: 'numeric', month: 'short' }) : '', s: o.old.map(z => setTxt(z, m)).join(' · ') })}</p>` : ''}
    ${o.r && !gym.edit ? `<p class="small mut exlast">${o.r[0] === o.r[1] ? tx('Objectif : {k} × {a} répétitions', { k: o.s.length, a: o.r[0] }) : tx('Objectif : {k} × {a} à {b} répétitions', { k: o.s.length, a: o.r[0], b: o.r[1] })}</p>` : ''}
    ${w ? `<p class="small exwhy">💡 ${w}</p>` : ''}
    <div class="set2 sh small mut" aria-hidden="true"><span></span><span>${F.ha}</span><span>${F.hb}</span><span></span><span></span></div>
    ${o.s.map((z, i) => { const p = sug(o, i), done = filled(z), b = better(z, o.old?.[i], m), la = tx(F.la, { n: i + 1 }), lb = tx(F.lb, { n: i + 1 }); return `<div class="set2${done ? ' done' : ''}"><span class="mut">${i + 1}</span><div class="field stf">${stepBtn(j, i, 0, -1, la)}<input data-r="${j}.${i}" inputmode="numeric" autocomplete="off" value="${val(z[0])}" placeholder="${p ? p[0] : '0'}" aria-label="${la}${p ? tx(', objectif {v}', { v: p[0] }) : ''}">${stepBtn(j, i, 0, 1, la)}</div><div class="field stf">${stepBtn(j, i, 1, -1, lb)}<input data-k="${j}.${i}" inputmode="decimal" autocomplete="off" value="${showB(z[1], m)}" placeholder="${p ? showB(p[1], m) : '0'}" aria-label="${lb}${p ? tx(', objectif {v}', { v: showB(p[1], m) }) : ''}">${stepBtn(j, i, 1, 1, lb)}</div><button type="button" class="tick${done ? ' on' : ''}" data-ok="${j}.${i}" aria-pressed="${done}" aria-label="${tx('Série {n} faite', { n: i + 1 })}">✓</button><span class="ar ${b}" aria-hidden="true">${b === 'up' ? '▲' : b === 'down' ? '▼' : ''}</span></div>`; }).join('')}
    <div class="row between"><button type="button" class="link small" data-as="${j}">${tx('+ Série')}</button>${o.s.length > 1 ? `<button type="button" class="link small mut" data-rs="${j}">${tx('Retirer la dernière')}</button>` : ''}</div></section>`; };
  const isT = gym.d === today();
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${isT ? tx('Séance du jour') : tx('Séance du {d}', { d: dt(gym.d) })}</h1></div><form novalidate>${LW ? `<section class="card lightw"><b>🦖 ${tx('Semaine légère')}</b><p class="small" style="margin-top:4px">${tx('6 semaines d’entraînement d’affilée, bravo ! Jusqu’au {d}, tes charges baissent de 10 % pour laisser ton corps récupérer. La progression reprend juste après.', { d: dt(LW.end, { weekday: 'long', day: 'numeric', month: 'long' }) })}</p></section>` : ''}
    <div class="q" style="margin-top:0"><label for="gt">${tx('Type de séance')}</label><div class="field"><input id="gt" list="gtl" autocomplete="off" maxlength="40" placeholder="${tx('Push, jambes, haut du corps…')}" value="${esc(gym.t)}"></div><datalist id="gtl">${[...new Set([...(state.tpl || []).map(p => p.n), ...sessions().map(g => g.t).filter(Boolean), ...TYPES.map((t, i) => lx(t, TYPES_EN[i]))])].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <p class="small mut" style="margin:16px 0 8px">${gym.edit ? tx('▲ tu fais mieux que la fois d’avant. 0 {u} pour le poids du corps.', { u: wU() }) : !gym.ex.some(o => o.old) ? tx('Note chaque série (poids et répétitions, ou durée), puis touche ✓. La prochaine fois, ton objectif du jour s’affichera en gris. 0 {u} pour le poids du corps.', { u: wU() }) : tx('En gris : ton objectif du jour. Touche ✓ quand la série est faite, ou ajuste avec − et +. ▲ tu fais mieux que la dernière fois. 0 {u} pour le poids du corps.', { u: wU() })}</p>
    <div id="gex">${gym.ex.map(exo).join('')}</div>
    <button type="button" class="btn ghost" id="gadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance')}</button>${gym.edit ? `<button type="button" class="btn link danger" id="gdel" style="background:none">${tx('Supprimer cette séance')}</button>` : ''}</div></form>`;
  const read = () => { gym.t = $('#gt').value;
    view.querySelectorAll('[data-r]').forEach(i => { const [j, k] = i.dataset.r.split('.'); gym.ex[j].s[k][0] = i.value.trim() ? parse(i.value) : NaN; });
    view.querySelectorAll('[data-k]').forEach(i => { const [j, k] = i.dataset.k.split('.'); gym.ex[j].s[k][1] = i.value.trim() ? FD(modeOf(gym.ex[j])).fromB(parse(i.value)) : NaN; }); };
  const touch = () => { gym.dirty = true; gymKeep(); };
  const redraw = (focus, fresh) => { if (!fresh) read(); touch(); const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  view.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { read(); const o = gym.ex[b.dataset.as]; if (o.s.length >= 20) return toast(tx('20 séries au maximum.')); o.s.push([NaN, NaN]); redraw(null, true); });
  view.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { read(); const o = gym.ex[b.dataset.rs]; o.s.pop(); untick(o, -1); redraw(null, true); });
  view.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { read(); gym.ex.splice(+b.dataset.dx, 1); redraw(null, true); });
  view.querySelectorAll('[data-xh]').forEach(b => b.onclick = () => { read(); gymKeep(); xh = { n: gym.ex[b.dataset.xh].n.trim() }; render(); });
  view.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { read(); gymKeep(); preciseFrom('gym', +b.dataset.mk, gym.ex[b.dataset.mk]); });
  // o.tk : séries remplies par ✓ (et pas tapées). Seules celles-là s'annulent d'un second ✓ : une série tapée à la main ne s'efface jamais par ✓.
  const untick = (o, i) => { if (o.tk) o.tk = o.tk.filter(k => k !== +i && k < o.s.length); };
  view.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { // ✓ : faire l'objectif proposé, valider ce qui est tapé, ou annuler un ✓
    read(); const [j, i] = b.dataset.ok.split('.'), o = gym.ex[j], z = o.s[i], m = modeOf(o), p = sug(o, +i), fin = Number.isFinite;
    if (filled(z) && o.tk?.includes(+i)) { o.s[i] = [NaN, NaN]; untick(o, i); }
    else if (filled(z)) { // tapé à la main : on garde, on complète seulement ce qui manque
      o.s[i] = [fin(z[0]) ? z[0] : p ? p[0] : NaN, fin(z[1]) ? z[1] : p ? p[1] : m === 'r' ? NaN : 0];
      if (!fin(o.s[i][0])) { redraw(null, true); return view.querySelector(`[data-r="${j}.${i}"]`)?.focus(); }
    }
    else { if (!p) return view.querySelector(`[data-r="${j}.${i}"]`).focus(); o.s[i] = [...p]; o.tk = [...(o.tk || []), +i]; }
    redraw(null, true);
  });
  view.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { // − / + : part de l'objectif si la case est vide
    read(); const [j, i, f, dir] = b.dataset.st.split('.').map(Number), o = gym.ex[j], m = modeOf(o), F = FD(m), z = o.s[i], p = sug(o, i); untick(o, i);
    if (f === 0) { const base = Number.isFinite(z[0]) ? z[0] : p ? p[0] : 0; z[0] = Math.max(1, Math.min(F.max, base + dir * F.sa)); if (!Number.isFinite(z[1])) z[1] = p ? p[1] : m === 'r' ? NaN : 0; }
    else { const cur = Number.isFinite(z[1]) ? F.toB(z[1]) : p ? F.toB(p[1]) : 0, v = Math.max(0, Math.round((cur + dir * F.sb) * 10) / 10); z[1] = F.fromB(v); if (!Number.isFinite(z[0]) && p) z[0] = p[0]; }
    redraw(null, true);
  });
  $('#gadd').onclick = () => { read(); gymKeep(); if (gym.ex.length >= 30) return toast(tx('30 exercices au maximum.')); pick = { to: 'gym', q: '', g: null, sel: [] }; render(); };
  view.querySelectorAll('[data-r],[data-k]').forEach(i => i.onfocus = () => i.select());
  view.querySelector('form').oninput = e => { // chaque saisie est gardée ; flèche et ✓ en direct
    read(); touch();
    const i = e.target, id = i.dataset.r || i.dataset.k; if (!id) return;
    const [j, k] = id.split('.'), o = gym.ex[j], m = modeOf(o), row = i.closest('.set2'), kf = row.querySelector('[data-k]'); untick(o, k); gymKeep();
    if (i.dataset.r && i.value.trim() && !kf.value.trim()) { const p = sug(o, +k); if (p) { kf.value = showB(p[1], m); read(); gymKeep(); } } // un premier chiffre sans le second : on reprend l'objectif
    const z = o.s[k], b = better(z, o.old?.[k], m), a = row.querySelector('.ar'), t = row.querySelector('.tick');
    a.className = `ar ${b}`; a.textContent = b === 'up' ? '▲' : b === 'down' ? '▼' : '';
    row.classList.toggle('done', filled(z)); t.classList.toggle('on', filled(z)); t.setAttribute('aria-pressed', filled(z));
  };
  const back = () => { gym = null; gymKeep(); render(); };
  $('#fb').onclick = () => gym.dirty ? ask(tx('Quitter sans enregistrer ?'), tx('Quitter'), back) : back();
  const store = g => { // g : la séance à enregistrer à sa place, ou null pour la supprimer
    const d = gym.d, before = state.entries[d], e = { ...before }, L = Calc.daySessions(e);
    if (gym.i === null || gym.i === undefined) { if (L.length >= 10) { toast(tx('10 séances par jour au maximum.')); return false; } L.push(g); } else if (g) L[gym.i] = g; else L.splice(gym.i, 1);
    Calc.setSessions(e, L); if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
    if (save()) return true; if (before) state.entries[d] = before; else delete state.entries[d]; return false; };
  // Après l'enregistrement d'une séance du jour : garder son type comme séance type, ou le mettre à jour.
  const offerTpl = (n, ex) => { // ex : les exercices présents dans la séance, faits ou non, avec leur mode et leur nombre de séries
    const T = state.tpl || [], j = T.findIndex(p => p.n.toLowerCase() === n.toLowerCase()), key = L => L.map(o => Calc.norm(o.n) + modeOf(o)).join('|');
    const put = L => { const b = state.tpl; state.tpl = Calc.cleanTpl(L); if (save()) { toast(tx('Séance type enregistrée')); render(false); } else state.tpl = b; };
    if (j < 0) { if (T.length < 30) ask(tx('Garder « {n} » comme séance type ?', { n }), tx('Garder'), () => put([...T, { n, ex }])); }
    else if (key(T[j].ex) !== key(ex)) ask(tx('Mettre à jour la séance type « {n} » avec ces exercices ?', { n: T[j].n }), tx('Mettre à jour'), () => put(T.map((p, i) => i === j ? { n: p.n, ex } : p)));
  };
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const L = gym.ex.map((o, j) => { const m = modeOf(o); return { n: o.n.trim(), m, j, s: o.s.filter(filled).map(([a, b]) => [a, m !== 'r' && !Number.isFinite(b) ? 0 : b]) }; });
    const lim = imperial ? { r: '1100 lb', t: '1100 lb', c: '186 mi' } : { r: '500 kg', t: '500 kg', c: '300 km' };
    const bad = o => { const [A, B] = Calc.EX_LIM[o.m]; return o.s.some(([a, b]) => !(a >= A[0] && a <= A[1] && Number.isInteger(a)) || !(b >= B[0] && b <= B[1] + 0.5)); };
    const noName = L.find(o => !o.n && o.s.length), badEx = L.find(bad), keep = L.filter(o => o.n && o.s.length);
    const msg = o => o.m === 't' ? tx('{n} : chaque série doit durer de 1 à 3600 secondes, avec une charge de 0 à {max}.', { n: o.n, max: lim.t }) : o.m === 'c' ? tx('{n} : la durée doit aller de 1 à 600 minutes, et la distance de 0 à {max}.', { n: o.n, max: lim.c }) : tx('{n} : chaque série doit avoir de 1 à 100 répétitions et une charge de 0 à {max}.', { n: o.n, max: lim.r });
    const err = noName ? [`[data-r="${noName.j}.0"]`, tx('Donne un nom à chaque exercice.')] : badEx ? [`[data-r="${badEx.j}.0"]`, msg(badEx)] : !keep.length ? ['[data-r="0.0"]', tx('Note au moins une série : touche ✓ ou tape tes chiffres.')] : null;
    if (err) { $('#xe').textContent = err[1]; return (view.querySelector(err[0]) || $('#gadd')).focus(); }
    const x = Calc.cleanEx(keep.map(o => ({ n: o.n, m: o.m, s: o.s }))), n = gym.t.trim().replace(/\s+/g, ' ').slice(0, 40), mine = gym.d === today();
    const shape = gym.ex.filter(o => o.n.trim()).map(o => ({ n: o.n.trim(), k: Math.min(20, o.s.length), m: o.m }));
    const gd = gym.d, best = () => Object.fromEntries(Calc.records(state, gd, 999).map(r => [Calc.norm(r.n), r])), was = best(); // records avant / après
    if (store({ t: n, x })) {
      toast(tx('Séance enregistrée')); back(); if (n && mine) offerTpl(n, shape);
      const pr = Object.entries(best()).filter(([k, r]) => was[k] && r.e > was[k].e && r.d === gd).map(([, r]) => r);
      if (pr.length) fete({ icon: '🏆', title: tx('Nouveau record !'), text: pr.length > 1 ? tx('{c} records d’un coup, dont {n} !', { n: pr[0].n, c: pr.length }) : tx('{n} : {r} × {k}. Ta meilleure perf à ce jour.', { n: pr[0].n, r: pr[0].r, k: wt(pr[0].k, imperial ? 0 : pr[0].k % 1 ? 1 : 0) }) });
      else dinoReact(/dans|danc/i.test(n || '') ? 'dance' : 'lift');
    }
  };
  if ($('#gdel')) $('#gdel').onclick = () => ask(tx('Supprimer cette séance ?'), tx('Supprimer'), () => { if (store(null)) { toast(tx('Séance supprimée')); back(); } });
}

/* Historique d'un exercice : record, courbe et chaque séance où il a été fait. */
function exoHist() {
  const H0 = exoData(xh.n), M = metric(H0), H = H0.filter(x => modeOf(x.o) === M.m);
  const P = H.map(x => { const b = bestOf(x.o.s, M.sc); return { d: x.d, s: x.o.s, b, v: M.v(b), k: M.sc(b) }; });
  const rec = P.length ? P.reduce((a, p) => p.k > a.k + 1e-9 ? p : a) : null;
  const chart = () => { // courbe simple, une valeur par séance
    const W = 320, Hh = 120, px = 8, py = 12, lo = Math.min(...P.map(p => p.v)), hi = Math.max(...P.map(p => p.v)), sp = hi - lo || 1;
    const X = i => px + i * (W - 2 * px) / (P.length - 1), Y = v => Hh - py - (v - lo) / sp * (Hh - 2 * py);
    return `<svg class="xchart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${tx('Évolution : {l}', { l: M.label })}"><line x1="0" x2="${W}" y1="${Y(lo)}" y2="${Y(lo)}" stroke="var(--line)"/><polyline points="${P.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${P.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="${p === rec ? 5 : 3.5}" fill="${p === rec ? 'var(--acc)' : 'var(--card)'}" stroke="var(--acc)" stroke-width="2"/>`).join('')}</svg>
      <div class="row between small mut"><span>${dt(P[0].d, { day: 'numeric', month: 'short' })} · ${M.unit(P[0].v)}</span><span>${dt(P.at(-1).d, { day: 'numeric', month: 'short' })} · ${M.unit(P.at(-1).v)}</span></div>`;
  };
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${esc(exLbl(xh.n))}</h1></div>
    ${M.m === 'c' ? '' : `<div class="row between exmus"><p class="small mut">${musTxt(exoInfo(xh.n))}</p><button class="link small" id="xmus">${exoInfo(xh.n)?.p?.length ? tx('Modifier') : tx('Préciser')}</button></div>`}
    ${!rec ? `<p class="mut">${tx('Pas encore d’historique pour cet exercice.')}</p>` : `<section class="card sum"><div class="lab">${tx('Record')}</div><div class="val big2"><b>${setTxt(rec.b, M.m)}</b></div><p class="small mut" style="margin-top:4px">${dt(rec.d)}${M.est ? ` · ${tx('Force estimée : {v}', { v: M.unit(rec.v) })}` : ''}</p></section>
    ${P.length > 1 ? `<section class="card" style="margin-top:12px"><div class="lab" style="margin-bottom:8px">${M.label}</div>${chart()}${M.est ? `<p class="small mut" style="margin-top:8px">${tx('La force estimée, c’est la charge que tu pourrais soulever une seule fois. Elle sert à comparer des séries différentes, comme 8 répétitions légères et 5 plus lourdes.')}</p>` : ''}</section>` : ''}
    <h2>${tx('Historique')}</h2><section class="card list">${P.slice().reverse().map(p => `<div class="frow"><span>${dt(p.d, { day: 'numeric', month: 'short', year: p.d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' })}${p === rec ? ' 🏆' : ''}<small>${esc(p.s.map(z => setTxt(z, M.m)).join(' · '))}</small></span><b>${setTxt(p.b, M.m)}</b></div>`).join('')}</section>`}`;
  $('#fb').onclick = () => { xh = null; render(); };
  if ($('#xmus')) $('#xmus').onclick = () => { const i = exoInfo(xh.n); mk = { n: xh.n, m: M.m, p: [...i?.p || []], s: [...i?.s || []], fixed: true, back: 'xh' }; render(); };
}

/* Choisir ses exercices : recherche, groupes de muscles, plusieurs à la fois, ou en créer un. */
function pickView() {
  const N = n => lx(n.fr, n.en);
  const mine = [...new Map([...(state.exo || []).map(o => o.n), ...sessions().flatMap(g => g.x.map(o => o.n))].map(n => [exKey(n), exLbl(n)])).values()];
  const all = [...new Map([...mine, ...EXO_LIST.map(N)].reverse().map(n => [exKey(n), n])).values()].reverse();
  const groups = [...(mine.length ? [['mine', tx('Mes exercices')]] : []), ...Object.entries(MUS()), ['car', tx('Cardio')]];
  if (!pick.g) pick.g = groups[0][0];
  const isIn = n => (pick.to === 'gym' ? gym.ex : gtpl.ex).some(o => exKey(o.n) === exKey(n));
  let rows = [];
  const row = (n, i) => { const on = pick.sel.some(x => exKey(x) === exKey(n)), had = isIn(n); rows.push(n);
    return `<button class="frow pkr" data-pk="${rows.length - 1}" aria-pressed="${on}" ${had ? 'disabled' : ''}><span>${esc(n)}<small>${had ? tx('Déjà dans la séance') : musTxt(exoInfo(n) || (mine.includes(n) ? { m: guessMode(n), p: [] } : null))}</small></span><b aria-hidden="true">${on ? '✓' : '+'}</b></button>`; };
  const list = () => { rows = []; const q = Calc.norm(pick.q || ''), words = q.split(' ').filter(Boolean);
    if (words.length) { const L = all.filter(n => { const k = Calc.norm(n); return words.every(w => k.includes(w)); }).slice(0, 60); return L.length ? `<section class="card list">${L.map(row).join('')}</section>` : `<p class="mut small">${tx('Aucun exercice trouvé.')}</p>`; }
    if (pick.g === 'mine') return `<section class="card list">${mine.map(row).join('')}</section>`;
    if (pick.g === 'car') return `<section class="card list">${all.filter(n => exoInfo(n)?.m === 'c').map(row).join('')}</section>`;
    const main = all.filter(n => exoInfo(n)?.p?.includes(pick.g)), also = all.filter(n => exoInfo(n)?.s?.includes(pick.g));
    return `<section class="card list">${main.map(row).join('')}</section>${also.length ? `<h2>${tx('Le travaillent aussi')}</h2><section class="card list">${also.map(row).join('')}</section>` : ''}`; };
  const foot = () => pick.sel.length ? txn(pick.sel.length, 'Ajouter {n} exercice', 'Ajouter {n} exercices') : '';
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Ajouter un exercice')}</h1></div>
    <div class="q" style="margin-top:0"><div class="field"><input id="pq" type="search" autocomplete="off" maxlength="60" placeholder="${tx('Chercher un exercice')}" aria-label="${tx('Chercher un exercice')}" value="${esc(pick.q || '')}"></div></div>
    <div class="chips pkg" role="group" aria-label="${tx('Muscles')}">${groups.map(([k, l]) => `<button data-pg="${k}" aria-pressed="${!pick.q && pick.g === k}">${l}</button>`).join('')}</div>
    <div id="pl" style="margin-top:12px">${list()}</div>
    <button class="btn ghost" id="pmk" style="margin-top:16px">${tx('+ Créer mon exercice')}</button>
    <div class="pkfoot" ${pick.sel.length ? '' : 'hidden'}><button class="btn" id="pok">${foot()}</button></div>`;
  const wire = () => view.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => {
    const n = rows[b.dataset.pk], i = pick.sel.findIndex(x => exKey(x) === exKey(n));
    if (i >= 0) pick.sel.splice(i, 1); else pick.sel.push(n);
    const on = i < 0; b.setAttribute('aria-pressed', on); b.querySelector('b').textContent = on ? '✓' : '+';
    $('.pkfoot').hidden = !pick.sel.length; $('#pok').textContent = foot();
  });
  wire();
  $('#pq').oninput = e => { pick.q = e.target.value; $('#pl').innerHTML = list(); wire(); view.querySelectorAll('[data-pg]').forEach(b => b.setAttribute('aria-pressed', !pick.q && pick.g === b.dataset.pg)); };
  view.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => { pick.g = b.dataset.pg; pick.q = ''; render(false); });
  $('#fb').onclick = () => { pick = null; render(); };
  $('#pmk').onclick = () => { mk = { n: (pick.q || '').trim(), m: 'r', p: [], s: [], back: 'pick' }; render(); };
  $('#pok').onclick = () => addPicked(pick.sel);
}
// Ajouter les exercices choisis à la séance (avec la dernière fois) ou à la séance type.
function addPicked(names) {
  const to = pick.to; pick = null;
  if (to === 'gym') {
    gym.ex = gym.ex.filter(o => o.n.trim() || o.s.some(filled));
    for (const n of names.slice(0, 30 - gym.ex.length)) { const L = lastEx(n, gym.d, gym.i ?? 99), m = guessMode(n);
      gym.ex.push({ n, ...(m === 'r' ? {} : { m }), old: L && modeOf(L) === m ? L.s : null, od: L && modeOf(L) === m ? L.d : null, s: L && modeOf(L) === m ? L.s.map(() => [NaN, NaN]) : Array.from({ length: m === 'c' ? 1 : 3 }, () => [NaN, NaN]) }); }
    gym.dirty = true; gymKeep();
  } else {
    gtpl.ex = gtpl.ex.filter(o => o.n.trim());
    for (const n of names.slice(0, 30 - gtpl.ex.length)) { const m = guessMode(n); gtpl.ex.push({ n, k: m === 'c' ? 1 : gtpl.ex.filter(o => modeOf(o) !== 'c').at(-1)?.k || 3, ...(m === 'r' ? {} : { m }), mp: true }); }
  }
  render(); setTimeout(() => view.querySelector('#gadd, #tadd')?.scrollIntoView({ block: 'end' }), 0);
}

/* Créer un exercice, ou préciser les muscles d'un exercice existant. */
function mkView() {
  const M = MUS(), chip = (k, on, a) => `<button type="button" data-${a}="${k}" aria-pressed="${on}">${M[k]}</button>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${mk.fixed ? esc(mk.n) : tx('Créer mon exercice')}</h1></div><form novalidate>
    ${mk.fixed ? '' : `<div class="q" style="margin-top:0"><label for="mn">${tx('Nom')}</label><div class="field"><input id="mn" autocomplete="off" maxlength="60" placeholder="${tx('Pompes diamant, tirage unilatéral…')}" value="${esc(mk.n)}"></div></div>`}
    ${mk.lockM ? '' : `<div class="setrow" style="margin-top:20px"><b>${tx('Comment tu le notes')}</b><div class="seg" style="margin:8px 0 0" role="group" aria-label="${tx('Comment tu le notes')}">${MODES().map(([v, l]) => `<button type="button" data-mm="${v}" aria-pressed="${mk.m === v}">${l}</button>`).join('')}</div>
      <p class="small mut" style="margin-top:8px">${mk.m === 't' ? tx('Des séries tenues en secondes, avec une charge si tu veux : gainage, chaise…') : mk.m === 'c' ? tx('Des minutes et une distance : course, vélo, rameur…') : tx('Des séries de répétitions, avec ou sans charge : développé, tractions, pompes…')}</p></div>`}
    ${mk.m === 'c' ? '' : `<h2>${tx('Travaille surtout')}</h2><div class="chips" role="group" aria-label="${tx('Travaille surtout')}">${Calc.MUSCLES.map(k => chip(k, mk.p.includes(k), 'mp')).join('')}</div>
    <h2>${tx('Travaille aussi')}</h2><div class="chips" role="group" aria-label="${tx('Travaille aussi')}">${Calc.MUSCLES.filter(k => !mk.p.includes(k)).map(k => chip(k, mk.s.includes(k), 'ms')).join('')}</div>
    <p class="small mut" style="margin-top:12px">${tx('« Surtout » : les muscles qui font le gros du travail. « Aussi » : ceux qui aident. Pour compter le volume, une série compte entière pour les premiers et à moitié pour les autres.')}</p>`}
    <p class="err" id="me" role="alert"></p><div class="foot"><button class="btn">${mk.fixed ? tx('Enregistrer') : tx('Créer l’exercice')}</button></div></form>`;
  const read = () => { if ($('#mn')) mk.n = $('#mn').value; };
  const redraw = () => { const y = scrollY; render(false); scrollTo(0, y); };
  view.querySelectorAll('[data-mm]').forEach(b => b.onclick = () => { read(); mk.m = b.dataset.mm; redraw(); });
  view.querySelectorAll('[data-mp]').forEach(b => b.onclick = () => { read(); const k = b.dataset.mp; mk.p = mk.p.includes(k) ? mk.p.filter(x => x !== k) : [...mk.p, k]; mk.s = mk.s.filter(x => x !== k); redraw(); });
  view.querySelectorAll('[data-ms]').forEach(b => b.onclick = () => { read(); const k = b.dataset.ms; mk.s = mk.s.includes(k) ? mk.s.filter(x => x !== k) : [...mk.s, k]; redraw(); });
  const back = () => { mk = null; render(); };
  $('#fb').onclick = back;
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const n = mk.n.trim().replace(/\s+/g, ' '), had = !mk.fixed && (exoInfo(n) || exoNames().find(x => Calc.norm(x) === Calc.norm(n)));
    const err = !n ? ['#mn', tx('Donne un nom à ton exercice.')] : had ? ['#mn', tx('« {n} » existe déjà : cherche-le dans la liste.', { n: exoInfo(n)?.n || had })] : mk.m !== 'c' && !mk.p.length ? ['[data-mp]', tx('Choisis au moins un muscle travaillé surtout.')] : null;
    if (err) { $('#me').textContent = err[1]; return view.querySelector(err[0])?.focus(); }
    const o = { n, m: mk.m, p: mk.p, s: mk.s }, before = state.exo;
    state.exo = Calc.cleanExo([o, ...(state.exo || []).filter(x => Calc.norm(x.n) !== Calc.norm(n))]);
    if (!save()) { state.exo = before; return; }
    toast(mk.fixed ? tx('Muscles enregistrés') : tx('Exercice créé'));
    if (mk.back === 'pick' && pick) { pick.sel.push(n); pick.q = ''; pick.g = 'mine'; }
    const ex = mk.back === 'gym' ? gym?.ex[mk.j] : mk.back === 'tpl' ? gtpl?.ex[mk.j] : null; // le type choisi s'applique à l'exercice de la séance
    if (ex && !mk.lockM) { if (mk.m === 'r') delete ex.m; else ex.m = mk.m; if (mk.back === 'tpl') { ex.mp = true; if (mk.m === 'c') ex.k = 1; } else if (mk.m === 'c') ex.s = ex.s.slice(0, 1); if (gym) gymKeep(); }
    back();
  };
}
