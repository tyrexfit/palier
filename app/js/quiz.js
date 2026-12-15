/* Étape « Ton activité » : liste des sports choisis, avec fois par semaine et durée ; niveau en musculation seulement si muscu. */
function sportStep() {
  const list = () => {
    $('#spl').innerHTML = draft.sports.map(x => `<div class="card sprow" data-row="${x.s}"><b>${SPORTS[x.s]}</b><div class="pair"><div><label for="n-${x.s}">Fois par semaine</label><div class="field"><input id="n-${x.s}" data-k="n" inputmode="numeric" autocomplete="off" maxlength="2" value="${Number.isFinite(x.n) ? x.n : ''}"><span>×</span></div></div><div><label for="d-${x.s}">Durée</label><div class="field"><input id="d-${x.s}" data-k="d" inputmode="numeric" autocomplete="off" maxlength="3" value="${Number.isFinite(x.d) ? x.d : ''}"><span>min</span></div></div></div></div>`).join('');
    $('#spl').querySelectorAll('input').forEach(i => i.oninput = () => { const x = draft.sports.find(y => y.s === i.closest('[data-row]').dataset.row); x[i.dataset.k] = parse(i.value); $('#e-sports').textContent = ''; });
    const muscu = draft.sports.some(x => x.s === 'muscu');
    if (!muscu) $('#lvl').innerHTML = '';
    else if (!$('#lvl').innerHTML) { $('#lvl').innerHTML = opts('mlevel', LEVELS, 'Ton niveau en musculation'); }
  };
  view.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => {
    const k = b.dataset.sp, on = draft.sports.some(x => x.s === k);
    draft.sports = on ? draft.sports.filter(x => x.s !== k) : [...draft.sports, { s: k, n: k === 'muscu' ? 4 : 2, d: 60 }];
    b.setAttribute('aria-pressed', !on); $('#e-sports').textContent = ''; list();
    if (!on) $(`#n-${k}`)?.focus();
  });
  list();
}

/* ---------- Questionnaire ---------- */
const GOALS = { perte: ['Perdre du poids', 'Sécher en gardant un max de muscle'], prise: ['Prendre du poids', 'Construire du muscle sans trop de gras'], recomp: ['Recomposition', 'Garder un poids stable, plus de muscle et moins de gras'] };
const LEVELS = { debutant: ['Débutant', 'Moins d’1 an de pratique régulière'], intermediaire: ['Intermédiaire', '1 à 3 ans'], avance: ['Avancé', 'Plus de 3 ans'], nsp: ['Je ne sais pas', 'On part sur débutant'] };
const DAILY = { assis: ['Surtout assis', 'Bureau, études, voiture'], debout: ['Souvent debout', 'Vente, service, cours, tu marches pas mal'], physique: ['Métier physique', 'Chantier, manutention, livraison à pied'] };
const SPORTS = { muscu: 'Musculation', course: 'Course à pied', velo: 'Vélo', natation: 'Natation', foot: 'Foot', collectif: 'Basket, hand, volley', combat: 'Sports de combat', raquette: 'Tennis, padel, badminton', fitness: 'Fitness, cardio, HIIT', autre: 'Autre sport' };
const ACT_DAILY = { faible: 'assis', moyen: 'assis', actif: 'debout', tres: 'physique' }; // anciens profils
const opts = (name, map, title, cls = '') => `<fieldset><legend>${title}</legend><div class="opts ${cls}">${Object.entries(map).map(([v, [a, b]]) =>
  `<label class="opt"><input type="radio" name="${name}" value="${v}" ${draft[name] === v ? 'checked' : ''}><span>${a}${b ? `<small>${b}</small>` : ''}</span></label>`).join('')}</div><p class="err" id="e-${name}"></p></fieldset>`;
const num = (name, label, unit, mode = 'numeric') => `<div class="q"><label for="f-${name}">${label}</label><div class="field"><input id="f-${name}" name="${name}" inputmode="${mode}" autocomplete="off" value="${Number.isFinite(draft[name]) ? String(draft[name]).replace('.', ',') : ''}" aria-describedby="e-${name}"><span>${unit}</span></div><p class="err" id="e-${name}"></p></div>`;

