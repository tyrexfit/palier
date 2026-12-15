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
  if (/\b(fente|lunge)/.test(k)) return 'r';
  if (/\b(gainage|plank|planche|chaise|wall sit|hollow|l sit|suspension|dead hang)/.test(k)) return 't';
  if (/\b(course|courir|footing|jogging|run|running|velo|bike|cycling|spinning|rameur|rower|rowing machine|elliptique|elliptical|corde a sauter|jump rope|natation|swim|tapis|treadmill|escalier|stair|marche|walk|hiit|cardio)/.test(k)) return 'c';
  return 'r';
}
const EXOS_EN = ['Bench press', 'Incline dumbbell press', 'Squat', 'Deadlift', 'Romanian deadlift', 'Overhead press', 'Pull-ups', 'Barbell row', 'Dumbbell row', 'Lat pulldown', 'Dips', 'Leg press', 'Lunges', 'Hip thrust', 'Leg curl', 'Leg extension', 'Biceps curl', 'Triceps pushdown', 'Lateral raises', 'Standing calf raises', 'Push-ups', 'Plank', 'Running', 'Bike', 'Rowing machine', 'Incline walk', 'Jump rope'];
const TYPES_EN = ['Push', 'Pull', 'Legs', 'Upper body', 'Lower body', 'Full body', 'Chest and back', 'Arms and shoulders', 'Cardio'];
const EXOS = ['Développé couché', 'Développé incliné haltères', 'Squat', 'Soulevé de terre', 'Soulevé de terre roumain', 'Développé militaire', 'Tractions', 'Rowing barre', 'Rowing haltère', 'Tirage vertical', 'Dips', 'Presse à cuisses', 'Fentes', 'Hip thrust', 'Leg curl', 'Leg extension', 'Curl biceps', 'Extension triceps poulie', 'Élévations latérales', 'Mollets debout', 'Pompes', 'Gainage', 'Course', 'Vélo', 'Rameur', 'Marche inclinée', 'Corde à sauter'];
const TYPES = ['Push', 'Pull', 'Jambes', 'Haut du corps', 'Bas du corps', 'Full body', 'Pecs-dos', 'Bras-épaules', 'Cardio'];
// Toutes les séances, de la plus récente à la plus ancienne : { d, i (rang dans le jour), t, x }.
const sessions = () => Object.keys(state.entries).sort().reverse().flatMap(d => Calc.daySessions(state.entries[d]).map((g, i) => ({ d, i, t: g.t, x: g.x })).reverse());
const typeOf = g => g.t || tx('Séance');
const exoNames = () => [...new Set([...sessions().flatMap(g => g.x.map(o => o.n)), ...(state.tpl || []).flatMap(p => p.ex.map(o => o.n)), ...(lang === 'en' ? EXOS_EN : EXOS)])];
const PEN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>';
const filled = z => Number.isFinite(z[0]) || Number.isFinite(z[1]);
const MODES = () => [['r', tx('Répétitions')], ['t', tx('Durée')], ['c', tx('Cardio')]];
// Champs d'une série selon le mode : en-têtes, pas des boutons − / +, conversion du 2e champ, maximum du 1er.
const FD = m => m === 't' ? { ha: tx('Sec.'), hb: imperial ? 'Lb' : 'Kg', sa: 5, sb: imperial ? 5 : 2.5, la: 'Secondes, série {n}', lb: imperial ? 'Livres, série {n}' : 'Kilos, série {n}', toB: toW, fromB: fromW, max: 3600 }
  : m === 'c' ? { ha: tx('Min'), hb: imperial ? 'Mi' : 'Km', sa: 1, sb: 0.5, la: 'Minutes, série {n}', lb: imperial ? 'Miles, série {n}' : 'Kilomètres, série {n}', toB: toD, fromB: fromD, max: 600 }
  : { ha: tx('Rép.'), hb: imperial ? 'Lb' : 'Kg', sa: 1, sb: imperial ? 5 : 2.5, la: 'Répétitions, série {n}', lb: imperial ? 'Livres, série {n}' : 'Kilos, série {n}', toB: toW, fromB: fromW, max: 100 };
let xh = null, gtpl = null, sview = null; // historique d'un exercice : { n } ; séance type en édition : { j, n, ex } ; liste ouverte : 'h' historique, 'x' exercices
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
    gym = g; tab = 'seances';
    if (g.dirty) setTimeout(() => toast(tx('Séance reprise là où tu l’avais laissée')), 600);
  } catch { localStorage.removeItem(GYMK); }
}

