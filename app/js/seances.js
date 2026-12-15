/* ---------- Séances (onglet à part) ----------
   Plusieurs séances par jour (Calc.daySessions) : [{ t: type, x: exercices }].
   Les séances types (state.tpl) sont des modèles : nom, exercices et nombre de séries. En lancer une propose
   les chiffres de la dernière fois en gris ; on coche ✓ ce qu'on refait ou on tape ses chiffres.
   Seules les séries remplies sont enregistrées. Une séance enregistrée se rouvre depuis l'historique.
   La séance en cours est gardée sur le téléphone à chaque saisie : rien n'est perdu si l'app se ferme. */
// Charges gardées en kg, montrées en kg ou en lb ; 0 = poids du corps.
const loadNum = k => num1(Calc.r1(toW(k)));
const kgTxt = k => k ? `${loadNum(k)} ${wU()}` : tx('PDC');
const setTxt = z => `${z[0]} × ${kgTxt(z[1])}`;
const EXOS_EN = ['Bench press', 'Incline dumbbell press', 'Squat', 'Deadlift', 'Romanian deadlift', 'Overhead press', 'Pull-ups', 'Barbell row', 'Dumbbell row', 'Lat pulldown', 'Dips', 'Leg press', 'Lunges', 'Hip thrust', 'Leg curl', 'Leg extension', 'Biceps curl', 'Triceps pushdown', 'Lateral raises', 'Standing calf raises', 'Push-ups', 'Plank'];
const TYPES_EN = ['Push', 'Pull', 'Legs', 'Upper body', 'Lower body', 'Full body', 'Chest and back', 'Arms and shoulders'];
const EXOS = ['Développé couché', 'Développé incliné haltères', 'Squat', 'Soulevé de terre', 'Soulevé de terre roumain', 'Développé militaire', 'Tractions', 'Rowing barre', 'Rowing haltère', 'Tirage vertical', 'Dips', 'Presse à cuisses', 'Fentes', 'Hip thrust', 'Leg curl', 'Leg extension', 'Curl biceps', 'Extension triceps poulie', 'Élévations latérales', 'Mollets debout', 'Pompes', 'Gainage'];
const TYPES = ['Push', 'Pull', 'Jambes', 'Haut du corps', 'Bas du corps', 'Full body', 'Pecs-dos', 'Bras-épaules'];
// Toutes les séances, de la plus récente à la plus ancienne : { d, i (rang dans le jour), t, x }.
const sessions = () => Object.keys(state.entries).sort().reverse().flatMap(d => Calc.daySessions(state.entries[d]).map((g, i) => ({ d, i, t: g.t, x: g.x })).reverse());
const typeOf = g => g.t || tx('Séance');
const exoNames = () => [...new Set([...sessions().flatMap(g => g.x.map(o => o.n)), ...(state.tpl || []).flatMap(p => p.ex.map(o => o.n)), ...(lang === 'en' ? EXOS_EN : EXOS)])];
const PEN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>';
const filled = z => Number.isFinite(z[0]) || Number.isFinite(z[1]);
let xh = null, gtpl = null; // historique d'un exercice ouvert : { n } ; séance type en cours d'édition : { j, n, ex }
// Première ouverture : chaque type déjà utilisé devient une séance type, avec les exercices de sa dernière séance.
function tplInit() {
  if (state.tpl) return;
  const seen = new Map(); for (const g of sessions()) { const k = g.t.trim().toLowerCase(); if (k && !seen.has(k)) seen.set(k, { n: g.t, ex: g.x.map(o => ({ n: o.n, k: o.s.length })) }); }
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
// Poids du corps seulement : on compare les répétitions ; sinon la force estimée (Epley).
const scorer = L => L.every(x => x.o.s.every(z => !z[1])) ? z => z[0] : Calc.e1rm;
const bestOf = (s, sc) => s.reduce((a, z) => sc(z) > sc(a) ? z : a);

function seances() {
  if (xh) return exoHist();
  if (gtpl) return tplView();
  if (gym) return gymView();
  tplInit();
  const t = today(), L = sessions(), T = state.tpl;
  const exos = [...new Map(L.flatMap(g => g.x.map(o => [Calc.norm(o.n), o.n]))).values()].slice(0, 50);
  const both = `<div class="row" style="gap:10px;margin-top:12px"><button class="btn ghost" id="tnew">${tx('+ Séance type')}</button><button class="btn ghost" id="gfree">${tx('Séance libre')}</button></div>`;
  view.innerHTML = !L.length && !T.length ? `<div class="empty">${rex('hi')}<h1>${tx('Note ta première séance')}</h1><p class="mut">${tx('Crée tes séances types (Push, Jambes…) avec leurs exercices. À chaque fois, tu les reprends en un geste et l’app te montre ce que tu as fait la dernière fois.')}</p>${both}</div>`
    : `<h2 style="margin-top:4px">${tx('Mes séances types')}</h2>
      ${T.length ? `<section class="card list">${T.map((p, i) => `<div class="mrow"><button class="frow" data-go="${i}"><span>${esc(p.n)}<small>${esc(p.ex.map(o => o.n).join(', '))}</small></span><b aria-hidden="true">›</b></button><button class="del" data-te="${i}" aria-label="${tx('Modifier {n}', { n: esc(p.n) })}">${PEN}</button></div>`).join('')}</section>`
        : `<p class="mut small">${tx('Crée tes séances types (Push, Jambes…) pour les reprendre en un geste.')}</p>`}
      ${both}
      ${L.length ? `<h2>${tx('Historique')}</h2><section class="card list">${L.slice(0, 80).map(g => `<button class="frow" data-d="${g.d}" data-i="${g.i}"><span>${esc(typeOf(g))}<small>${esc(g.x.map(o => o.n).join(', '))}</small></span><b>${g.d === t ? tx('Aujourd’hui') : dt(g.d, { day: 'numeric', month: 'short' })}</b></button>`).join('')}</section>` : ''}
      ${exos.length ? `<h2>${tx('Mes exercices')}</h2><section class="card list">${exos.map((n, i) => { const H = exoData(n), sc = scorer(H), b = bestOf(H.flatMap(x => x.o.s), sc); return `<button class="frow" data-xn="${i}"><span>${esc(n)}<small>${txn(H.length, '{n} séance', '{n} séances')}</small></span><b>${tx('Record : {s}', { s: setTxt(b) })}</b></button>`; }).join('')}</section>` : ''}`;
  const blank = () => ({ n: '', old: null, s: [[NaN, NaN]] });
  const prevOf = (n, d, i) => { const p = Calc.lastEx(state.entries, n, d, i); return { old: p?.s || null, od: p?.d || null }; };
  const go = g => { gym = g; if (!gym.ex.length) gym.ex.push(blank()); gymKeep(); render(); };
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { const p = T[b.dataset.go]; // séance type : ses exercices, la dernière fois en gris
    go({ d: t, i: null, t: p.n, ex: p.ex.map(o => ({ n: o.n, ...prevOf(o.n, t, 99), s: Array.from({ length: o.k }, () => [NaN, NaN]) })) }); });
  view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const d = b.dataset.d, i = +b.dataset.i, g = Calc.daySessions(state.entries[d])[i]; // séance enregistrée : on la modifie
    go({ d, i, edit: true, t: g.t, ex: g.x.map(o => ({ n: o.n, ...prevOf(o.n, d, i), s: o.s.map(z => [...z]) })) }); });
  view.querySelectorAll('[data-te]').forEach(b => b.onclick = () => { const p = T[b.dataset.te]; gtpl = { j: +b.dataset.te, n: p.n, ex: p.ex.map(o => ({ ...o })) }; render(); });
  view.querySelectorAll('[data-xn]').forEach(b => b.onclick = () => { xh = { n: exos[b.dataset.xn] }; render(); });
  $('#tnew').onclick = () => { if (T.length >= 30) return toast(tx('30 séances types au maximum.')); gtpl = { j: null, n: '', ex: [{ n: '', k: 3 }] }; render(); };
  $('#gfree').onclick = () => go({ d: t, i: null, t: '', ex: [] });
}