const sig = d => [d.goal, d.weight, d.bf, d.sex, d.age, d.height, d.daily, JSON.stringify(d.sports || []), d.level].join();
const span = w => w < 9 ? `${w} semaine${w > 1 ? 's' : ''}` : `${nf(Math.round(w / 4.345))} mois`;
const ADVICE = {
  sec: 'Une perte n’est pas conseillée à ton poids. La recomposition te correspond mieux.',
  palier: 'C’est encore loin : avance palier par palier. Je te propose une première étape.',
  gras: 'Avec ta masse grasse actuelle, une perte ou une recomposition d’abord serait plus efficace.'
};
const PACE = {
  perte: { doux: ['Très doux', 'Facile à tenir, mais les résultats se voient lentement.'], bien: ['Bon rythme', 'Le meilleur équilibre pour garder ton muscle et ta force.'], rapide: ['Rapide', 'Plus de faim et plus de risque de perdre du muscle. À garder pour une courte période.'], trop: ['Trop rapide', 'Il faudrait manger trop peu pour y arriver.'] },
  prise: { doux: ['Très doux', 'Très peu de gras, mais une progression lente.'], bien: ['Bon rythme', 'Assez pour construire du muscle sans trop de gras.'], rapide: ['Rapide', 'Une bonne partie du poids pris sera du gras.'], trop: ['Trop rapide', 'Tu prendrais surtout du gras.'] }
};