/* Une ligne par séance où l'exercice a été fait, de la plus ancienne à la plus récente. */
function exoData(name) {
  const k = Calc.norm(name.trim()); if (!k) return [];
  return sessions().map(g => ({ d: g.d, i: g.i, o: g.x.find(o => Calc.norm(o.n) === k) })).filter(x => x.o).reverse();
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
function progress(old, m) {
  if (!old?.length) return null;
  const sameB = old.every(z => z[1] === old[0][1]), top = Math.max(...old.map(z => z[0]));
  if (m === 'c' || !sameB) return { s: old, why: '' };
  if (old.some(z => z[0] < top)) return { s: old.map(z => [Math.min(top, z[0] + 1), z[1]]), why: 'miss' };
  if (m === 't') return { s: old.map(z => [Math.min(3600, z[0] + 5), z[1]]), why: 'time' };
  if (!old[0][1]) return { s: old.map(z => [Math.min(100, z[0] + 1), 0]), why: 'bw' };
  const inc = imperial ? (toW(old[0][1]) >= 20 ? 5 : 2.5) / 2.2046226 : old[0][1] >= 20 ? 2.5 : 1, k = Math.min(500, Math.round((old[0][1] + inc) * 100) / 100);
  return { s: old.map(z => [z[0], k]), why: 'load', k };
}

function seances() {
  if (xh) return exoHist();
  if (gtpl) return tplView();
  if (gym) return gymView();
  if (sview) return listView();
  tplInit();
  const t = today(), L = sessions(), T = state.tpl, mine = L.filter(g => g.d === t), nx = new Set(L.flatMap(g => g.x.map(o => Calc.norm(o.n)))).size;
  const both = `<div class="row" style="gap:10px;margin-top:12px"><button class="btn ghost" id="tnew">${tx('+ Séance type')}</button><button class="btn ghost" id="gfree">${tx('Séance libre')}</button></div>`;
  view.innerHTML = !L.length && !T.length ? `<div class="empty">${rex('hi')}<h1>${tx('Note ta première séance')}</h1><p class="mut">${tx('Crée tes séances types (Push, Jambes…) avec leurs exercices. À chaque fois, tu les reprends en un geste et l’app te montre ce que tu as fait la dernière fois.')}</p>${both}</div>`
    : `<h2 style="margin-top:4px">${tx('Mes séances types')}</h2>
      ${T.length ? `<section class="card list">${T.map((p, i) => `<div class="mrow"><button class="frow" data-go="${i}"><span>${esc(p.n)}<small>${esc(p.ex.map(o => o.n).join(', '))}</small></span><b aria-hidden="true">›</b></button><button class="del" data-te="${i}" aria-label="${tx('Modifier {n}', { n: esc(p.n) })}">${PEN}</button></div>`).join('')}</section>`
        : `<p class="mut small">${tx('Crée tes séances types (Push, Jambes…) pour les reprendre en un geste.')}</p>`}
      ${both}
      ${mine.length ? `<h2>${tx('Aujourd’hui')}</h2><section class="card list">${mine.map(g => `<button class="frow" data-d="${g.d}" data-i="${g.i}"><span>${esc(typeOf(g))}<small>${esc(g.x.map(o => o.n).join(', '))}</small></span><b aria-hidden="true">›</b></button>`).join('')}</section>` : ''}
      ${L.length ? `<section class="card list" style="margin-top:24px"><button class="frow" id="hall"><span>${tx('Historique')}<small>${txn(L.length, '{n} séance', '{n} séances')}</small></span><b aria-hidden="true">›</b></button><button class="frow" id="xall"><span>${tx('Mes exercices')}<small>${txn(nx, '{n} exercice', '{n} exercices')}</small></span><b aria-hidden="true">›</b></button></section>` : ''}`;
  const blank = () => ({ n: '', old: null, s: [[NaN, NaN]] });
  // La dernière fois qu'on a fait cet exercice, si c'était dans le même mode.
  const prevOf = (n, m, d, i) => { const p = Calc.lastEx(state.entries, n, d, i); return p && modeOf(p) === m ? { old: p.s, od: p.d } : { old: null, od: null }; };
  const go = g => { gym = g; if (!gym.ex.length) gym.ex.push(blank()); gymKeep(); render(); };
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const p = T[b.dataset.go]; // séance type : ses exercices, l'objectif du jour en gris
    go({ d: t, i: null, t: p.n, ex: p.ex.map(o => { const m = modeOf(o); return { n: o.n, ...(m === 'r' ? {} : { m }), ...prevOf(o.n, m, t, 99), s: Array.from({ length: o.k }, () => [NaN, NaN]) }; }) }); });
  view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => openSession(b.dataset.d, +b.dataset.i));
  view.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { const p = T[b.dataset.te]; gtpl = { j: +b.dataset.te, n: p.n, ex: p.ex.map(o => ({ ...o, mp: true })) }; render(); });
  if ($('#hall')) { $('#hall').onclick = () => { sview = 'h'; render(); }; $('#xall').onclick = () => { sview = 'x'; render(); }; }
  $('#tnew').onclick = () => { if (T.length >= 30) return toast(tx('30 séances types au maximum.')); gtpl = { j: null, n: '', ex: [{ n: '', k: 3 }] }; render(); };
  $('#gfree').onclick = () => go({ d: t, i: null, t: '', ex: [] });
}
// Rouvrir une séance enregistrée pour la modifier.
function openSession(d, i) {
  const g = Calc.daySessions(state.entries[d])[i]; if (!g) return;
  gym = { d, i, edit: true, t: g.t, ex: g.x.map(o => { const m = modeOf(o), p = Calc.lastEx(state.entries, o.n, d, i), ok = p && modeOf(p) === m; return { n: o.n, ...(o.m ? { m: o.m } : {}), old: ok ? p.s : null, od: ok ? p.d : null, s: o.s.map(z => [...z]) }; }) };
  sview = null; gymKeep(); render();
}