/* Créer ou modifier une séance type : nom, exercices dans l'ordre, nombre de séries. */
function tplView() {
  const T = state.tpl;
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${gtpl.j === null ? tx('Nouvelle séance type') : tx('Modifier la séance type')}</h1></div><form novalidate>
    <div class="q" style="margin-top:0"><label for="tn">${tx('Nom')}</label><div class="field"><input id="tn" autocomplete="off" maxlength="40" placeholder="${tx('Push, jambes, haut du corps…')}" value="${esc(gtpl.n)}"></div></div>
    <datalist id="gnl">${exoNames().map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <h2>${tx('Exercices')}</h2>
    ${gtpl.ex.map((o, j) => `<section class="card exo"><div class="row between"><div class="field exn"><input data-tn="${j}" list="gnl" autocomplete="off" maxlength="60" placeholder="${tx('Nom de l’exercice')}" value="${esc(o.n)}" aria-label="${tx('Exercice {n}', { n: j + 1 })}"></div><button type="button" class="del" data-tx="${j}" aria-label="${tx('Retirer cet exercice')}">×</button></div>
      <div class="row between tpe"><div class="row"><button type="button" class="del" data-up="${j}" ${j ? '' : 'disabled'} aria-label="${tx('Monter')}">↑</button><button type="button" class="del" data-dn="${j}" ${j < gtpl.ex.length - 1 ? '' : 'disabled'} aria-label="${tx('Descendre')}">↓</button></div>
      <div class="row step"><button type="button" class="del" data-km="${j}" ${o.k > 1 ? '' : 'disabled'} aria-label="${tx('Une série de moins')}">−</button><span aria-live="polite">${txn(o.k, '{n} série', '{n} séries')}</span><button type="button" class="del" data-kp="${j}" ${o.k < 20 ? '' : 'disabled'} aria-label="${tx('Une série de plus')}">+</button></div></div></section>`).join('')}
    <button type="button" class="btn ghost" id="tadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="te" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance type')}</button>${gtpl.j !== null ? `<button type="button" class="btn link danger" id="tdel" style="background:none">${tx('Supprimer cette séance type')}</button>` : ''}</div></form>`;
  const read = () => { gtpl.n = $('#tn').value; view.querySelectorAll('[data-tn]').forEach(i => { gtpl.ex[i.dataset.tn].n = i.value; }); };
  const redraw = focus => { const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  const act = (k, fn) => view.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => { read(); fn(+b.dataset[k]); redraw(); });
  const swap = (a, b) => { [gtpl.ex[a], gtpl.ex[b]] = [gtpl.ex[b], gtpl.ex[a]]; };
  act('up', j => swap(j, j - 1)); act('dn', j => swap(j, j + 1));
  act('km', j => { gtpl.ex[j].k = Math.max(1, gtpl.ex[j].k - 1); }); act('kp', j => { gtpl.ex[j].k = Math.min(20, gtpl.ex[j].k + 1); });
  act('tx', j => { gtpl.ex.splice(j, 1); if (!gtpl.ex.length) gtpl.ex.push({ n: '', k: 3 }); });
  $('#tadd').onclick = () => { read(); if (gtpl.ex.length >= 30) return toast(tx('30 exercices au maximum.')); gtpl.ex.push({ n: '', k: gtpl.ex.at(-1)?.k || 3 }); redraw(`[data-tn="${gtpl.ex.length - 1}"]`); };
  view.querySelectorAll('[data-tn]').forEach(i => i.onchange = () => { const known = exoNames().find(x => Calc.norm(x) === Calc.norm(i.value.trim())); if (known) i.value = known; });
  const back = () => { gtpl = null; render(); };
  $('#fb').onclick = back;
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const n = gtpl.n.trim().replace(/\s+/g, ' '), ex = gtpl.ex.filter(o => o.n.trim());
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
  const load = v => Number.isFinite(v) ? val(Calc.r1(toW(v))) : ''; // charge en kg -> champ dans l'unité affichée
  // Ce que propose chaque série : la même série la dernière fois, sinon la série d'au-dessus.
  const sug = (o, i) => o.old?.[i] || o.s.slice(0, i).reverse().find(z => Number.isFinite(z[0]) && Number.isFinite(z[1])) || o.old?.at(-1) || null;
  // ▲ / ▼ sur la force estimée : 6 × 65 kg et 8 × 60 kg se valent presque.
  const better = (n, o) => { if (!o || !Number.isFinite(n[0]) || !Number.isFinite(n[1])) return ''; const a = n[1] || o[1] ? Calc.e1rm(n) - Calc.e1rm(o) : n[0] - o[0]; return a > 0.05 ? 'up' : a < -0.05 ? 'down' : ''; };
  const hasH = n => exoData(n).some(x => x.d !== gym.d || x.i !== gym.i);
  const exo = (o, j) => `<section class="card exo" data-j="${j}"><div class="row between"><div class="field exn"><input data-n="${j}" list="gnl" autocomplete="off" maxlength="60" placeholder="${tx('Nom de l’exercice')}" value="${esc(o.n)}" aria-label="${tx('Exercice {n}', { n: j + 1 })}"></div>${hasH(o.n) ? `<button type="button" class="del" data-xh="${j}" aria-label="${tx('Historique de {n}', { n: esc(o.n) })}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16M7 15l4-4 3 3 5-6"/></svg></button>` : ''}<button type="button" class="del" data-dx="${j}" aria-label="${tx('Retirer cet exercice')}">×</button></div>
    ${o.old ? `<p class="small mut exlast">${tx('Dernière fois ({d}) : {s}', { d: o.od ? dt(o.od, { day: 'numeric', month: 'short' }) : '', s: o.old.map(setTxt).join(' · ') })}</p>` : ''}
    <div class="set2 sh small mut" aria-hidden="true"><span></span><span>${tx('Rép.')}</span><span>${imperial ? 'Lb' : 'Kg'}</span><span></span><span></span></div>
    ${o.s.map((z, i) => { const p = sug(o, i), done = filled(z), b = better(z, o.old?.[i]); return `<div class="set2${done ? ' done' : ''}"><span class="mut">${i + 1}</span><div class="field"><input data-r="${j}.${i}" inputmode="numeric" autocomplete="off" value="${val(z[0])}" placeholder="${p ? p[0] : '0'}" aria-label="${tx('Répétitions, série {n}', { n: i + 1 })}${p ? tx(', dernière fois {v}', { v: p[0] }) : ''}"></div><div class="field"><input data-k="${j}.${i}" inputmode="decimal" autocomplete="off" value="${load(z[1])}" placeholder="${p ? load(p[1]) : '0'}" aria-label="${tx(imperial ? 'Livres, série {n}' : 'Kilos, série {n}', { n: i + 1 })}${p ? tx(', dernière fois {v}', { v: loadNum(p[1]) }) : ''}"></div><button type="button" class="tick${done ? ' on' : ''}" data-ok="${j}.${i}" aria-pressed="${done}" aria-label="${tx('Série {n} faite', { n: i + 1 })}">✓</button><span class="ar ${b}" aria-hidden="true">${b === 'up' ? '▲' : b === 'down' ? '▼' : ''}</span></div>`; }).join('')}
    <div class="row between"><button type="button" class="link small" data-as="${j}">${tx('+ Série')}</button>${o.s.length > 1 ? `<button type="button" class="link small mut" data-rs="${j}">${tx('Retirer la dernière')}</button>` : ''}</div></section>`;
  const isT = gym.d === today();
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${isT ? tx('Séance du jour') : tx('Séance du {d}', { d: dt(gym.d) })}</h1></div><form novalidate>
    <div class="q" style="margin-top:0"><label for="gt">${tx('Type de séance')}</label><div class="field"><input id="gt" list="gtl" autocomplete="off" maxlength="40" placeholder="${tx('Push, jambes, haut du corps…')}" value="${esc(gym.t)}"></div><datalist id="gtl">${[...new Set([...(state.tpl || []).map(p => p.n), ...sessions().map(g => g.t).filter(Boolean), ...(lang === 'en' ? TYPES_EN : TYPES)])].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <datalist id="gnl">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="small mut" style="margin:16px 0 8px">${tx('En gris : ta dernière fois. Touche ✓ pour refaire pareil, ou tape tes chiffres. ▲ tu fais mieux. 0 {u} pour le poids du corps.', { u: wU() })}</p>
    <div id="gex">${gym.ex.map(exo).join('')}</div>
    <button type="button" class="btn ghost" id="gadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance')}</button>${gym.edit ? `<button type="button" class="btn link danger" id="gdel" style="background:none">${tx('Supprimer cette séance')}</button>` : ''}</div></form>`;
  const read = () => { gym.t = $('#gt').value; view.querySelectorAll('[data-n]').forEach(i => { gym.ex[i.dataset.n].n = i.value; });
    view.querySelectorAll('[data-r]').forEach(i => { const [j, k] = i.dataset.r.split('.'); gym.ex[j].s[k][0] = i.value.trim() ? parse(i.value) : NaN; });
    view.querySelectorAll('[data-k]').forEach(i => { const [j, k] = i.dataset.k.split('.'); gym.ex[j].s[k][1] = i.value.trim() ? fromW(parse(i.value)) : NaN; }); };
  const touch = () => { gym.dirty = true; gymKeep(); };
  const redraw = (focus, fresh) => { if (!fresh) read(); touch(); const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  view.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { read(); const o = gym.ex[b.dataset.as]; if (o.s.length >= 20) return toast(tx('20 séries au maximum.')); o.s.push([NaN, NaN]); redraw(null, true); });
  view.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { read(); gym.ex[b.dataset.rs].s.pop(); redraw(null, true); });
  view.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { read(); gym.ex.splice(+b.dataset.dx, 1); if (!gym.ex.length) gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(null, true); });
  view.querySelectorAll('[data-xh]').forEach(b => b.onclick = () => { read(); gymKeep(); xh = { n: gym.ex[b.dataset.xh].n.trim() }; render(); });
  view.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { // ✓ : refaire la série proposée, ou l'annuler
    read(); const [j, i] = b.dataset.ok.split('.'), o = gym.ex[j];
    if (filled(o.s[i])) o.s[i] = [NaN, NaN];
    else { const p = sug(o, +i); if (!p) return view.querySelector(`[data-r="${j}.${i}"]`).focus(); o.s[i] = [...p]; }
    redraw(null, true);
  });
  $('#gadd').onclick = () => { read(); if (gym.ex.length >= 30) return toast(tx('30 exercices au maximum.')); gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(`[data-n="${gym.ex.length - 1}"]`, true); };
  view.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { // exercice reconnu : on propose sa dernière fois
    read(); const o = gym.ex[i.dataset.n], L = Calc.lastEx(state.entries, o.n, gym.d, gym.i ?? 99);
    const known = names.find(x => Calc.norm(x) === Calc.norm(o.n.trim())); if (known) o.n = known;
    o.old = L?.s || null; o.od = L?.d || null; if (L && !o.s.some(filled)) o.s = L.s.map(() => [NaN, NaN]);
    redraw(null, true);
  });
  view.querySelectorAll('[data-r],[data-k]').forEach(i => i.onfocus = () => i.select());
  view.querySelector('form').oninput = e => { // chaque saisie est gardée ; flèche et ✓ en direct
    read(); touch();
    const i = e.target, id = i.dataset.r || i.dataset.k; if (!id) return;
    const [j, k] = id.split('.'), o = gym.ex[j], row = i.closest('.set2'), kf = row.querySelector('[data-k]');
    if (i.dataset.r && i.value.trim() && !kf.value.trim()) { const p = sug(o, +k); if (p) { kf.value = load(p[1]); read(); gymKeep(); } } // des répétitions sans charge : on reprend la charge proposée
    const z = o.s[k], b = better(z, o.old?.[k]), a = row.querySelector('.ar'), t = row.querySelector('.tick');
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
  const offerTpl = (n, ex) => { // ex : les exercices présents dans la séance, faits ou non, avec leur nombre de séries
    const T = state.tpl || [], j = T.findIndex(p => p.n.toLowerCase() === n.toLowerCase()), key = L => L.map(o => Calc.norm(o.n)).join('|');
    const put = L => { const b = state.tpl; state.tpl = Calc.cleanTpl(L); if (save()) { toast(tx('Séance type enregistrée')); render(false); } else state.tpl = b; };
    if (j < 0) { if (T.length < 30) ask(tx('Garder « {n} » comme séance type ?', { n }), tx('Garder'), () => put([...T, { n, ex }])); }
    else if (key(T[j].ex) !== key(ex)) ask(tx('Mettre à jour la séance type « {n} » avec ces exercices ?', { n: T[j].n }), tx('Mettre à jour'), () => put(T.map((p, i) => i === j ? { n: p.n, ex } : p)));
  };
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const L = gym.ex.map(o => ({ n: o.n.trim(), s: o.s.filter(filled), j: gym.ex.indexOf(o) }));
    const noName = L.find(o => !o.n && o.s.length), badEx = L.find(o => o.s.some(([r, k]) => !(r >= 1 && r <= 100 && Number.isInteger(r)) || !(k >= 0 && k <= 500.5)));
    const keep = L.filter(o => o.n && o.s.length);
    const err = noName ? [`[data-n="${noName.j}"]`, tx('Donne un nom à chaque exercice.')] : badEx ? [`[data-n="${badEx.j}"]`, tx('{n} : chaque série doit avoir de 1 à 100 répétitions et une charge de 0 à {max}.', { n: badEx.n, max: imperial ? '1100 lb' : '500 kg' })] : !keep.length ? ['[data-r="0.0"]', tx('Note au moins une série : touche ✓ ou tape tes chiffres.')] : null;
    if (err) { $('#xe').textContent = err[1]; return view.querySelector(err[0])?.focus(); }
    const x = Calc.cleanEx(keep.map(o => ({ n: o.n, s: o.s }))), n = gym.t.trim().replace(/\s+/g, ' ').slice(0, 40), mine = gym.d === today();
    const shape = gym.ex.filter(o => o.n.trim()).map(o => ({ n: o.n.trim(), k: Math.min(20, o.s.length) }));
    if (store({ t: n, x })) { toast(tx('Séance enregistrée')); back(); if (n && mine) offerTpl(n, shape); }
  };
  if ($('#gdel')) $('#gdel').onclick = () => ask(tx('Supprimer cette séance ?'), tx('Supprimer'), () => { if (store(null)) { toast(tx('Séance supprimée')); back(); } });
}