function quiz() {
  const edit = !!state, recomp = draft.goal === 'recomp';
  const seq = recomp ? ['goal', 'toi', 'sport', 'plan'] : ['goal', 'toi', 'sport', 'cible', 'plan'];
  if (!draft.sports) { draft.daily ||= ACT_DAILY[draft.activity]; draft.sports = []; draft.mlevel = edit ? draft.level : undefined; } // anciens profils
  const s = seq[step];
  const bar = `<div class="steps" role="img" aria-label="Étape ${step + 1} sur ${seq.length}">${seq.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
  if (s === 'cible') { // conseils recalculés seulement si le profil a changé
    const g = sig(draft);
    if (draft.sig !== g) { draft.target = Calc.advice(draft, draft.weight).suggest ?? NaN; draft.pace = Calc.paceZones(draft, draft.weight).suggest; draft.sig = g; }
  }
  const back = step || edit ? `<button type="button" class="btn ghost" id="back">${step ? 'Retour' : 'Annuler'}</button>` : '';
  let body, next = 'Continuer';
  if (s === 'goal') body = `${edit ? '' : rex('hi')}<h1>Quel est ton objectif ?</h1>${opts('goal', GOALS, '<span class="mut small">Tu pourras en changer plus tard.</span>')}`;
  if (s === 'toi') body = `<h1>Parle-moi de toi</h1><p class="mut">Ça sert à estimer tes calories. Tout reste sur ton téléphone.</p>
    ${opts('sex', { h: ['Homme'], f: ['Femme'] }, 'Sexe', 'two')}${num('age', 'Âge', 'ans')}${num('height', 'Taille', 'cm')}
    ${edit ? '' : num('weight', 'Poids actuel', 'kg', 'decimal')}
    <div class="q"><label for="f-bf">Masse grasse, à peu près</label><div class="field"><input id="f-bf" name="bf" inputmode="decimal" autocomplete="off" value="${draft.bf ? String(draft.bf).replace('.', ',') : ''}" ${draft.bf === null ? 'disabled' : ''} aria-describedby="e-bf"><span>%</span></div>
    <label class="check"><input type="checkbox" id="nobf" ${draft.bf === null ? 'checked' : ''}>Je ne sais pas</label><p class="err" id="e-bf"></p>
    <details id="test"><summary>M’estimer avec un mètre</summary><div class="card"><p class="small mut">Choisis d’abord ton sexe et entre ta taille en cm.</p><div id="tf"></div><p id="tr" aria-live="polite" style="margin-top:12px"></p><button type="button" class="btn ghost" id="tu" hidden></button></div></details></div>
    `;
  if (s === 'sport') body = `<h1>Ton activité</h1><p class="mut">Pour estimer ce que tu dépenses chaque jour.</p>
    ${opts('daily', DAILY, 'Au quotidien')}
    <fieldset><legend>Tes sports <span class="mut small" style="font-weight:400">facultatif</span></legend><p class="small mut" style="margin:-4px 0 10px">Touche ceux que tu pratiques chaque semaine.</p>
    <div class="chips" id="spc" style="margin:0">${Object.entries(SPORTS).map(([k, l]) => `<button type="button" data-sp="${k}" aria-pressed="${draft.sports.some(x => x.s === k)}">${l}</button>`).join('')}</div>
    <div id="spl"></div><p class="err" id="e-sports"></p></fieldset><div id="lvl"></div>`;
  if (s === 'cible') {
    const a = Calc.advice(draft, draft.weight), z = Calc.paceZones(draft, draft.weight), pc = v => `calc(15px + ${((v - .05) / (z.end - .05)).toFixed(4)} * (100% - 30px))`;
    body = `<h1>${draft.goal === 'perte' ? 'Combien veux-tu perdre ?' : 'Combien veux-tu prendre ?'}</h1><p class="mut">Ton poids actuel : ${kg(draft.weight)} kg</p>
      <section class="card tip">${a.lo === null ? `<p>${ADVICE.sec}</p><button type="button" class="link" id="torecomp">Passer en recomposition</button>`
        : `<p class="mut small">Poids conseillé</p><p class="range">${nf(a.lo, a.lo % 1 ? 1 : 0)} à ${nf(a.hi, a.hi % 1 ? 1 : 0)} kg</p><p class="small">${a.flag ? ADVICE[a.flag] + ' ' : ''}<span class="mut">${draft.goal === 'prise' ? 'Selon ton niveau en musculation.' : draft.bf ? `D’après tes ${nf(draft.bf)} % de masse grasse, en gardant ton muscle.` : 'D’après ta taille et ton niveau. C’est moins précis sans ta masse grasse, surtout si tu es très musclé.'}</span></p>`}</section>
      ${num('target', 'Ton cap', 'kg', 'decimal')}
      <div class="q"><label for="f-pace">Rythme par semaine</label><section class="card pace"><div class="hero"><span id="pv"></span> <small>kg</small></div>
      <input type="range" id="f-pace" name="pace" min="0.05" max="${z.end}" step="0.05" value="${draft.pace}" aria-describedby="pd" style="--a:${pc(z.lo)};--b:${pc(z.hi)}">
      <div class="row between small mut"><span>Plus doux</span><span><i></i>Conseillé</span><span>Plus rapide</span></div>
      <div id="pd" aria-live="polite"><h2 id="pt"></h2><p id="px"></p></div></section><p class="err" id="e-pace"></p></div>`;
  }
  if (s === 'plan') {
    const p = Calc.computePlan(draft, draft.weight); draft.plan = p;
    const pace = recomp ? 'Poids stable' : `${signed(p.rate, 2)} kg par semaine`;
    const note = recomp ? 'Le miroir et tes charges à la salle compteront plus que la balance.' : `Pour aller vers ${kg(draft.target)} kg, en ${span(p.weeks)} environ si tu tiens le rythme.`;
    body = `<h1>Ton plan de départ</h1><div class="hero">${nf(p.kcal)} <small>kcal par jour</small></div><p style="margin:8px 0 20px">${note}</p>
      <div class="card"><dl><dt>Protéines</dt><dd>${p.p} g</dd><dt>Glucides</dt><dd>${p.c} g</dd><dt>Lipides</dt><dd>${p.f} g</dd><dt>Rythme</dt><dd>${pace}</dd><dt>Dépense estimée</dt><dd>${nf(p.tdee)} kcal</dd></dl></div>
      <p class="mut small" style="margin-top:16px">C’est une estimation : le bilan la corrige selon ton poids réel. Enceinte, suivi médical ou antécédent de trouble alimentaire : vois d’abord un professionnel de santé.</p>`;
    next = edit ? 'Appliquer ce plan' : 'Commencer';
  }
  view.innerHTML = `${bar}<form novalidate>${body}<div class="foot"><button class="btn">${next}</button>${back}</div>${!edit && !step ? '<button type="button" class="link" id="login0" style="width:100%;margin-top:8px">J’ai déjà un compte</button><button type="button" class="link" id="restore" style="width:100%">J’ai un fichier de sauvegarde</button><p style="text-align:center;margin-top:4px">' + infoLink() + '</p>' : ''}</form>`;
  const f = view.querySelector('form');
  const read = () => {
    new FormData(f).forEach((v, k) => { draft[k] = k === 'pace' ? +v : ['age', 'height', 'weight', 'target', 'bf'].includes(k) ? parse(v) : v; });
    if ($('#nobf')?.checked) draft.bf = null;
  };
  if ($('#nobf')) $('#nobf').onchange = e => { $('#f-bf').disabled = e.target.checked; if (e.target.checked) $('#f-bf').value = ''; else $('#f-bf').focus(); $('#e-bf').textContent = ''; };
  if ($('#test')) {
    const tours = draft.tours ||= {}; let est = null;
    const calc = () => {
      const sex = view.querySelector('[name=sex]:checked')?.value, h = parse($('#f-height').value);
      est = sex && h >= 130 && h <= 220 ? Calc.bodyFat(sex, h, { t: tours.t, c: tours.c, h: sex === 'f' ? tours.h : 0 }) : null;
      const full = sex && HOW[sex].every(([k]) => Number.isFinite(tours[k]));
      $('#tr').textContent = est !== null ? `Environ ${nf(est)} %. ${BFNOTE}` : full ? 'Ces mesures ne donnent pas de résultat possible. Vérifie-les, ainsi que ta taille.' : '';
      $('#tu').hidden = est === null; if (est !== null) $('#tu').textContent = `Utiliser ${nf(est)} %`;
    };
    const fields = () => {
      const sex = view.querySelector('[name=sex]:checked')?.value;
      $('#tf').innerHTML = sex ? HOW[sex].map(([k, l, how]) => tourField(k, l, how, Number.isFinite(tours[k]) ? String(tours[k]).replace('.', ',') : null)).join('') : '';
      $('#tf').querySelectorAll('[data-t]').forEach(i => i.oninput = () => { const v = parse(i.value), [a, b] = LIM[i.dataset.t]; tours[i.dataset.t] = v >= a && v <= b ? Calc.r1(v) : NaN; calc(); });
      calc();
    };
    fields();
    view.querySelectorAll('[name=sex]').forEach(r => r.addEventListener('change', fields));
    $('#f-height').addEventListener('input', calc);
    $('#tu').onclick = () => { $('#nobf').checked = false; $('#f-bf').disabled = false; $('#f-bf').value = nf(est); $('#e-bf').textContent = ''; $('#test').open = false; $('#f-bf').scrollIntoView({ block: 'center' }); };
  }
  if (s === 'sport') sportStep();
  if ($('#torecomp')) $('#torecomp').onclick = () => { draft.goal = 'recomp'; render(); };
  const live = () => { // le curseur réagit tout de suite
    const pace = +$('#f-pace').value, d = { ...draft, pace, target: parse($('#f-target').value) }, lv = Calc.paceLevel(d, d.weight), [t, x] = PACE[d.goal][lv];
    const plan = Calc.computePlan(d, d.weight), okT = !Calc.validate(d, d.weight).target;
    $('#pv').textContent = nf(pace, 2); $('#pt').textContent = t;
    $('#px').textContent = x + (lv === 'trop' ? ` Ton maximum : ${nf(Calc.paceZones(d, d.weight).max, 2)} kg.` : ` Environ ${nf(plan.kcal)} kcal par jour${okT ? `, ${span(plan.weeks)} jusqu’à ton cap` : ''}.${d.goal === 'perte' && plan.tdee - plan.kcal > 500 ? ' À plus de 500 kcal de déficit, tu peux garder ta force, mais prendre du muscle devient difficile.' : ''}`);
    $('#f-pace').setAttribute('aria-valuetext', `${nf(pace, 2)} kg par semaine, ${t}`);
  };
  if (s === 'cible') live();
  if ($('#back')) $('#back').onclick = () => { if (step) { read(); step--; } else draft = null; render(); };
  if ($('#restore')) $('#restore').onclick = restore;
  bindInfo();
  if ($('#login0')) $('#login0').onclick = () => { login = { step: 'email' }; render(); };
  f.oninput = e => { const x = view.querySelector('#e-' + e.target.name); if (x) x.textContent = ''; if (s === 'cible') live(); };
  f.onsubmit = e => {
    e.preventDefault(); read();
    const errs = {}, all = Calc.validate(draft, draft.weight);
    if (s === 'toi') {
      ['sex'].forEach(k => { if (!draft[k]) errs[k] = 'Choisis une réponse.'; });
      ['age', 'height', 'weight', 'bf'].forEach(k => { if (all[k]) errs[k] = all[k]; });
    }
    if (s === 'sport') {
      if (!draft.daily) errs.daily = 'Choisis une réponse.';
      const bad = draft.sports.find(x => !(Number.isInteger(x.n) && x.n >= 1 && x.n <= 14) || !(Number.isInteger(x.d) && x.d >= 10 && x.d <= 300));
      if (bad) errs.sports = `${SPORTS[bad.s]} : entre de 1 à 14 fois par semaine, et de 10 à 300 minutes.`;
      else if (draft.sports.reduce((a, x) => a + x.n * x.d, 0) > 30 * 60) errs.sports = 'Plus de 30 heures de sport par semaine : vérifie tes chiffres.';
      const muscu = draft.sports.some(x => x.s === 'muscu');
      if (muscu && !draft.mlevel) errs.mlevel = 'Choisis une réponse.';
      draft.level = muscu && LEVELS[draft.mlevel] && draft.mlevel !== 'nsp' ? draft.mlevel : 'debutant';
      draft.activity = Calc.actOf(draft, draft.weight);
    }
    if (s === 'cible') Object.assign(errs, all);
    view.querySelectorAll('.err').forEach(x => x.textContent = errs[x.id.slice(2)] || '');
    const first = Object.keys(errs).map(k => view.querySelector(`[name="${k}"]`)).filter(Boolean).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)[0];
    const stop = first || (Object.keys(errs).length ? view.querySelector('#spl input') || view.querySelector('#spc button') : null);
    if (stop) { stop.focus(); stop.closest('.q,fieldset').scrollIntoView({ block: 'center' }); return; }
    if (s !== 'plan') { step++; return render(); }
    const { goal, sex, age, height, activity, level, bf, target, pace, plan, daily, sports } = draft;
    const profile = { goal, sex, age, height, activity, level, bf, daily, sports: Calc.cleanSports(sports), ...(recomp ? {} : { target, pace }) };
    const old = state;
    state = { app: 'palier', v: 1, backupAt: null, ...(state || { entries: { [today()]: { w: Calc.r1(draft.weight) } } }), profile, plan, planDate: today() };
    const tv = Object.fromEntries(HOW[sex].map(([k]) => [k, draft.tours?.[k]]).filter(x => Number.isFinite(x[1])));
    if (Object.keys(tv).length) state.entries = { ...state.entries, [today()]: { ...state.entries[today()], ...tv } };
    if (!save()) { state = old; return; }
    navigator.storage?.persist?.();
    draft = null; step = 0; tab = 'jour'; day = today();
    if (!old && !Cloud.session()) login = { step: 'email', first: true }; // premier plan : on propose la sauvegarde, « Plus tard » possible
    render();
  };
}