/* Historique complet ou liste des exercices, ouverts depuis l'écran Séances. */
function listView() {
  const t = today(), L = sessions();
  const exos = [...new Map(L.flatMap(g => g.x.map(o => [Calc.norm(o.n), o.n]))).values()];
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${sview === 'h' ? tx('Historique') : tx('Mes exercices')}</h1></div>
    <section class="card list">${sview === 'h'
      ? L.slice(0, 300).map(g => `<button class="frow" data-d="${g.d}" data-i="${g.i}"><span>${esc(typeOf(g))}<small>${esc(g.x.map(o => o.n).join(', '))}</small></span><b>${g.d === t ? tx('Aujourd’hui') : dt(g.d, { day: 'numeric', month: 'short', year: g.d.slice(0, 4) === t.slice(0, 4) ? undefined : 'numeric' })}</b></button>`).join('')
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
    <datalist id="gnl">${exoNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <h2>${tx('Exercices')}</h2>
    ${gtpl.ex.map((o, j) => { const m = modeOf(o); return `<section class="card exo"><div class="row between"><div class="field exn"><input data-tn="${j}" list="gnl" autocomplete="off" maxlength="60" placeholder="${tx('Nom de l’exercice')}" value="${esc(o.n)}" aria-label="${tx('Exercice {n}', { n: j + 1 })}"></div><button type="button" class="del" data-tx="${j}" aria-label="${tx('Retirer cet exercice')}">×</button></div>
      <div class="seg unit msel" role="group" aria-label="${tx('Type d’exercice')}">${MODES().map(([v, l]) => `<button type="button" data-tm="${j}.${v}" aria-pressed="${m === v}">${l}</button>`).join('')}</div>
      <div class="row between tpe"><div class="row"><button type="button" class="del" data-up="${j}" ${j ? '' : 'disabled'} aria-label="${tx('Monter')}">↑</button><button type="button" class="del" data-dn="${j}" ${j < gtpl.ex.length - 1 ? '' : 'disabled'} aria-label="${tx('Descendre')}">↓</button></div>
      <div class="row step"><button type="button" class="del" data-km="${j}" ${o.k > 1 ? '' : 'disabled'} aria-label="${tx('Une série de moins')}">−</button><span aria-live="polite">${txn(o.k, '{n} série', '{n} séries')}</span><button type="button" class="del" data-kp="${j}" ${o.k < 20 ? '' : 'disabled'} aria-label="${tx('Une série de plus')}">+</button></div></div></section>`; }).join('')}
    <button type="button" class="btn ghost" id="tadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="te" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance type')}</button>${gtpl.j !== null ? `<button type="button" class="btn link danger" id="tdel" style="background:none">${tx('Supprimer cette séance type')}</button>` : ''}</div></form>`;
  const read = () => { gtpl.n = $('#tn').value; view.querySelectorAll('[data-tn]').forEach(i => { gtpl.ex[i.dataset.tn].n = i.value; }); };
  const redraw = focus => { const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  const act = (k, fn) => view.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => { read(); fn(+b.dataset[k]); redraw(); });
  const swap = (a, b) => { [gtpl.ex[a], gtpl.ex[b]] = [gtpl.ex[b], gtpl.ex[a]]; };
  act('up', j => swap(j, j - 1)); act('dn', j => swap(j, j + 1));
  act('km', j => { gtpl.ex[j].k = Math.max(1, gtpl.ex[j].k - 1); }); act('kp', j => { gtpl.ex[j].k = Math.min(20, gtpl.ex[j].k + 1); });
  act('tx', j => { gtpl.ex.splice(j, 1); if (!gtpl.ex.length) gtpl.ex.push({ n: '', k: 3 }); });
  view.querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { read(); const [j, m] = b.dataset.tm.split('.'), o = gtpl.ex[j]; o.m = m; o.mp = true; if (m === 'c' && o.k === 3) o.k = 1; redraw(); });
  $('#tadd').onclick = () => { read(); if (gtpl.ex.length >= 30) return toast(tx('30 exercices au maximum.')); gtpl.ex.push({ n: '', k: gtpl.ex.at(-1)?.k || 3 }); redraw(`[data-tn="${gtpl.ex.length - 1}"]`); };
  view.querySelectorAll('[data-tn]').forEach(i => i.onchange = () => { // nom reconnu : son mode d'après l'historique, sinon deviné
    read(); const o = gtpl.ex[i.dataset.tn], known = exoNames().find(x => Calc.norm(x) === Calc.norm(o.n.trim())); if (known) o.n = known;
    if (!o.mp && o.n.trim()) { const p = Calc.lastEx(state.entries, o.n, today(), 99); o.m = p ? modeOf(p) : autoMode(o.n); if (o.m === 'c' && o.k === 3) o.k = 1; }
    redraw();
  });
  const back = () => { gtpl = null; render(); };
  $('#fb').onclick = back;
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const n = gtpl.n.trim().replace(/\s+/g, ' '), ex = gtpl.ex.filter(o => o.n.trim()).map(o => ({ n: o.n, k: o.k, m: o.m }));
    const err = !n ? ['#tn', tx('Donne un nom à ta séance type.')] : T.some((p, j) => j !== gtpl.j && p.n.toLowerCase() === n.toLowerCase()) ? ['#tn', tx('Tu as déjà une séance type « {n} ».', { n })] : !ex.length ? ['[data-tn="0"]', tx('Ajoute au moins un exercice.')] : null;
    if (err) { $('#te').textContent = err[1]; return view.querySelector(err[0])?.focus(); }
    const L = [...T], p = { n, ex }; if (gtpl.j === null) L.push(p); else L[gtpl.j] = p;
    const before = state.tpl; state.tpl = Calc.cleanTpl(L);
    if (save()) { toast(tx('Séance type enregistrée')); back(); } else state.tpl = before;
  };
  if ($('#tdel')) $('#tdel').onclick = () => ask(tx('Supprimer la séance type « {n} » ? Tes séances déjà notées restent.', { n: T[gtpl.j].n }), tx('Supprimer'), () => {
    const before = state.tpl; state.tpl = T.filter((_, j) => j !== gtpl.j); if (save()) { toast(tx('Séance type supprimée')); back(); } else state.tpl = before; });
}