/* Historique d'un exercice : record, courbe et chaque fois qu'il a été fait. */
function exoHist() {
  const H = exoData(xh.n), sc = scorer(H), bw = sc !== Calc.e1rm;
  const P = H.map(x => { const b = bestOf(x.o.s, sc); return { d: x.d, s: x.o.s, b, v: bw ? sc(b) : toW(sc(b)) }; });
  const rec = P.length ? P.reduce((a, p) => p.v > a.v + 1e-9 ? p : a) : null;
  const unit = v => bw ? txn(v, '{n} répétition', '{n} répétitions') : `${nf(Math.round(v))} ${wU()}`;
  const chart = () => { // courbe simple, une valeur par séance
    const W = 320, Hh = 120, px = 8, py = 12, lo = Math.min(...P.map(p => p.v)), hi = Math.max(...P.map(p => p.v)), sp = hi - lo || 1;
    const X = i => px + i * (W - 2 * px) / (P.length - 1), Y = v => Hh - py - (v - lo) / sp * (Hh - 2 * py);
    return `<svg class="xchart" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${bw ? tx('Évolution de tes répétitions') : tx('Évolution de ta force estimée')}"><line x1="0" x2="${W}" y1="${Y(lo)}" y2="${Y(lo)}" stroke="var(--line)"/><polyline points="${P.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${P.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="${p === rec ? 5 : 3.5}" fill="${p === rec ? 'var(--acc)' : 'var(--card)'}" stroke="var(--acc)" stroke-width="2"/>`).join('')}</svg>
      <div class="row between small mut"><span>${dt(P[0].d, { day: 'numeric', month: 'short' })} · ${unit(P[0].v)}</span><span>${dt(P.at(-1).d, { day: 'numeric', month: 'short' })} · ${unit(P.at(-1).v)}</span></div>`;
  };
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${esc(xh.n)}</h1></div>
    ${!rec ? `<p class="mut">${tx('Pas encore d’historique pour cet exercice.')}</p>` : `<section class="card sum"><div class="lab">${tx('Record')}</div><div class="val big2"><b>${setTxt(rec.b)}</b></div><p class="small mut" style="margin-top:4px">${dt(rec.d)}${bw ? '' : ` · ${tx('Force estimée : {v}', { v: unit(rec.v) })}`}</p></section>
    ${P.length > 1 ? `<section class="card" style="margin-top:12px"><div class="lab" style="margin-bottom:8px">${bw ? tx('Répétitions max') : tx('Force estimée')}</div>${chart()}${bw ? '' : `<p class="small mut" style="margin-top:8px">${tx('La force estimée, c’est la charge que tu pourrais soulever une seule fois. Elle sert à comparer des séries différentes, comme 8 répétitions légères et 5 plus lourdes.')}</p>`}</section>` : ''}
    <h2>${tx('Historique')}</h2><section class="card list">${P.slice().reverse().map(p => `<div class="frow"><span>${dt(p.d, { day: 'numeric', month: 'short', year: p.d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' })}${p === rec ? ' 🏆' : ''}<small>${esc(p.s.map(setTxt).join(' · '))}</small></span><b>${setTxt(p.b)}</b></div>`).join('')}</section>`}`;
  $('#fb').onclick = () => { xh = null; render(); };
}