function gymView() {
  const names = exoNames();
  const val = v => Number.isFinite(v) ? String(v).replace('.', lang === 'fr' ? ',' : '.') : '';
  const showB = (v, m) => Number.isFinite(v) ? val(Calc.r1(FD(m).toB(v))) : ''; // 2e champ (kg, km) -> unité affichée
  const goal = o => gym.edit ? null : progress(o.old, modeOf(o));
  // Ce que propose chaque série : l'objectif du jour, sinon la série d'au-dessus.
  const sug = (o, i) => { const G = goal(o)?.s || o.old; return G?.[i] || o.s.slice(0, i).reverse().find(z => Number.isFinite(z[0]) && Number.isFinite(z[1])) || G?.at(-1) || null; };
  // ▲ / ▼ par rapport à la dernière fois : force estimée en répétitions, charge puis durée, distance sinon temps en cardio.
  const better = (n, o, m) => {
    if (!o || !Number.isFinite(n[0]) || (m === 'r' && !Number.isFinite(n[1]))) return '';
    const b = Number.isFinite(n[1]) ? n[1] : 0;
    const d = m === 't' ? (b - o[1] || n[0] - o[0]) : m === 'c' ? (b && o[1] ? b - o[1] : n[0] - o[0]) : b || o[1] ? Calc.e1rm([n[0], b]) - Calc.e1rm(o) : n[0] - o[0];
    return d > 0.05 ? 'up' : d < -0.05 ? 'down' : '';
  };
  const why = o => { const G = goal(o); return !G?.why ? '' : G.why === 'load' ? tx('Toutes tes séries réussies la dernière fois : on monte à {k}.', { k: kgTxt(G.k) }) : G.why === 'miss' ? tx('Même charge : vise une répétition de plus sur les séries ratées.') : G.why === 'bw' ? tx('Toutes tes séries réussies : vise une répétition de plus par série.') : tx('Tiens 5 secondes de plus par série.'); };
  const hasH = n => exoData(n).some(x => x.d !== gym.d || x.i !== gym.i);
  const stepBtn = (j, i, f, dir, lab) => `<button type="button" class="st" data-st="${j}.${i}.${f}.${dir}" aria-label="${tx(dir > 0 ? 'Plus : {f}' : 'Moins : {f}', { f: lab })}">${dir > 0 ? '+' : '−'}</button>`;
  const exo = (o, j) => { const m = modeOf(o), F = FD(m), w = why(o); return `<section class="card exo" data-j="${j}"><div class="row between"><div class="field exn"><input data-n="${j}" list="gnl" autocomplete="off" maxlength="60" placeholder="${tx('Nom de l’exercice')}" value="${esc(o.n)}" aria-label="${tx('Exercice {n}', { n: j + 1 })}"></div>${hasH(o.n) ? `<button type="button" class="del" data-xh="${j}" aria-label="${tx('Historique de {n}', { n: esc(o.n) })}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16M7 15l4-4 3 3 5-6"/></svg></button>` : ''}<button type="button" class="del" data-dx="${j}" aria-label="${tx('Retirer cet exercice')}">×</button></div>
    ${!o.old && !o.s.some(filled) ? `<div class="seg unit msel" role="group" aria-label="${tx('Type d’exercice')}">${MODES().map(([v, l]) => `<button type="button" data-md="${j}.${v}" aria-pressed="${m === v}">${l}</button>`).join('')}</div>` : ''}
    ${o.old ? `<p class="small mut exlast">${tx('Dernière fois ({d}) : {s}', { d: o.od ? dt(o.od, { day: 'numeric', month: 'short' }) : '', s: o.old.map(z => setTxt(z, m)).join(' · ') })}</p>` : ''}
    ${w ? `<p class="small exwhy">💡 ${w}</p>` : ''}
    <div class="set2 sh small mut" aria-hidden="true"><span></span><span>${F.ha}</span><span>${F.hb}</span><span></span><span></span></div>
    ${o.s.map((z, i) => { const p = sug(o, i), done = filled(z), b = better(z, o.old?.[i], m), la = tx(F.la, { n: i + 1 }), lb = tx(F.lb, { n: i + 1 }); return `<div class="set2${done ? ' done' : ''}"><span class="mut">${i + 1}</span><div class="field stf">${stepBtn(j, i, 0, -1, la)}<input data-r="${j}.${i}" inputmode="numeric" autocomplete="off" value="${val(z[0])}" placeholder="${p ? p[0] : '0'}" aria-label="${la}${p ? tx(', objectif {v}', { v: p[0] }) : ''}">${stepBtn(j, i, 0, 1, la)}</div><div class="field stf">${stepBtn(j, i, 1, -1, lb)}<input data-k="${j}.${i}" inputmode="decimal" autocomplete="off" value="${showB(z[1], m)}" placeholder="${p ? showB(p[1], m) : '0'}" aria-label="${lb}${p ? tx(', objectif {v}', { v: showB(p[1], m) }) : ''}">${stepBtn(j, i, 1, 1, lb)}</div><button type="button" class="tick${done ? ' on' : ''}" data-ok="${j}.${i}" aria-pressed="${done}" aria-label="${tx('Série {n} faite', { n: i + 1 })}">✓</button><span class="ar ${b}" aria-hidden="true">${b === 'up' ? '▲' : b === 'down' ? '▼' : ''}</span></div>`; }).join('')}
    <div class="row between"><button type="button" class="link small" data-as="${j}">${tx('+ Série')}</button>${o.s.length > 1 ? `<button type="button" class="link small mut" data-rs="${j}">${tx('Retirer la dernière')}</button>` : ''}</div></section>`; };
  const isT = gym.d === today();
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${isT ? tx('Séance du jour') : tx('Séance du {d}', { d: dt(gym.d) })}</h1></div><form novalidate>
    <div class="q" style="margin-top:0"><label for="gt">${tx('Type de séance')}</label><div class="field"><input id="gt" list="gtl" autocomplete="off" maxlength="40" placeholder="${tx('Push, jambes, haut du corps…')}" value="${esc(gym.t)}"></div><datalist id="gtl">${[...new Set([...(state.tpl || []).map(p => p.n), ...sessions().map(g => g.t).filter(Boolean), ...(lang === 'en' ? TYPES_EN : TYPES)])].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <datalist id="gnl">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="small mut" style="margin:16px 0 8px">${gym.edit ? tx('▲ tu fais mieux que la fois d’avant. 0 {u} pour le poids du corps.', { u: wU() }) : tx('En gris : ton objectif du jour. Touche ✓ quand la série est faite, ou ajuste avec − et +. ▲ tu fais mieux que la dernière fois. 0 {u} pour le poids du corps.', { u: wU() })}</p>
    <div id="gex">${gym.ex.map(exo).join('')}</div>
    <button type="button" class="btn ghost" id="gadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance')}</button>${gym.edit ? `<button type="button" class="btn link danger" id="gdel" style="background:none">${tx('Supprimer cette séance')}</button>` : ''}</div></form>`;
  const read = () => { gym.t = $('#gt').value; view.querySelectorAll('[data-n]').forEach(i => { gym.ex[i.dataset.n].n = i.value; });
    view.querySelectorAll('[data-r]').forEach(i => { const [j, k] = i.dataset.r.split('.'); gym.ex[j].s[k][0] = i.value.trim() ? parse(i.value) : NaN; });
    view.querySelectorAll('[data-k]').forEach(i => { const [j, k] = i.dataset.k.split('.'); gym.ex[j].s[k][1] = i.value.trim() ? FD(modeOf(gym.ex[j])).fromB(parse(i.value)) : NaN; }); };
  const touch = () => { gym.dirty = true; gymKeep(); };
  const redraw = (focus, fresh) => { if (!fresh) read(); touch(); const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  view.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { read(); const o = gym.ex[b.dataset.as]; if (o.s.length >= 20) return toast(tx('20 séries au maximum.')); o.s.push([NaN, NaN]); redraw(null, true); });
  view.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { read(); gym.ex[b.dataset.rs].s.pop(); redraw(null, true); });
  view.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { read(); gym.ex.splice(+b.dataset.dx, 1); if (!gym.ex.length) gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(null, true); });
  view.querySelectorAll('[data-xh]').forEach(b => b.onclick = () => { read(); gymKeep(); xh = { n: gym.ex[b.dataset.xh].n.trim() }; render(); });
  view.querySelectorAll('[data-md]').forEach(b => b.onclick = () => { read(); const [j, m] = b.dataset.md.split('.'), o = gym.ex[j]; if (m === 'r') delete o.m; else o.m = m; redraw(null, true); });
  view.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { // ✓ : faire l'objectif proposé, ou annuler la série
    read(); const [j, i] = b.dataset.ok.split('.'), o = gym.ex[j];
    if (filled(o.s[i])) o.s[i] = [NaN, NaN];
    else { const p = sug(o, +i); if (!p) return view.querySelector(`[data-r="${j}.${i}"]`).focus(); o.s[i] = [...p]; }
    redraw(null, true);
  });
  view.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { // − / + : part de l'objectif si la case est vide
    read(); const [j, i, f, dir] = b.dataset.st.split('.').map(Number), o = gym.ex[j], m = modeOf(o), F = FD(m), z = o.s[i], p = sug(o, i);
    if (f === 0) { const base = Number.isFinite(z[0]) ? z[0] : p ? p[0] : 0; z[0] = Math.max(1, Math.min(F.max, base + dir * F.sa)); if (!Number.isFinite(z[1])) z[1] = p ? p[1] : m === 'r' ? NaN : 0; }
    else { const cur = Number.isFinite(z[1]) ? F.toB(z[1]) : p ? F.toB(p[1]) : 0, v = Math.max(0, Math.round((cur + dir * F.sb) * 10) / 10); z[1] = F.fromB(v); if (!Number.isFinite(z[0]) && p) z[0] = p[0]; }
    redraw(null, true);
  });
  $('#gadd').onclick = () => { read(); if (gym.ex.length >= 30) return toast(tx('30 exercices au maximum.')); gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(`[data-n="${gym.ex.length - 1}"]`, true); };
  view.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { // exercice reconnu : son mode et sa dernière fois
    read(); const o = gym.ex[i.dataset.n], L = Calc.lastEx(state.entries, o.n, gym.d, gym.i ?? 99);
    const known = names.find(x => Calc.norm(x) === Calc.norm(o.n.trim())); if (known) o.n = known;
    const m = L ? modeOf(L) : o.s.some(filled) ? modeOf(o) : autoMode(o.n); if (m === 'r') delete o.m; else o.m = m;
    o.old = L?.s || null; o.od = L?.d || null; if (L && !o.s.some(filled)) o.s = L.s.map(() => [NaN, NaN]);
    redraw(null, true);
  });
  view.querySelectorAll('[data-r],[data-k]').forEach(i => i.onfocus = () => i.select());
  view.querySelector('form').oninput = e => { // chaque saisie est gardée ; flèche et ✓ en direct
    read(); touch();
    const i = e.target, id = i.dataset.r || i.dataset.k; if (!id) return;
    const [j, k] = id.split('.'), o = gym.ex[j], m = modeOf(o), row = i.closest('.set2'), kf = row.querySelector('[data-k]');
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
    const err = noName ? [`[data-n="${noName.j}"]`, tx('Donne un nom à chaque exercice.')] : badEx ? [`[data-n="${badEx.j}"]`, msg(badEx)] : !keep.length ? ['[data-r="0.0"]', tx('Note au moins une série : touche ✓ ou tape tes chiffres.')] : null;
    if (err) { $('#xe').textContent = err[1]; return view.querySelector(err[0])?.focus(); }
    const x = Calc.cleanEx(keep.map(o => ({ n: o.n, m: o.m, s: o.s }))), n = gym.t.trim().replace(/\s+/g, ' ').slice(0, 40), mine = gym.d === today();
    const shape = gym.ex.filter(o => o.n.trim()).map(o => ({ n: o.n.trim(), k: Math.min(20, o.s.length), m: o.m }));
    if (store({ t: n, x })) { toast(tx('Séance enregistrée')); back(); if (n && mine) offerTpl(n, shape); }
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
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${esc(xh.n)}</h1></div>
    ${!rec ? `<p class="mut">${tx('Pas encore d’historique pour cet exercice.')}</p>` : `<section class="card sum"><div class="lab">${tx('Record')}</div><div class="val big2"><b>${setTxt(rec.b, M.m)}</b></div><p class="small mut" style="margin-top:4px">${dt(rec.d)}${M.est ? ` · ${tx('Force estimée : {v}', { v: M.unit(rec.v) })}` : ''}</p></section>
    ${P.length > 1 ? `<section class="card" style="margin-top:12px"><div class="lab" style="margin-bottom:8px">${M.label}</div>${chart()}${M.est ? `<p class="small mut" style="margin-top:8px">${tx('La force estimée, c’est la charge que tu pourrais soulever une seule fois. Elle sert à comparer des séries différentes, comme 8 répétitions légères et 5 plus lourdes.')}</p>` : ''}</section>` : ''}
    <h2>${tx('Historique')}</h2><section class="card list">${P.slice().reverse().map(p => `<div class="frow"><span>${dt(p.d, { day: 'numeric', month: 'short', year: p.d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' })}${p === rec ? ' 🏆' : ''}<small>${esc(p.s.map(z => setTxt(z, M.m)).join(' · '))}</small></span><b>${setTxt(p.b, M.m)}</b></div>`).join('')}</section>`}`;
  $('#fb').onclick = () => { xh = null; render(); };
}
