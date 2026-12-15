(() => {
  const KEY = 'palier.v1', $ = s => document.querySelector(s), view = $('#view');
  const today = () => Calc.iso(new Date());
  const nf = (n, d = 0) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const kg = n => nf(n, 1);
  const signed = (n, d = 1) => { const r = +n.toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '') + nf(Math.abs(r), d); };
  const dt = (s, o = { day: 'numeric', month: 'long' }) => new Date(s + 'T12:00').toLocaleDateString('fr-FR', o);
  const dLong = s => dt(s, { day: 'numeric', month: 'long', year: 'numeric' });
  const parse = s => { const t = String(s).replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d*)?$/.test(t) ? +t : NaN; };

  let state = null, tab = 'jour', day = today(), seen = today(), range = 30, mview = 'poids', bview = 'semaine', tview = 'bf', cgoal = null, food = null, gym = null, fview = false, aview = false, fwhen = 'semaine', draft = null, step = 0, login = null;

  function load() {
    try { state = Calc.sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { state = null; }
    if (state) fillMacros();
  }
  /* Aliments notés avant le suivi des glucides et lipides : on les complète depuis la table Ciqual (même nom, mêmes calories). */
  function fillMacros() {
    const T = new Map(CIQUAL.map(r => [r[0], r]));
    const fix = it => { const r = it && it.g != null && it.c == null && it.f == null && T.get(it.n); if (r && r[1] === it.k && r[3] != null && r[4] != null) { it.c = r[3]; it.f = r[4]; } };
    for (const e of Object.values(state.entries)) e.f?.forEach(fix);
    state.recents?.forEach(fix); state.meals?.forEach(m => m.items.forEach(fix));
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { toast('Impossible d’enregistrer sur ce téléphone. Quitte la navigation privée et réessaie.', 6000); return false; }
    if (Cloud.session()) { Cloud.setMeta({ ...Cloud.meta(), dirty: Date.now() }); queueSync(); }
    newBadges();
    return true;
  }
  function newBadges() { // première fois : on mémorise sans rien annoncer
    try {
      const ok = Calc.badges(state, today()).filter(b => b.ok), had = JSON.parse(localStorage.getItem('palier.badges') || 'null');
      localStorage.setItem('palier.badges', JSON.stringify(ok.map(b => b.id)));
      const fresh = had ? ok.filter(b => !had.includes(b.id)) : [];
      if (fresh.length) setTimeout(() => toast(`Nouveau badge : ${fresh[0].icon} ${fresh[0].name}${fresh.length > 1 ? ` (+${fresh.length - 1})` : ''}`, 3500), 1300);
    } catch { /* stockage plein : pas d'annonce */ }
  }
  /* ---------- Thème de Noël : du 1er décembre au 6 janvier, ou toujours / jamais (Profil → Réglages) ---------- */
  const NOEL = 'palier.noel';
  let noel = false, snowStop = null;
  function noelApply() {
    const v = localStorage.getItem(NOEL) || 'auto', d = new Date();
    noel = v === 'oui' || (v === 'auto' && (d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)));
    document.documentElement.classList.toggle('noel', noel);
    document.querySelectorAll('meta[name=theme-color]').forEach(m => m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
    snowStop?.(); snowStop = noel && !matchMedia('(prefers-reduced-motion: reduce)').matches ? snow() : null;
  }
  // Quelques flocons derrière le contenu ; en pause quand l'app est cachée.
  function snow() {
    const cv = document.createElement('canvas'), cx = cv.getContext('2d'); cv.id = 'snow'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
    let W, H, raf = 0; const dpr = Math.min(2, devicePixelRatio || 1);
    const size = () => { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; cx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const F = Array.from({ length: 36 }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.2, v: .25 + Math.random() * .5, a: Math.random() * 6.3 }));
    const dark = matchMedia('(prefers-color-scheme: dark)');
    const draw = () => {
      cx.clearRect(0, 0, W, H); cx.fillStyle = dark.matches ? 'rgba(255,255,255,.75)' : 'rgba(150,172,196,.55)';
      for (const f of F) { f.y += f.v; f.a += .01; f.x += Math.sin(f.a) * .3; if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; } cx.beginPath(); cx.arc(f.x, f.y, f.r, 0, 6.283); cx.fill(); }
      raf = requestAnimationFrame(draw);
    };
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(draw); };
    addEventListener('resize', size); document.addEventListener('visibilitychange', vis); vis();
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', vis); cv.remove(); };
  }
  const rexSrc = (dodo = false) => `${dodo ? 'rex-dodo' : 'rex'}${noel ? '-noel' : ''}.svg`;
  const rex = (cls = '', dodo = false) => `<img class="rex ${cls}" src="${rexSrc(dodo)}" alt="" width="200" height="200">`;
  const num1 = n => nf(n, n % 1 ? 1 : 0);
  let tt;
  function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
  function ask(text, yes, fn) {
    $('#dlgText').textContent = text; $('#dlgYes').textContent = yes;
    $('#dlgNo').onclick = () => $('#dlg').close();
    $('#dlgYes').onclick = () => { $('#dlg').close(); fn(); };
    $('#dlg').showModal();
  }

  function render(top = true) {
    const on = !!state && !draft && !login;
    $('#tabs').hidden = !on;
    document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    if (login) loginView(); else if (!on) { draft ||= { goal: 'perte' }; quiz(); } else ({ jour, repas, mesures, bilan: semaine, profil })[tab]();
    if (top) scrollTo(0, 0);
    if (on && tab === 'jour' && !touring && !localStorage.getItem(APP ? TOUR : HINT)) setTimeout(() => APP ? tourStart() : tourStart(HINT_STEPS, HINT), 400);
  }
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; if (tab === 'jour' || tab === 'repas') day = today(); cgoal = null; food = null; gym = null; fview = false; aview = false; scanStop?.(); render(); } };

  /* ---------- Tour guidé : Ty, le petit T-rex, présente l'app ----------
     Un voile sombre avec un trou autour de l'élément montré, et Ty qui parle dans une bulle. */
  const TOUR = 'palier.tour', HINT = 'palier.installhint';
  // Le tour ne se lance que dans l'app installée ; dans le navigateur, Ty propose de l'installer.
  const APP = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const HINT_STEPS = [{ tab: 'jour', end: true, btn: 'Compris', say: IOS
    ? 'Installe-moi sur ton écran d’accueil, c’est bien mieux ! Dans Safari, touche Partager ⬆︎ puis « Sur l’écran d’accueil ». Je te ferai visiter là-bas 🦖'
    : 'Installe-moi sur ton écran d’accueil, c’est bien mieux ! Ouvre le menu ⋮ du navigateur puis « Installer l’application » ou « Ajouter à l’écran d’accueil ». Je te ferai visiter là-bas 🦖' }];
  const TOUR_STEPS = [
    { tab: 'jour', say: 'Salut, moi c’est Ty ! Je vais te faire visiter TyFit. Ça prend une minute.' },
    { tab: 'jour', t: '.weigh', say: 'Chaque matin, à jeun, glisse la règle ou tape ton poids. Je fais la moyenne pour lisser les variations d’un jour à l’autre.' },
    { tab: 'jour', t: '.goals', say: 'Tes objectifs du jour : pas, sommeil, calories et protéines. La couleur te dit où tu en es. Touche une ligne pour la remplir.' },
    { tab: 'repas', t: '.sum', say: 'Ici, tu notes ce que tu manges. Je te montre tes calories, glucides, lipides et protéines. Touche ⇄ pour voir ce qu’il te reste.' },
    { tab: 'repas', t: '.slot', say: 'Touche + pour ajouter un aliment : cherche-le ou scanne son code-barres. Un repas que tu manges souvent ? Garde-le en favori.' },
    { tab: 'mesures', t: '.seg', say: 'Ta courbe de poids, tes mensurations et tes séances de sport, avec tes charges de la dernière fois à côté.' },
    { tab: 'bilan', t: '.verdict', say: 'Chaque semaine, je regarde comment tu avances et j’ajuste tes calories si besoin.' },
    { tab: 'bilan', bv: 'trophees', t: '.badges', say: 'Tes trophées ! Pèse-toi, note tes repas, marche, et tu les débloques un par un. Touche un badge pour savoir comment le gagner.' },
    { tab: 'bilan', bv: 'conseils', t: '.tipc', say: 'Et ici, mes conseils faits pour toi : calories, protéines, rythme… avec les sources scientifiques.' },
    { tab: 'profil', t: '#fopen', up: true, say: 'Défie tes potes : qui fait le plus de pas cette semaine ?' },
    { tab: 'profil', t: '.switch', up: true, say: 'Sur iPhone, active les pas automatiques : tes pas arrivent tout seuls depuis l’app Santé.' },
    { tab: 'jour', say: 'C’est parti ! Tu pourras revoir ce tour dans Profil. On se retrouve demain matin sur la balance 😉', end: true }
  ];
  let touring = false;
  function tourStart(STEPS = TOUR_STEPS, FLAG = TOUR) {
    if (touring || !state || draft || login) return;
    touring = true; let i = 0;
    const box = document.createElement('div');
    box.id = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Visite guidée');
    box.innerHTML = `<div class="hole"></div><div class="talk"><div class="say">${rex()}<p class="bubble" aria-live="polite"></p></div>
      <div class="row between"><button class="link" id="tskip">Passer</button><span class="dots" aria-hidden="true">${STEPS.length < 2 ? '' : STEPS.map(() => '<i></i>').join('')}</span><button class="btn" id="tnext">Suivant</button></div></div>`;
    document.body.append(box); document.body.classList.add('touring');
    const hole = box.querySelector('.hole'), talk = box.querySelector('.talk'), bubble = box.querySelector('.bubble'), next = box.querySelector('#tnext');
    let el = null;
    const place = () => {
      if (!el) { hole.className = 'hole none'; talk.classList.remove('top'); return; }
      const r = el.getBoundingClientRect(), p = 8, tall = r.height > innerHeight * .45;
      // élément très haut (grille de badges) : on éclaire seulement la partie visible au-dessus de la bulle
      const bottom = tall ? Math.min(r.bottom + p, innerHeight - talk.offsetHeight - 28) : r.bottom + p;
      hole.className = 'hole';
      Object.assign(hole.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: Math.max(0, bottom - r.top + p) + 'px' });
      talk.classList.toggle('top', !tall && r.top + r.height / 2 > innerHeight * .55);
    };
    const show = () => {
      const s = STEPS[i];
      if (tab !== s.tab || food || gym || fview || aview || cgoal) { tab = s.tab; day = today(); food = gym = cgoal = null; fview = aview = false; scanStop?.(); }
      if (s.tab === 'mesures') mview = 'poids';
      if (s.tab === 'bilan') bview = s.bv || 'semaine';
      render(false);
      el = s.t ? document.querySelector(s.t) : null; if (el && s.up) el = el.closest('section') || el;
      if (el && el.offsetHeight > innerHeight * .45) scrollTo({ top: 0, behavior: 'instant' }); // haut de page : on voit aussi le titre
      else if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' }); else scrollTo(0, 0);
      place();
      bubble.textContent = noel && STEPS === TOUR_STEPS && i === 0 ? `Ho ho ho ! ${s.say}` : s.say;
      box.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i));
      next.textContent = s.btn || (s.end ? 'C’est parti' : i ? 'Suivant' : 'On y va');
      box.querySelector('#tskip').hidden = !!s.end;
      talk.classList.remove('pop'); void talk.offsetWidth; talk.classList.add('pop');
      next.focus({ preventScroll: true });
    };
    const done = () => {
      try { localStorage.setItem(FLAG, '1'); } catch { /* stockage plein */ }
      removeEventListener('resize', place); removeEventListener('scroll', place);
      box.remove(); document.body.classList.remove('touring'); touring = false;
      tab = 'jour'; day = today(); render();
    };
    next.onclick = () => { if (++i >= STEPS.length) done(); else show(); };
    box.querySelector('#tskip').onclick = done;
    box.addEventListener('keydown', e => { if (e.key === 'Escape') done(); else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next ? box.querySelector('#tskip:not([hidden])') || next : next).focus(); } });
    addEventListener('resize', place); addEventListener('scroll', place, { passive: true });
    show();
  }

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
    view.innerHTML = `${bar}<form novalidate>${body}<div class="foot"><button class="btn">${next}</button>${back}</div>${!edit && !step ? '<button type="button" class="link" id="login0" style="width:100%;margin-top:8px">J’ai déjà un compte</button><button type="button" class="link" id="restore" style="width:100%">J’ai un fichier de sauvegarde</button>' : ''}</form>`;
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
      draft = null; step = 0; tab = 'jour'; day = today(); render();
    };
  }

  /* ---------- Jour ---------- */
  function put(d, field, v) {
    const before = state.entries[d], e = { ...before };
    if (v === null) delete e[field]; else e[field] = v;
    if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
    if (save()) return true;
    if (before) state.entries[d] = before; else delete state.entries[d];
    return false;
  }
  function updateCard() { // plan calculé avec d'anciens réglages : on propose, on n'impose pas
    const w = Calc.avg7(state.entries, today()) ?? Calc.lastWeight(state.entries, today()); if (!w) return;
    const np = Calc.computePlan(state.profile, w), old = state.plan.kcal;
    $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="upd" style="margin-bottom:16px"><b>Les calculs ont été vérifiés</b><p class="small" style="margin:4px 0 12px">Ton objectif recalculé est de ${nf(np.kcal)} kcal et ${np.p} g de protéines, au lieu de ${nf(old)} kcal et ${state.plan.p} g.</p><button class="btn" id="updY">Mettre à jour</button><button class="btn ghost" id="updN">Garder mon plan</button></section>`);
    const apply = (plan, planDate) => { const o = state; state = { ...state, plan, planDate }; if (save()) render(false); else state = o; };
    $('#updY').onclick = () => apply(np, today());
    $('#updN').onclick = () => apply({ ...state.plan, cv: Calc.CALC_VERSION }, state.planDate);
  }
  function trendText(d) {
    const a = Calc.avg7(state.entries, d), b = Calc.avg7(state.entries, Calc.addDays(d, -7));
    if (a === null) { const n = 3 - Calc.values(state.entries, d, 'w').length; return `Encore ${n} pesée${n > 1 ? 's' : ''} pour voir ta moyenne`; }
    return `Moyenne sur 7 jours : <b>${kg(a)} kg</b>${b === null ? '' : `<br><span class="mut">${signed(a - b)} kg en une semaine</span>`}`;
  }
  function dayNav() {
    const t = today(), name = day === t ? 'Aujourd’hui' : day === Calc.addDays(t, -1) ? 'Hier' : dt(day, { weekday: 'long', day: 'numeric', month: 'long' });
    return `<div class="row between day"><button id="prev" aria-label="Jour précédent">‹</button><h1>${name}</h1><button id="next" aria-label="Jour suivant" ${day >= t ? 'disabled' : ''}>›</button></div>`;
  }
  function bindNav() {
    $('#prev').onclick = () => { day = Calc.addDays(day, -1); render(false); };
    $('#next').onclick = () => { day = Calc.addDays(day, 1); render(false); };
  }
  /* Objectifs du jour : pas et sommeil se notent ici, calories et protéines viennent des repas. */
  const ST = { bad: 'À améliorer', ok: 'Bien', top: 'Très bien', wip: 'En cours' };
  const hours = v => { const h = Math.floor(v + 1e-9), m = Math.round((v - h) * 60); return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`; };
  const parseHours = s => { // 7,5 ou 7h30 ou 7 h 30
    const t = String(s).trim().toLowerCase().replace(/\s/g, ''), m = t.match(/^(\d{1,2})h(\d{1,2})?$/);
    return m ? +m[1] + (+(m[2] || 0)) / 60 : parse(t);
  };
  function goals(e, pl) {
    const isT = day === today();
    const row = (kind, label, goalTxt, valHtml, v, goal, to) => {
      const st = Calc.goalStatus(kind, v, goal, isT), pct = !Number.isFinite(v) ? 0 : kind === 'z' ? Math.min(100, v / 9 * 100) : Math.min(100, v / goal * 100);
      const tag = `${to ? 'button type="button" data-to="repas"' : 'div'} class="goal" data-st="${st || ''}"`;
      return `<${tag}><span class="gl"><b>${label}</b><small>${goalTxt}${st ? `<span class="tag">${ST[st]}</span>` : ''}</small></span>${valHtml}<span class="meter"><i style="width:${pct}%"></i></span></${to ? 'button' : 'div'}>`;
    };
    const input = (f, val, unit, mode) => `<span class="field"><input id="i-${f}" data-f="${f}" inputmode="${mode}" autocomplete="off" value="${val}" placeholder="–" aria-label="${f === 's' ? 'Pas' : 'Heures de sommeil'}"><span>${unit}</span></span>`;
    const shown = (v, unit) => `<span class="gv">${Number.isFinite(v) && v > 0 ? `<b>${nf(v)}</b> ${unit}` : '<span class="mut">–</span>'}<span class="go" aria-hidden="true">›</span></span>`;
    return row('s', 'Pas', `Objectif ${nf(pl.steps)}${localStorage.getItem(APAS) ? ' · auto' : ''}`, input('s', e.s ?? '', 'pas', 'numeric'), e.s, pl.steps)
      + row('z', 'Sommeil', 'Objectif 7 à 9 h', input('z', e.z === undefined ? '' : hours(e.z).replace(/ /g, ''), '', 'text'), e.z, 8)
      + row('k', 'Calories', `Objectif ${nf(pl.kcal)} kcal`, shown(e.k, 'kcal'), e.k, pl.kcal, true)
      + row('p', 'Protéines', `Objectif ${pl.p} g`, shown(e.p, 'g'), e.p, pl.p, true);
  }
  function bindGoals() {
    view.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { tab = 'repas'; food = null; render(); });
    view.querySelectorAll('[data-f]').forEach(i => {
      const f = i.dataset.f;
      i.onfocus = () => i.select();
      i.onchange = () => {
        const empty = !i.value.trim();
        const v = f === 'z' ? Math.round(parseHours(i.value) * 4) / 4 : Math.round(parse(i.value));
        const ok = f === 'z' ? v >= 0 && v <= 16 : v >= 0 && v <= 150000;
        if (!empty && !ok) { toast(f === 'z' ? 'Entre tes heures de sommeil, par exemple 7,5 ou 7h30.' : 'Entre un nombre de pas de 0 à 150 000.', 3500); return renderGoals(); }
        if (put(day, f, empty ? null : v)) { toast('Enregistré'); renderGoals(); }
      };
      i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); };
    });
  }
  function renderGoals() { const g = $('.goals'); if (!g) return; g.innerHTML = goals(state.entries[day] || {}, state.plan); bindGoals(); }
  function jour() {
    const e = state.entries[day] || {}, t = today(), pl = state.plan;
    let val = e.w ?? Calc.lastWeight(state.entries, day) ?? Calc.lastWeight(state.entries, t) ?? 75;
    view.innerHTML = `${dayNav()}
      <section class="weigh"><label for="w" class="mut" id="hint"></label><div class="big"><input id="w" inputmode="decimal" autocomplete="off" maxlength="5"><span>kg</span></div>
      <div class="ruler"><div class="track" tabindex="0" role="slider" aria-label="Régler le poids" aria-valuemin="35" aria-valuemax="300"><div class="ticks"></div></div></div>
      <button class="btn" id="ok"></button></section><p class="trend">${trendText(day)}</p>
      <h2>Objectifs du jour</h2><section class="card goals">${goals(e, pl)}</section>
      <p class="small mut legend" aria-hidden="true">${['bad', 'ok', 'top'].map(k => `<span data-st="${k}"><i></i>${ST[k]}</span>`).join('')}</p>`;
    if (pl.cv !== Calc.CALC_VERSION) updateCard();
    const inp = $('#w'), track = $('.track'), ticks = $('.ticks'), ok = $('#ok'), PX = 9;
    let base, valid = true;
    const label = () => {
      const saved = state.entries[day]?.w, same = saved !== undefined && valid && saved === val;
      ok.disabled = same || !valid; ok.textContent = same ? 'Poids enregistré' : saved !== undefined ? 'Modifier le poids' : 'Enregistrer le poids';
      $('#hint').textContent = !valid ? 'Entre un poids de 35 à 300 kg' : same ? 'Ton poids' : 'Glisse la règle ou tape ton poids';
      track.setAttribute('aria-valuenow', val); track.setAttribute('aria-valuetext', kg(val) + ' kg');
    };
    const build = () => { // règle de 10 kg de part et d'autre de la valeur
      base = Math.max(350, Math.round(val * 10) - 100); const end = Math.min(3000, base + 200), half = track.clientWidth / 2;
      let h = ''; for (let i = base; i <= end; i++) { const x = half + (i - base) * PX; h += `<i class="${i % 10 ? i % 5 ? '' : 'm' : 'k'}" style="left:${x}px"></i>${i % 10 ? '' : `<b style="left:${x}px">${i / 10}</b>`}`; }
      ticks.style.width = (end - base) * PX + half * 2 + 'px'; ticks.innerHTML = h; place();
    };
    const place = () => { track.scrollLeft = (Math.round(val * 10) - base) * PX; };
    const set = v => { val = Calc.r1(Math.min(300, Math.max(35, v))); valid = true; inp.value = kg(val); label(); };
    set(val); build();
    track.onscroll = () => { if (!track.isConnected || document.activeElement === inp) return; const v = (base + Math.round(track.scrollLeft / PX)) / 10; if (v !== val || !valid) set(v); };
    track.onkeydown = ev => { const d = { ArrowRight: .1, ArrowUp: .1, ArrowLeft: -.1, ArrowDown: -.1 }[ev.key]; if (d) { ev.preventDefault(); set(val + d); build(); } };
    track.onpointerdown = () => inp.blur();
    inp.onfocus = () => inp.select();
    inp.oninput = () => { const v = parse(inp.value); valid = v >= 35 && v <= 300; if (valid) val = Calc.r1(v); label(); };
    inp.onblur = () => { if (!inp.isConnected) return; if (valid) set(val); else set(state.entries[day]?.w ?? Calc.lastWeight(state.entries, today()) ?? 75); build(); };
    inp.onkeydown = ev => { if (ev.key === 'Enter' && valid) { inp.blur(); ok.click(); } };
    ok.onclick = () => { if (put(day, 'w', val)) { label(); $('.trend').innerHTML = trendText(day); toast('Poids enregistré'); } };
    bindGoals();
    bindNav();
  }

  /* ---------- Séances (onglet Mesures) ----------
     Une séance par jour : entries[d].x = exercices, entries[d].xt = type (Push, Jambes…).
     Ouvrir un type reprend les exercices de la dernière séance de ce type, avec ses séries « avant ». */
  const kgTxt = k => k ? `${num1(k)} kg` : 'PDC';
  const EXOS = ['Développé couché', 'Développé incliné haltères', 'Squat', 'Soulevé de terre', 'Soulevé de terre roumain', 'Développé militaire', 'Tractions', 'Rowing barre', 'Rowing haltère', 'Tirage vertical', 'Dips', 'Presse à cuisses', 'Fentes', 'Hip thrust', 'Leg curl', 'Leg extension', 'Curl biceps', 'Extension triceps poulie', 'Élévations latérales', 'Mollets debout', 'Pompes', 'Gainage'];
  const TYPES = ['Push', 'Pull', 'Jambes', 'Haut du corps', 'Bas du corps', 'Full body', 'Pecs-dos', 'Bras-épaules'];
  const sessions = () => Object.keys(state.entries).filter(d => state.entries[d].x?.length).sort().reverse();
  const typeOf = d => state.entries[d].xt || 'Séance';
  function seances() {
    if (gym) return gymView();
    const t = today(), L = sessions(), types = [...new Set(L.map(typeOf))];
    view.innerHTML = !L.length ? `<div class="empty">${rex('hi')}<h1>Note ta première séance</h1><p class="mut">Tes exercices, tes séries et tes charges. La prochaine fois, l’app te remontre ce que tu as fait pour que tu saches quoi battre.</p><button class="btn" id="gnew" style="margin-top:20px">Commencer une séance</button></div>`
      : `${state.entries[t]?.x ? `<button class="btn" id="gtoday">Reprendre la séance du jour</button>` : `<h2 style="margin-top:4px">Commencer une séance</h2><div class="chips">${types.map((x, i) => `<button data-ty="${i}">${esc(x)}</button>`).join('')}<button id="gnew">+ Nouveau type</button></div>`}
        <h2>Historique</h2><section class="card list">${L.slice(0, 60).map(d => { const x = state.entries[d].x; return `<button class="frow" data-d="${d}"><span>${esc(typeOf(d))}<small>${esc(x.map(o => o.n).join(', '))}</small></span><b>${d === t ? 'Aujourd’hui' : dt(d, { day: 'numeric', month: 'short' })}</b></button>`; }).join('')}</section>`;
    const open = (d, type) => { // d : séance existante à modifier ; sinon nouvelle séance aujourd'hui du type donné
      const base = d || (type ? L.find(x => typeOf(x) === type) : null), on = d || t;
      gym = { d: on, edit: !!d, t: type ?? (d ? state.entries[d].xt || '' : ''), ex: (base ? state.entries[base].x : []).map(o => {
        const old = d ? Calc.lastEx(state.entries, o.n, d)?.s || null : o.s;
        return { n: o.n, old, s: (d ? o.s : o.s).map(z => [...z]) }; }) };
      if (!gym.ex.length) gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] });
      render();
    };
    view.querySelectorAll('[data-ty]').forEach(b => b.onclick = () => open(null, types[b.dataset.ty]));
    view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => open(b.dataset.d));
    if ($('#gnew')) $('#gnew').onclick = () => open(null, null);
    if ($('#gtoday')) $('#gtoday').onclick = () => open(t);
  }
  function gymView() {
    const names = [...new Set([...sessions().flatMap(d => state.entries[d].x.map(o => o.n)), ...EXOS])];
    const val = v => Number.isFinite(v) ? String(v).replace('.', ',') : '';
    const better = (n, o) => !o || !Number.isFinite(n[0]) || !Number.isFinite(n[1]) ? '' : n[1] > o[1] || (n[1] === o[1] && n[0] > o[0]) ? 'up' : n[1] < o[1] || (n[1] === o[1] && n[0] < o[0]) ? 'down' : '';
    const exo = (o, j) => `<section class="card exo" data-j="${j}"><div class="row between"><div class="field exn"><input data-n="${j}" list="gnl" autocomplete="off" maxlength="60" placeholder="Nom de l’exercice" value="${esc(o.n)}" aria-label="Exercice ${j + 1}"></div><button type="button" class="del" data-dx="${j}" aria-label="Retirer cet exercice">×</button></div>
      <div class="set2 sh small mut" aria-hidden="true"><span></span><span>Avant</span><span>Rép.</span><span>Kg</span><span></span></div>
      ${o.s.map((z, i) => { const p = o.old?.[i], b = better(z, p); return `<div class="set2"><span class="mut">${i + 1}</span><span class="old">${p ? `${p[0]} × ${kgTxt(p[1])}` : '–'}</span><div class="field"><input data-r="${j}.${i}" inputmode="numeric" autocomplete="off" value="${val(z[0])}" placeholder="0" aria-label="Répétitions, série ${i + 1}${p ? `, avant ${p[0]}` : ''}"></div><div class="field"><input data-k="${j}.${i}" inputmode="decimal" autocomplete="off" value="${val(z[1])}" placeholder="0" aria-label="Kilos, série ${i + 1}${p ? `, avant ${p[1]}` : ''}"></div><span class="ar ${b}" aria-hidden="true">${b === 'up' ? '▲' : b === 'down' ? '▼' : ''}</span></div>`; }).join('')}
      <div class="row between"><button type="button" class="link small" data-as="${j}">+ Série</button>${o.s.length > 1 ? `<button type="button" class="link small mut" data-rs="${j}">Retirer la dernière</button>` : ''}</div></section>`;
    const isT = gym.d === today();
    view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">${isT ? 'Séance du jour' : `Séance du ${dt(gym.d)}`}</h1></div><form novalidate>
      <div class="q" style="margin-top:0"><label for="gt">Type de séance</label><div class="field"><input id="gt" list="gtl" autocomplete="off" maxlength="40" placeholder="Push, jambes, haut du corps…" value="${esc(gym.t)}"></div><datalist id="gtl">${[...new Set([...sessions().map(typeOf).filter(x => x !== 'Séance'), ...TYPES])].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
      <datalist id="gnl">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      <p class="small mut" style="margin:16px 0 8px">« Avant » : ta dernière fois sur cet exercice. ▲ tu fais mieux. 0 kg pour le poids du corps.</p>
      <div id="gex">${gym.ex.map(exo).join('')}</div>
      <button type="button" class="btn ghost" id="gadd">Ajouter un exercice</button>
      <p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">Enregistrer la séance</button>${gym.edit ? '<button type="button" class="btn link danger" id="gdel" style="background:none">Supprimer cette séance</button>' : ''}</div></form>`;
    const read = () => { gym.t = $('#gt').value; view.querySelectorAll('[data-n]').forEach(i => { gym.ex[i.dataset.n].n = i.value; });
      view.querySelectorAll('[data-r]').forEach(i => { const [j, k] = i.dataset.r.split('.'); gym.ex[j].s[k][0] = parse(i.value); });
      view.querySelectorAll('[data-k]').forEach(i => { const [j, k] = i.dataset.k.split('.'); gym.ex[j].s[k][1] = i.value.trim() ? parse(i.value) : NaN; }); };
    const redraw = (focus, fresh) => { if (!fresh) read(); const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
    view.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { read(); const o = gym.ex[b.dataset.as]; if (o.s.length >= 20) return toast('20 séries au maximum.'); o.s.push([...o.s.at(-1)]); redraw(`[data-r="${b.dataset.as}.${o.s.length - 1}"]`); });
    view.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { read(); gym.ex[b.dataset.rs].s.pop(); redraw(); });
    view.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { read(); gym.ex.splice(+b.dataset.dx, 1); if (!gym.ex.length) gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(); });
    $('#gadd').onclick = () => { read(); if (gym.ex.length >= 30) return toast('30 exercices au maximum.'); gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(`[data-n="${gym.ex.length - 1}"]`); };
    view.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { // exercice reconnu : on remet sa dernière fois
      read(); const o = gym.ex[i.dataset.n], L = Calc.lastEx(state.entries, o.n, gym.d);
      const known = names.find(x => Calc.norm(x) === Calc.norm(o.n.trim())); if (known) o.n = known;
      o.old = L?.s || null; if (L && o.s.every(z => !Number.isFinite(z[0]))) o.s = L.s.map(z => [...z]);
      redraw(null, true);
    });
    view.querySelectorAll('[data-r],[data-k]').forEach(i => { i.onfocus = () => i.select(); i.oninput = () => { // flèche en direct
      const [j, k] = (i.dataset.r || i.dataset.k).split('.'), o = gym.ex[j], row = i.closest('.set2'), n = [parse(row.querySelector('[data-r]').value), row.querySelector('[data-k]').value.trim() ? parse(row.querySelector('[data-k]').value) : NaN], b = better(n, o.old?.[k]);
      const a = row.querySelector('.ar'); a.className = `ar ${b}`; a.textContent = b === 'up' ? '▲' : b === 'down' ? '▼' : ''; }; });
    const back = () => { gym = null; render(); };
    $('#fb').onclick = back;
    const store = (x, xt) => { const d = gym.d, before = state.entries[d], e = { ...before }; delete e.x; delete e.xt; if (x.length) Object.assign(e, { x }, xt ? { xt } : {}); if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d]; if (save()) return true; if (before) state.entries[d] = before; else delete state.entries[d]; return false; };
    view.querySelector('form').onsubmit = ev => {
      ev.preventDefault(); read();
      const L = gym.ex.filter(o => o.n.trim() || o.s.some(z => Number.isFinite(z[0])));
      const noName = L.findIndex(o => !o.n.trim()), badEx = L.findIndex(o => o.s.some(([r, k]) => !(r >= 1 && r <= 100 && Number.isInteger(r)) || !(k >= 0 && k <= 500)));
      const err = !L.length ? ['[data-n="0"]', 'Ajoute au moins un exercice.'] : noName >= 0 ? [`[data-n="${gym.ex.indexOf(L[noName])}"]`, 'Donne un nom à chaque exercice.'] : badEx >= 0 ? [`[data-n="${gym.ex.indexOf(L[badEx])}"]`, `${L[badEx].n} : chaque série doit avoir de 1 à 100 répétitions et une charge de 0 à 500 kg.`] : null;
      if (err) { $('#xe').textContent = err[1]; return view.querySelector(err[0])?.focus(); }
      if (store(Calc.cleanEx(L.map(o => ({ n: o.n, s: o.s }))), gym.t.trim().replace(/\s+/g, ' ').slice(0, 40))) { toast('Séance enregistrée'); back(); }
    };
    if ($('#gdel')) $('#gdel').onclick = () => ask('Supprimer cette séance ?', 'Supprimer', () => { if (store([], '')) { toast('Séance supprimée'); back(); } });
  }

  /* ---------- Aliments ---------- */
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); // noms venus d'une base ouverte ou d'un fichier
  const STARTERS = ["Oeuf dur", "Poulet, filet sans peau grillé/poêlé", "Riz blanc, cuit, sans sel ajouté", "Pâtes sèches, standard, cuites, sans sel ajouté", "Flocons d'avoine", "Fromage blanc, nature, 0% MG", "Banane, chair sans peau, crue", "Thon, au naturel, appertisé, égoutté"];
  let index = null, offCtl = null, scanStop = null;
  const SLOTS = ['Petit-déj', 'Déjeuner', 'Dîner', 'Collations'], TO = ['au petit-déj', 'au déjeuner', 'au dîner', 'aux collations'];
  function repas() {
    if (food) return foodView();
    const pl = state.plan, all = Calc.dayFoods(state.entries[day]).map((it, i) => ({ it, i })), tot = Calc.foodTotal(all.map(x => x.it));
    const left = pl.kcal - tot.k, pLeft = pl.p - tot.p, prev = Calc.dayFoods(state.entries[Calc.addDays(day, -1)]);
    const bar = (v, g) => `<div class="meter"><i style="width:${Math.min(100, v / g * 100)}%"></i></div>`;
    const of = m => all.filter(x => x.it.m === m), rest = all.filter(x => x.it.m === undefined);
    const rows = L => L.map(x => foodRow(x.it, `data-i="${x.i}"`)).join(''), now = (h => h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2)(new Date().getHours()), favs = state.meals || [], favOf = m => favs.map((f, j) => ({ f, j })).filter(x => (x.f.m ?? now) === m).slice(0, 6);
    view.innerHTML = `${dayNav()}${sumCards(tot, pl)}`
      + `
      ${SLOTS.map((n, m) => { const L = of(m), y = prev.filter(x => x.m === m), k = Calc.foodTotal(L.map(x => x.it)).k;
        return `<section class="card slot" data-slot="${m}"><button class="shead" data-add="${m}" aria-label="Ajouter ${TO[m]}"><span><b>${n}</b>${L.length ? `<small>${nf(k)} kcal</small>` : ''}</span><i class="plus" aria-hidden="true">+</i></button>${rows(L)}${
          L.length ? `<button class="link small" data-keep="${m}">Enregistrer en favori</button>` : `${y.length ? `<button class="link small" data-yest="${m}">Comme la veille (${nf(Calc.foodTotal(y).k)} kcal)</button>` : ''}${favOf(m).length ? `<div class="chips favs">${favOf(m).map(({ f, j }) => `<button data-fav="${j}" data-fm="${m}" aria-label="Ajouter le favori ${esc(f.n)}"><span aria-hidden="true">★</span> ${esc(f.n)}</button>`).join('')}</div>` : ''}`}</section>`; }).join('')}
      ${rest.length ? `<section class="card slot"><div class="shead"><span><b>Autres</b></span></div>${rows(rest)}</section>` : ''}
      <button class="btn link" id="tot" style="background:none">Noter juste un total</button>`;
    $('#mswap').onclick = () => { try { localStorage.getItem(MACMODE) ? localStorage.removeItem(MACMODE) : localStorage.setItem(MACMODE, 'reste'); } catch { /* stockage plein */ } render(false); };
    bindNav();
    const open = f => { food = f; render(); }, list = all.map(x => x.it);
    view.querySelectorAll('[data-add]').forEach(b => b.onclick = () => open({ v: 'search', q: '', m: +b.dataset.add }));
    view.querySelectorAll('[data-i]').forEach(b => b.onclick = () => open({ v: 'item', it: { ...list[b.dataset.i] }, i: +b.dataset.i, m: list[b.dataset.i].m }));
    view.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { const f = favs[b.dataset.fav], m = +b.dataset.fm; if (putFoods(day, [...list, ...f.items.map(x => ({ ...x, m }))])) { toast(`${f.n} ajouté`); render(false); } });
    view.querySelectorAll('[data-keep]').forEach(b => b.onclick = () => open({ v: 'meal', m: +b.dataset.keep }));
    view.querySelectorAll('[data-yest]').forEach(b => b.onclick = () => { if (putFoods(day, [...list, ...prev.filter(x => x.m === +b.dataset.yest).map(x => ({ ...x }))])) { toast('Repas repris'); render(false); } });
    $('#tot').onclick = () => { const h = new Date().getHours(); open({ v: 'item', own: true, it: { n: 'Repas', g: null, k: NaN, p: NaN }, m: h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2 }); };
  }
  const qty = it => `${num1(it.g)} ${it.u || 'g'}`;
  /* Haut de Repas : carte Calories, puis carte Glucides / Lipides / Protéines.
     ⇄ alterne entre « mangé / objectif » et « reste à manger » (choix mémorisé). */
  const MACMODE = 'palier.macmode';
  function sumCards(tot, pl) {
    const rest = localStorage.getItem(MACMODE) === 'reste', left = pl.kcal - tot.k;
    const bar = (v, g) => `<div class="meter${v > g * 1.05 ? ' over' : ''}"><i style="width:${Math.min(100, v / g * 100)}%"></i></div>`;
    const col = ([l, v, g]) => { const d = g - v;
      return `<div><p class="lab">${l}</p><p class="val">${rest ? `<b>${nf(Math.abs(d))} g</b> <span>${d >= 0 ? 'restants' : 'en trop'}</span>` : `<b>${nf(v)} g</b> <span>/ ${nf(g)}</span>`}</p>${bar(v, g)}</div>`; };
    return `<section class="card sum"><p class="lab">Calories</p><div class="row between"><p class="val big2"><b>${nf(tot.k)} kcal</b> <span>/ ${nf(pl.kcal)}</span></p>
        <p class="val"><b>${nf(Math.abs(left))}</b> <span>${left >= 0 ? 'restantes' : 'en trop'}</span></p></div>${bar(tot.k, pl.kcal)}</section>
      <section class="card sum mac3"><button class="swap" id="mswap" aria-pressed="${rest}" aria-label="${rest ? 'Afficher ce que j’ai mangé' : 'Afficher ce qu’il me reste'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg></button>
        <div class="cols">${[['Glucides', tot.c, pl.c], ['Lipides', tot.f, pl.f], ['Protéines', tot.p, pl.p]].map(col).join('')}</div>
        ${tot.nc ? `<p class="small mut" style="margin-top:12px">${tot.nc} aliment${tot.nc > 1 ? 's' : ''} sans glucides ou lipides connus : touche-le${tot.nc > 1 ? 's' : ''} pour les ajouter.</p>` : ''}</section>`;
  }
  /* « P 20 g · G 30 g · L 5 g » : protéines, glucides, lipides (ceux qui sont connus). */
  const pgl = (t, fmt = nf) => [['P', t.p], ['G', t.c], ['L', t.f]].filter(([, v]) => v != null).map(([l, v]) => `${l} ${fmt(v)} g`).join(' · ');
  const foodRow = (it, attr) => { const t = Calc.itemTotal(it); return `<button class="frow" ${attr}><span>${esc(it.n)}<small>${it.g == null ? 'Total noté' : qty(it)} · ${pgl(t)}</small></span><b>${nf(t.k)} kcal</b></button>`; };
  const pickRow = (f, attr) => `<button class="frow" ${attr}><span>${esc(f.n)}<small>Pour 100 g : ${pgl(f, num1)}${f.doubt ? ', valeurs à vérifier' : ''}</small></span><b>${nf(f.k)} kcal</b></button>`;
  function putFoods(d, items) {
    const before = state.entries[d], e = { ...before };
    delete e.f; delete e.k; delete e.p;
    if (items.length) { const T = Calc.foodTotal(items); Object.assign(e, { f: items, k: T.k, p: T.p }); }
    if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
    if (save()) return true;
    if (before) state.entries[d] = before; else delete state.entries[d];
    return false;
  }
  function foodView() {
    const head = t => `<div class="row day" style="margin-bottom:16px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">${t}</h1></div>`;
    const m0 = food.m, withM = x => m0 === undefined ? x : { ...x, m: m0 };
    const leave = f => { offCtl?.abort(); scanStop?.(); food = f && { m: m0, ...f }; render(); if (!f) $(`[data-slot="${m0}"]`)?.scrollIntoView({ block: 'center' }); };
    const list = Calc.dayFoods(state.entries[day]);
    const pick = f => leave({ v: 'item', q: food.q, it: { n: f.n, g: f.g ?? (Calc.isDrink(f.n) ? 250 : 100), k: f.k, p: f.p, ...(f.c != null ? { c: f.c } : {}), ...(f.f != null ? { f: f.f } : {}), ...(f.u || (f.g == null && Calc.isDrink(f.n)) ? { u: 'ml' } : {}) }, doubt: f.doubt, serv: f.serv });
    ({ search: fSearch, item: fItem, meal: fMeal, show: fShow, scan: fScan })[food.v]();

    function fSearch() {
      const meals = state.meals || [], rec = state.recents || [];
      view.innerHTML = `${head(`Ajouter ${TO[m0] ?? ''}`)}<form novalidate role="search"><div class="q" style="margin:0"><div class="field"><input id="fq" type="search" enterkeyhint="search" autocomplete="off" aria-label="Nom de l’aliment" placeholder="Riz, poulet, skyr…" value="${esc(food.q)}"></div></div><button type="button" class="scanb" id="scan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>Scanner</button></form><div id="res"></div>`;
      const q = $('#fq'), res = $('#res');
      $('#fb').onclick = () => leave(null);
      $('#scan').onclick = () => leave({ v: 'scan', q: food.q });
      const draw = () => {
        food.q = q.value; const s = q.value.trim(); let h = '', hits = [], basics = [];
        index ||= Calc.foodIndex(CIQUAL);
        if (!s) {
          if (meals.length) h += `<h2>Mes favoris</h2><section class="card list">${meals.map((m, i) => { const t = Calc.foodTotal(m.items); return `<div class="mrow">${`<button class="frow" data-ml="${i}"><span>${esc(m.n)}<small>${pgl(t)}</small></span><b>${nf(t.k)} kcal</b></button>`}<button class="plus" data-ma="${i}" aria-label="Ajouter ${esc(m.n)}">+</button></div>`; }).join('')}</section>`;
          if (rec.length) h += `<h2>Récents</h2><section class="card list">${rec.slice(0, 15).map((f, i) => `<div class="mrow">${foodRow(f, `data-r="${i}"`)}<button class="plus" data-ra="${i}" aria-label="Ajouter ${esc(f.n)}, ${qty(f)}">+</button></div>`).join('')}</section>`;
          if (rec.length < 5) { basics = STARTERS.filter(n => !rec.some(r => r.n === n)).map(n => index.find(f => f.n === n)).filter(Boolean); h += `<h2>Courants</h2><section class="card list">${basics.map((f, i) => pickRow(f, `data-b="${i}"`)).join('')}</section>`; }
        } else {
          const mine = Calc.searchFoods(Calc.foodIndex(rec.map(f => [f.n, f.k, f.p]), []), s, 3).map(f => rec.find(r => r.n === f.n));
          hits = [...mine, ...Calc.searchFoods(index, s).filter(f => !mine.some(m => m.n === f.n))];
          if (hits.length) h += `<p class="mut small" style="margin:16px 0 8px">Choisis cru ou cuit, comme tu l’as pesé.</p><section class="card list">${hits.map((f, i) => pickRow(f, `data-h="${i}"`)).join('')}</section>`;
          h += `<div id="off"><button class="btn ghost" id="go" style="margin-top:16px">Chercher « ${esc(s.slice(0, 30))} » dans les marques</button></div>`;
        }
        h += '<button class="btn link" id="own" style="background:none">Créer un aliment</button>';
        if (s) h += '<p class="mut small" style="margin-top:8px">Aliments simples : table Ciqual de l’Anses. Marques : <a href="https://fr.openfoodfacts.org" target="_blank" rel="noopener" style="color:inherit">Open Food Facts</a>, remplie par des bénévoles. Seul le mot cherché est envoyé.</p>';
        res.innerHTML = h;
        res.querySelectorAll('[data-h]').forEach(b => b.onclick = () => pick(hits[b.dataset.h]));
        res.querySelectorAll('[data-b]').forEach(b => b.onclick = () => pick(basics[b.dataset.b]));
        res.querySelectorAll('[data-ra]').forEach(b => b.onclick = () => { const x = rec[b.dataset.ra]; if (putFoods(day, [...list, withM({ ...x })])) { toast('Ajouté'); leave(null); } });
        res.querySelectorAll('[data-r]').forEach(b => b.onclick = () => pick(rec[b.dataset.r]));
        res.querySelectorAll('[data-ml]').forEach(b => b.onclick = () => leave({ v: 'show', m: +b.dataset.ml }));
        res.querySelectorAll('[data-ma]').forEach(b => b.onclick = () => addMeal(meals[b.dataset.ma]));
        $('#own').onclick = () => leave({ v: 'item', q: food.q, own: true, it: { n: s, g: 100, k: NaN, p: NaN } });
        if ($('#go')) $('#go').onclick = () => brands(s, pick);
      };
      q.oninput = () => { offCtl?.abort(); draw(); };
      view.querySelector('form').onsubmit = e => { e.preventDefault(); q.blur(); if (q.value.trim()) $('#go')?.click(); };
      draw(); if (!food.q) q.focus();
    }
    async function brands(s, pick) {
      const box = $('#off'); box.innerHTML = '<p class="mut" style="padding:20px 0;text-align:center" role="status">Recherche en cours…</p>';
      offCtl?.abort(); const ctl = offCtl = new AbortController(), timer = setTimeout(() => ctl.abort('lent'), 12000);
      const fail = m => { box.innerHTML = `<p style="padding:20px 0 12px;text-align:center" role="status">${m}</p><button class="btn ghost" id="go">Réessayer</button>`; $('#go').onclick = () => brands(s, pick); };
      try {
        const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(s.replace(/[^\p{L}\p{N}%' -]/gu, ' '))}&langs=fr&page_size=24&fields=product_name,product_name_fr,brands,nutriments,serving_quantity`, { signal: ctl.signal });
        if (!r.ok) throw new Error(r.status);
        const seen = new Set(), L = ((await r.json()).hits || []).map(Calc.offItem).filter(f => f && !seen.has(f.n + f.k) && seen.add(f.n + f.k)).slice(0, 15);
        if (!box.isConnected) return;
        if (!L.length) return fail('Aucun produit avec des valeurs complètes. Essaie un autre nom, ou crée l’aliment avec son étiquette.');
        box.innerHTML = `<h2>Marques</h2><section class="card list">${L.map((f, i) => pickRow(f, `data-o="${i}"`)).join('')}</section>`;
        box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const f = L[b.dataset.o]; pick({ ...f, serv: f.g }); });
      } catch { if (box.isConnected && (!ctl.signal.aborted || ctl.signal.reason === 'lent')) fail(navigator.onLine ? 'La base des marques ne répond pas.' : 'Tu es hors connexion. Les aliments simples restent disponibles.'); }
      finally { clearTimeout(timer); }
    }
    function fScan() {
      view.innerHTML = `${head('Scanner un produit')}<div class="scan"><video id="sv" playsinline muted aria-label="Caméra"></video><i class="frame" aria-hidden="true"></i></div>
        <p class="small" id="ss" role="status" style="text-align:center;margin:12px 0 0;min-height:2.9em">Vise le code-barres du paquet.</p>
        <form novalidate id="sf"><div class="q" style="margin-top:8px"><label for="sc">Ou tape les chiffres sous le code-barres</label><div class="field"><input id="sc" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="3017620422003"></div></div><div id="sx"></div><button class="btn ghost" style="margin-top:12px">Chercher ce code</button></form>
        <p class="mut small" style="margin-top:16px">Produits : Open Food Facts, rempli par des bénévoles. Seul le code est envoyé, l’image de la caméra reste sur ton téléphone.</p>`;
      $('#fb').onclick = () => leave({ v: 'search', q: food.q || '' });
      const msg = t => { $('#ss').textContent = t; };
      let busy = false, stream = null, timer = null, alive = true;
      scanStop = () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); stream = null; scanStop = null; };
      async function lookup(code) {
        if (busy) return; busy = true; $('#sx').innerHTML = ''; msg(`Code ${code} : recherche du produit…`); navigator.vibrate?.(40);
        try {
          const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,product_name_fr,brands,nutriments,serving_quantity`);
          if (!alive) return;
          const j = r.status === 404 ? {} : r.ok ? await r.json() : Promise.reject(r.status), f = j.status === 1 ? Calc.offItem(j.product) : null;
          if (f) return pick({ ...f, serv: f.g });
          msg(j.status === 1 ? 'Ce produit est connu, mais ses valeurs sont incomplètes.' : `Le code ${code} n’est pas dans la base.`);
          $('#sx').innerHTML = '<button type="button" class="btn" id="own" style="margin-top:12px">Créer l’aliment avec son étiquette</button>';
          $('#own').onclick = () => leave({ v: 'item', q: food.q, own: true, it: { n: j.product?.product_name_fr || j.product?.product_name || '', g: 100, k: NaN, p: NaN } });
        } catch { if (alive) msg(navigator.onLine ? 'La base des produits ne répond pas. Réessaie.' : 'Il faut internet pour chercher un produit.'); }
        finally { busy = false; if (alive) setTimeout(() => { if (alive && !busy) loop(); }, 2500); }
      }
      $('#sf').onsubmit = e => { e.preventDefault(); const c = $('#sc').value.replace(/\D/g, ''); if (!/^\d{8,14}$/.test(c)) return msg('Un code-barres a de 8 à 14 chiffres.'); $('#sc').blur(); lookup(c); };
      let detect = null; const cv = document.createElement('canvas'), video = $('#sv');
      const loop = () => { if (!alive || busy) return; timer = setTimeout(async () => {
        try { const code = await detect(); if (code && alive) return lookup(code); } catch {}
        loop(); }, 200); };
      (async () => {
        if (!navigator.mediaDevices?.getUserMedia) return msg('Ton navigateur ne donne pas accès à la caméra. Tape les chiffres ci-dessous.');
        try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }); }
        catch (e) { return alive && msg(e?.name === 'NotAllowedError' ? 'Tu as refusé la caméra. Autorise-la dans les réglages du navigateur, ou tape les chiffres ci-dessous.' : 'Caméra indisponible. Tape les chiffres ci-dessous.'); }
        if (!alive) return stream.getTracks().forEach(t => t.stop());
        video.srcObject = stream; await video.play().catch(() => {});
        const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
        if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats().catch(() => [])).includes('ean_13')) {
          const bd = new BarcodeDetector({ formats: F }); detect = async () => (await bd.detect(video))[0]?.rawValue;
        } else {
          msg('Préparation du scanner…');
          if (!window.ZXing) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'zxing.min.js'; s.onload = ok; s.onerror = ko; document.head.append(s); }).catch(() => {});
          if (!alive) return;
          if (!window.ZXing) return msg('Le scanner n’a pas pu se charger. Tape les chiffres ci-dessous.');
          const Z = window.ZXing, hints = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]], [Z.DecodeHintType.TRY_HARDER, true]]), rd = new Z.MultiFormatReader(); rd.setHints(hints);
          detect = async () => { // bande centrale de l'image, là où est le cadre
            const w = video.videoWidth, h = video.videoHeight; if (!w) return null;
            const cw = Math.min(w, 960), ch = Math.round(cw * 0.45); cv.width = cw; cv.height = ch;
            const sw = w * 0.9, sh = sw * 0.45; cv.getContext('2d', { willReadFrequently: true }).drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cw, ch);
            try { return rd.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); } catch { return null; }
          };
        }
        msg('Vise le code-barres du paquet.'); loop();
      })();
    }
    function addMeal(m) {
      if (putFoods(day, [...list, ...m.items.map(x => withM({ ...x }))])) { toast(`${m.n} ajouté`); leave(null); }
    }
    function fItem() {
      const it = food.it, edit = food.i !== undefined, free = it.g == null, c = Calc.COMMON[it.n]; let slot = m0, unit = it.u || 'g';
      const chips = () => free ? [] : [...(c ? [c] : food.serv ? [['1 portion', food.serv]] : []), ...(unit === 'ml' ? [100, 250, 330, 500] : [50, 100, 150, 200]).map(g => [`${g} ${unit}`, g])];
      const chipHtml = () => chips().map(([l, g]) => `<button type="button" data-g="${g}">${l}${/^\d+ (g|ml)$/.test(l) ? '' : ` ≈ ${g} ${unit}`}</button>`).join('');
      const val = v => Number.isFinite(v) ? String(v).replace('.', ',') : '';
      view.innerHTML = `${head(food.own ? (free ? 'Noter un total' : 'Créer un aliment') : esc(it.n))}<form novalidate>
        ${food.own ? `<div class="q" style="margin-top:0"><label for="xn">Nom</label><div class="field"><input id="xn" autocomplete="off" maxlength="90" value="${esc(it.n)}"></div></div>` : ''}
        ${free ? '' : `<div class="q"><div class="row between" style="margin:0 0 8px"><label for="xg" style="margin:0">Quantité</label><div class="seg unit" role="group" aria-label="Unité">${['g', 'ml'].map(u => `<button type="button" data-u="${u}" aria-pressed="${unit === u}">${u === 'g' ? 'Grammes' : 'Millilitres'}</button>`).join('')}</div></div><div class="field"><input id="xg" inputmode="decimal" autocomplete="off" value="${val(it.g)}"><span id="xu">${unit}</span></div><div class="chips" id="xc">${chipHtml()}</div><p class="small mut" id="xml" ${unit === 'ml' ? '' : 'hidden'} style="margin-top:8px">1 ml est compté comme 1 g : c’est presque exact pour les boissons.</p></div>`}
        <div class="q"><p style="font-weight:600;margin-bottom:8px" id="x100">${free ? 'Total' : `Pour 100 ${unit}`}</p>${food.doubt ? '<p class="small" style="margin-bottom:8px">Ces valeurs ne sont pas cohérentes entre elles. Vérifie-les sur l’étiquette.</p>' : ''}
        <div class="pair"><div><label for="xk">Calories</label><div class="field"><input id="xk" inputmode="decimal" autocomplete="off" value="${val(it.k)}"><span>kcal</span></div></div><div><label for="xp">Protéines</label><div class="field"><input id="xp" inputmode="decimal" autocomplete="off" value="${val(it.p)}"><span>g</span></div></div></div>
        <div class="pair" style="margin-top:12px"><div><label for="xgl">Glucides</label><div class="field"><input id="xgl" inputmode="decimal" autocomplete="off" placeholder="–" value="${val(it.c)}"><span>g</span></div></div><div><label for="xli">Lipides</label><div class="field"><input id="xli" inputmode="decimal" autocomplete="off" placeholder="–" value="${val(it.f)}"><span>g</span></div></div></div>
        <p class="small mut" style="margin-top:8px">Glucides et lipides : facultatifs, sur l’étiquette.</p></div>
        ${edit || (free && food.own) ? `<fieldset><legend>Repas</legend><div class="chips" style="margin:0">${SLOTS.map((n, i) => `<button type="button" data-sl="${i}" aria-pressed="${slot === i}">${n}</button>`).join('')}</div></fieldset>` : ''}
        <p class="err" id="xe" role="alert"></p><div class="foot"><p id="xt" class="range" style="margin-bottom:12px" aria-live="polite"></p><button class="btn">${edit ? 'Enregistrer' : 'Ajouter'}</button>${edit ? '<button type="button" class="btn link danger" id="xd" style="background:none">Retirer cet aliment</button>' : ''}</div></form>`;
      const get = () => ({ n: food.own ? $('#xn').value.trim() : it.n, g: free ? null : parse($('#xg').value), k: parse($('#xk').value), p: parse($('#xp').value), ...opt('c', '#xgl'), ...opt('f', '#xli'), ...(!free && unit === 'ml' ? { u: 'ml' } : {}) });
      function opt(key, sel) { const v = $(sel).value.trim(); return v ? { [key]: parse(v) } : {}; }
      const live = () => { const x = Calc.cleanItem({ ...get(), n: 'x' }), t = x && Calc.itemTotal(x); $('#xt').innerHTML = t ? `${nf(t.k)} kcal <span class="mut" style="font-size:1rem;font-weight:400">· ${pgl(t)}</span>` : '–'; $('#xe').textContent = ''; };
      live();
      const f = view.querySelector('form'); f.oninput = live;
      if (!free) $('#xg').onfocus = () => $('#xg').select();
      const bindChips = () => view.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { $('#xg').value = b.dataset.g; live(); });
      bindChips();
      view.querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
        unit = b.dataset.u; view.querySelectorAll('[data-u]').forEach(x => x.setAttribute('aria-pressed', x === b));
        $('#xu').textContent = unit; $('#x100').textContent = `Pour 100 ${unit}`; $('#xml').hidden = unit !== 'ml'; $('#xc').innerHTML = chipHtml(); bindChips(); live();
      });
      view.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { slot = +b.dataset.sl; view.querySelectorAll('[data-sl]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
      $('#fb').onclick = () => leave(edit || free ? null : { v: 'search', q: food.q || '' });
      f.onsubmit = e => {
        e.preventDefault(); const g = get(), x = Calc.cleanItem(g);
        const bad = !g.n ? ['#xn', 'Donne un nom à cet aliment.'] : !free && !(g.g > 0 && g.g <= 5000) ? ['#xg', `Entre une quantité de 1 à 5 000 ${unit}.`] : !x && !(g.k >= 0 && g.k <= (free ? 15000 : 905)) ? ['#xk', free ? 'Entre un total de calories valide.' : `Entre de 0 à 900 kcal pour 100 ${unit}.`] : !(g.p >= 0 && g.p <= (free ? 1000 : 100)) ? ['#xp', 'Entre un nombre de protéines valide.']
          : g.c !== undefined && !(g.c >= 0 && g.c <= (free ? 2000 : 100)) ? ['#xgl', free ? 'Entre un total de glucides valide.' : `Entre de 0 à 100 g de glucides pour 100 ${unit}.`]
          : g.f !== undefined && !(g.f >= 0 && g.f <= (free ? 2000 : 100)) ? ['#xli', free ? 'Entre un total de lipides valide.' : `Entre de 0 à 100 g de lipides pour 100 ${unit}.`]
          : !free && g.p + (g.c || 0) + (g.f || 0) > 105 ? ['#xp', `Protéines, glucides et lipides dépassent 100 g pour 100 ${unit}.`]
          : !x ? ['#xp', 'Entre un nombre de protéines valide.'] : !free && g.p * 4 > g.k * 1.25 + 12 ? ['#xp', 'Trop de protéines pour ces calories : 1 g de protéines apporte 4 kcal.'] : null;
        if (bad) { $('#xe').textContent = bad[1]; return $(bad[0]).focus(); }
        if (slot !== undefined) x.m = slot;
        const next = edit ? list.map((y, i) => i === food.i ? x : y) : [...list, x], old = state.recents;
        if (!free) state.recents = [{ n: x.n, g: x.g, k: x.k, p: x.p, ...(x.c != null ? { c: x.c } : {}), ...(x.f != null ? { f: x.f } : {}), ...(x.u ? { u: x.u } : {}) }, ...(old || []).filter(r => r.n !== x.n)].slice(0, 40);
        if (putFoods(day, next)) { toast(edit ? 'Modifié' : 'Ajouté'); leave(null); } else state.recents = old;
      };
      if ($('#xd')) $('#xd').onclick = () => { if (putFoods(day, list.filter((_, i) => i !== food.i))) { toast('Retiré'); leave(null); } };
    }
    function fMeal() {
      view.innerHTML = `${head('Nouveau favori')}<form novalidate><div class="q" style="margin-top:0"><label for="mn">Nom du favori</label><div class="field"><input id="mn" autocomplete="off" maxlength="60" placeholder="Petit-déj"></div></div>
        <fieldset><legend>Aliments à garder</legend><section class="card list">${list.map((x, i) => x.m !== m0 ? '' : `<label class="check"><input type="checkbox" value="${i}" checked><span>${esc(x.n)}${x.g == null ? '' : `, ${qty(x)}`}</span></label>`).join('')}</section></fieldset><p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">Enregistrer en favori</button></div></form>`;
      $('#fb').onclick = () => leave(null);
      view.querySelector('form').onsubmit = e => {
        e.preventDefault(); const n = $('#mn').value.trim(), items = [...view.querySelectorAll(':checked')].map(c => { const { m, ...x } = list[c.value]; return x; }), old = state.meals || [];
        const err = !n ? 'Donne un nom à ce favori.' : !items.length ? 'Choisis au moins un aliment.' : old.some(m => m.n.toLowerCase() === n.toLowerCase()) ? 'Tu as déjà un favori avec ce nom.' : old.length >= 50 ? 'Tu as atteint 50 favoris. Supprimes-en un d’abord.' : '';
        if (err) { $('#xe').textContent = err; return; }
        state.meals = [...old, { n, ...(m0 === undefined ? {} : { m: m0 }), items: items.slice(0, 30) }]; if (save()) { toast('Favori enregistré'); leave(null); } else state.meals = old;
      };
    }
    function fShow() {
      const m = state.meals[food.m], t = Calc.foodTotal(m.items);
      view.innerHTML = `${head(esc(m.n))}<p class="range">${nf(t.k)} kcal</p><p class="mut small">${pgl(t)}</p><section class="card list" style="margin:16px 0 24px">${m.items.map(x => `<div class="frow"><span>${esc(x.n)}<small>${x.g == null ? 'Total noté' : qty(x)} · ${pgl(Calc.itemTotal(x))}</small></span><b>${nf(Calc.itemTotal(x).k)} kcal</b></div>`).join('')}</section><button class="btn" id="ma">Ajouter à ma journée</button><button class="btn link danger" id="md" style="background:none">Supprimer ce favori</button>`;
      $('#fb').onclick = () => leave({ v: 'search', q: '' });
      $('#ma').onclick = () => addMeal(m);
      $('#md').onclick = () => ask(`Supprimer le favori « ${m.n} » ? Tes journées déjà notées ne changent pas.`, 'Supprimer', () => { const old = state.meals; state.meals = old.filter(x => x !== m); if (save()) leave({ v: 'search', q: '' }); else state.meals = old; });
    }
  }

  /* ---------- Courbe ---------- */
  function mesures() {
    if (mview === 'seance' && gym) return gymView();
    ({ poids: courbe, taille, seance: seances })[mview]();
    view.insertAdjacentHTML('afterbegin', `<div class="seg" style="margin-top:0" role="group" aria-label="Mesure">${[['poids', 'Poids'], ['taille', 'Mensurations'], ['seance', 'Séances']].map(([v, l]) => `<button data-m="${v}" aria-pressed="${mview === v}">${l}</button>`).join('')}</div>`);
    view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mview = b.dataset.m; gym = null; render(); });
  }
  const WAIST = {
    bas: 'Sous 0,4 : c’est bas. Si tu es fatigué ou que tu perds du poids sans le vouloir, parles-en à un médecin.',
    ok: 'Ton tour de taille fait moins de la moitié de ta taille : pas de risque accru pour la santé.',
    plus: 'Ton tour de taille dépasse la moitié de ta taille : le risque pour la santé augmente. Le faire baisser est un bon objectif.',
    haut: 'Le risque pour la santé est nettement plus élevé. Un avis médical est utile, en plus de ton suivi ici.',
    imc: 'À ton poids actuel, ce repère est peu fiable. Suis plutôt l’évolution, et fais le point avec un médecin.'
  };
  const HOW = {
    h: [['c', 'Tour de cou', 'Juste sous la pomme d’Adam, épaules relâchées.'], ['t', 'Tour de taille', 'À hauteur du nombril, ventre relâché, après avoir soufflé normalement.']],
    f: [['c', 'Tour de cou', 'Juste sous le larynx, épaules relâchées.'], ['t', 'Tour de taille', 'À l’endroit le plus fin, entre les côtes et le nombril, après avoir soufflé normalement.'], ['h', 'Tour de hanches', 'À l’endroit le plus large des fesses, pieds joints.']]
  };
  const LIM = { c: [20, 70, 'cou'], t: [40, 200, 'taille'], h: [50, 200, 'hanches'] };
  const tourField = (f, label, how, v, hint) => `<div class="tour"><label for="m-${f}">${label}<small>${how}</small></label><div class="field"><input id="m-${f}" data-t="${f}" inputmode="decimal" autocomplete="off" value="${v ?? ''}" placeholder="${hint ?? '–'}"><span>cm</span></div></div>`;
  const BFNOTE = 'Méthode US Navy : compte environ 3 à 4 points d’erreur, parfois plus. Suis surtout la tendance.';
  function taille() {
    const t = today(), W = Calc.waist(state, t), en = state.entries, p = state.profile, half = p.height / 2, fs = HOW[p.sex];
    const days = Object.keys(en).filter(d => d <= t && ['t', 'c', 'h'].some(f => en[d][f] !== undefined)).sort(), wd = days.filter(d => en[d].t !== undefined);
    const bfs = wd.map(d => ({ d, v: Calc.navy(state, d) })).filter(x => x.v !== null), bf = bfs.at(-1), shown = bf && W && bf.d === W.last;
    const lastOf = f => { const d = days.filter(x => x < t && en[x][f] !== undefined).at(-1); return d ? num1(en[d][f]) : null; };
    const series = { bf: bfs.length > 1, t: wd.length > 1 }, cur = series[tview] ? tview : series.bf ? 'bf' : 't';
    view.innerHTML = `${shown ? `<p class="mut">Masse grasse estimée, ${dt(bf.d)}</p><div class="hero">${nf(bf.v)} <small>%</small></div><p class="small mut">${BFNOTE}</p>${p.bf === Math.round(bf.v) ? '' : `<button class="btn ghost" id="usebf" style="margin-top:12px">Utiliser ${nf(bf.v)} % dans mon profil</button>`}`
      : `<div class="empty">${rex('', true)}<h1>Estime ta masse grasse</h1><p class="mut">Il te faut un mètre de couture et deux minutes.</p></div>`}
      <form novalidate class="card" style="margin-top:20px"><b>Mesures d’aujourd’hui</b>${fs.map(([f, l, h]) => tourField(f, l, h, en[t]?.[f] !== undefined ? num1(en[t][f]) : null, lastOf(f))).join('')}<p class="err" id="te" role="alert"></p><button class="btn" style="margin-top:12px">Enregistrer</button><p class="mut small" style="margin-top:12px">Une fois par semaine suffit, le matin à jeun. Le mètre touche la peau sans serrer.</p></form>
      ${W ? `<section class="card" style="margin-top:12px"><dl><dt>Tour de taille</dt><dd>${kg(W.cm)} cm${W.change === null ? '' : `<small>${signed(W.change)} cm depuis le ${dt(W.from)}</small>`}</dd><dt>Tour de taille ÷ taille</dt><dd>${nf(W.ratio, 2)}</dd></dl><p class="small">${W.recomp ? 'Ton poids bouge peu et ton tour de taille baisse : bon signe, tu perds sûrement du gras. ' : ''}${WAIST[W.level]}</p></section>` : ''}
      ${series.bf || series.t ? `${series.bf && series.t ? `<div class="seg" role="group" aria-label="Courbe affichée">${[['bf', 'Masse grasse'], ['t', 'Tour de taille']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>` : ''}<div class="card plot" style="margin-top:12px"><div class="read" aria-live="polite"></div><div id="svg"></div></div>` : ''}
      ${days.length ? `<details><summary>Voir les mesures</summary><table><thead><tr><th>Date</th>${fs.map(x => `<th>${x[1].replace('Tour de ', '')}</th>`).join('')}<th>Gras</th></tr></thead><tbody>${days.slice().reverse().map(d => { const b = Calc.navy(state, d); return `<tr><td>${dt(d, { day: 'numeric', month: 'short' })}</td>${fs.map(([f]) => `<td>${en[d][f] === undefined ? '–' : num1(en[d][f])}</td>`).join('')}<td>${b === null ? '–' : nf(b) + ' %'}</td></tr>`; }).join('')}</tbody></table></details>` : ''}`;
    view.querySelector('form').onsubmit = e => {
      e.preventDefault(); const vals = {};
      for (const [f] of fs) {
        const raw = $(`#m-${f}`).value.trim(), v = parse(raw), [a, b, n] = LIM[f];
        if (raw && !(v >= a && v <= b)) { $('#te').textContent = `Tour de ${n} : entre de ${a} à ${b} cm.`; return $(`#m-${f}`).focus(); }
        vals[f] = raw ? Calc.r1(v) : null;
      }
      if (!Object.values(vals).some(v => v !== null) && !fs.some(([f]) => en[t]?.[f] !== undefined)) { $('#te').textContent = 'Entre au moins une mesure.'; return; }
      if (vals.t && vals.c && vals.t <= vals.c) { $('#te').textContent = 'Le tour de taille doit être plus grand que le cou. Vérifie tes mesures.'; return; }
      const old = state.entries[t], ne = { ...old };
      for (const f in vals) if (vals[f] === null) delete ne[f]; else ne[f] = vals[f];
      if (Object.keys(ne).length) state.entries[t] = ne; else delete state.entries[t];
      if (save()) { toast('Mesures enregistrées'); render(); } else if (old) state.entries[t] = old; else delete state.entries[t];
    };
    if ($('#usebf')) $('#usebf').onclick = () => { const old = state; state = { ...state, profile: { ...p, bf: Math.round(bf.v) } }; if (save()) { toast('Profil mis à jour. Ton poids conseillé en tiendra compte.', 3500); render(false); } else state = old; };
    view.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { tview = b.dataset.v; render(false); });
    if (series.bf || series.t) {
      const n = Math.max(30, Calc.diffDays(wd[0], t) + 1), by = new Map(bfs.map(x => [x.d, x.v]));
      const pts = Array.from({ length: n }, (_, i) => { const d = Calc.addDays(t, i - n + 1), v = cur === 'bf' ? by.get(d) : en[d]?.t; return { d, w: v, a: v ?? null }; });
      plot(pts, { ref: cur === 't' ? half : null, refText: `Moitié de ta taille ${num1(half)} cm`, join: true, text: q => q.w === undefined ? 'Pas de mesure' : cur === 'bf' ? `Environ ${nf(q.w)} %` : `${kg(q.w)} cm` });
    }
  }
  function courbe() {
    const t = today(), en = state.entries, p = state.profile, a = Calc.avg7(en, t), pr = Calc.projection(state, t);
    const days = Object.keys(en).filter(d => d <= t && en[d].w !== undefined).sort();
    const say = p.goal === 'recomp' ? 'Objectif : un poids stable.' : !pr ? `Objectif : ${kg(p.target)} kg. La date estimée arrive après trois semaines de pesées.` : pr.done ? `Objectif de ${kg(p.target)} kg atteint.` : pr.away ? `Sur deux semaines, ta tendance ne va pas vers ${kg(p.target)} kg.` : `À ce rythme, ${kg(p.target)} kg vers le ${dLong(pr.date)}.`;
    const n = range || Math.max(30, days.length ? Calc.diffDays(days[0], t) + 1 : 30);
    const pts = Array.from({ length: n }, (_, i) => { const d = Calc.addDays(t, i - n + 1); return { d, w: en[d]?.w, a: Calc.avg7(en, d) }; });
    const ys = pts.flatMap(q => [q.w, q.a]).filter(Number.isFinite);
    view.innerHTML = `<p class="mut">Moyenne sur 7 jours</p><div class="hero">${a === null ? '–' : kg(a)} <small>kg</small></div><p>${a === null ? trendText(t) + '.' : say}</p>
      <div class="seg" role="group" aria-label="Période">${[[30, '30 jours'], [90, '90 jours'], [0, 'Tout']].map(([v, l]) => `<button data-r="${v}" aria-pressed="${range === v}">${l}</button>`).join('')}</div>
      <div class="card plot">${ys.length ? '<div class="read" aria-live="polite"></div><div id="svg"></div><div class="keys"><span><i></i>Moyenne sur 7 jours</span><span><i class="d"></i>Pesée du jour</span></div>' : `<div class="empty">${rex('', true)}</div><p style="padding:0 12px 20px;text-align:center">Aucune pesée sur cette période. Ajoute ton poids dans l’onglet Jour.</p>`}</div>
      ${ys.length ? `<details><summary>Voir les chiffres</summary><table><thead><tr><th>Date</th><th>Pesée</th><th>Moyenne</th></tr></thead><tbody>${pts.filter(q => q.w !== undefined).reverse().map(q => `<tr><td>${dt(q.d, { day: 'numeric', month: 'short' })}</td><td>${kg(q.w)}</td><td>${q.a === null ? '–' : kg(q.a)}</td></tr>`).join('')}</tbody></table></details>` : ''}`;
    view.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { range = +b.dataset.r; render(false); });
    if (ys.length) plot(pts, { ref: p.goal === 'recomp' ? null : p.target, refText: p.goal === 'recomp' ? '' : `Objectif ${kg(p.target)} kg`, text: q => `${q.w === undefined ? 'Pas de pesée' : `Pesée ${kg(q.w)} kg`}${q.a === null ? '' : `, moyenne ${kg(q.a)} kg`}` });
  }
  /* Courbe commune. join : relie les points même s'il manque des jours entre eux. */
  function plot(pts, { ref: target, refText, join, text }) {
    const n = pts.length, ys = pts.flatMap(q => [q.w, q.a]).filter(Number.isFinite);
    let lo = Math.min(...ys), hi = Math.max(...ys);
    const showT = target && target > lo - 3 && target < hi + 3;
    if (showT) { lo = Math.min(lo, target); hi = Math.max(hi, target); }
    const st = [1, 2, 5, 10, 20, 50].find(s => Math.ceil((hi + .2) / s) - Math.floor((lo - .2) / s) <= 5) || 100;
    lo = Math.floor((lo - .2) / st) * st; hi = Math.ceil((hi + .2) / st) * st;
    const W = $('#svg').clientWidth, H = 230, L = 36, R = 12, T = 10, B = 26;
    const x = i => L + i / (n - 1) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
    let g = ''; for (let v = lo; v <= hi; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    [0, (n - 1) >> 1, n - 1].forEach((i, k) => { g += `<text x="${x(i)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][k]}">${dt(pts[i].d, { day: 'numeric', month: 'short' })}</text>`; });
    let path = '', pen = false; pts.forEach((q, i) => { if (q.a === null) { if (!join) pen = false; return; } path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.a).toFixed(1)}`; pen = true; });
    const dots = pts.map((q, i) => q.w === undefined ? '' : `<circle cx="${x(i)}" cy="${y(q.w)}" r="${join ? 4 : n > 60 ? 2 : 3}" fill="var(${join ? '--acc' : '--dot'})"/>`).join('');
    const ref = showT ? `<line x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 4}" y="${y(target) - 6}" style="paint-order:stroke;stroke:var(--card);stroke-width:4px">${refText}</text>` : '';
    $('#svg').innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Évolution dans le temps">${g}${dots}${ref}<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><g id="cur"></g></svg>`;
    const show = i => {
      const q = pts[i]; $('.read').innerHTML = `<b>${dt(q.d, { weekday: 'long', day: 'numeric', month: 'long' })}</b><br>${text(q)}`;
      $('#cur').innerHTML = `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="var(--mut)"/>${q.a === null ? '' : `<circle cx="${x(i)}" cy="${y(q.a)}" r="5" fill="var(--acc)" stroke="var(--card)" stroke-width="2"/>`}`;
    };
    const svg = $('#svg svg'), move = ev => { const r = svg.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left - L) / (W - L - R) * (n - 1))))); };
    svg.onpointerdown = move; svg.onpointermove = move;
    show(pts.findLastIndex(q => q.w !== undefined));
  }

  /* ---------- Bilan ---------- */
  function semaine() {
    ({ semaine: bilan, trophees, conseils })[bview]();
    view.insertAdjacentHTML('afterbegin', `<div class="seg" style="margin-top:0" role="group" aria-label="Affichage">${[['semaine', 'Ma semaine'], ['trophees', 'Trophées'], ['conseils', 'Conseils']].map(([v, l]) => `<button data-bv="${v}" aria-pressed="${bview === v}">${l}</button>`).join('')}</div>`);
    view.querySelectorAll('[data-bv]').forEach(b => b.onclick = () => { bview = b.dataset.bv; render(); });
  }
  const big = n => nf(n >= 10000 ? Math.round(n / 1000) : n) + (n >= 10000 ? ' k' : '');
  function trophees() {
    const L = Calc.badges(state, today()), n = L.filter(b => b.ok).length;
    view.innerHTML = `<p class="mut">Tes badges</p><div class="hero">${n} <small>sur ${L.length}</small></div><p class="mut small" style="margin-top:4px">Touche un badge pour savoir comment le gagner.</p>
      <section class="badges">${L.map((b, i) => `<button class="badge${b.ok ? ' ok' : ''}" data-b="${i}" aria-label="${esc(b.name)}, ${b.ok ? 'débloqué' : `${b.n} sur ${b.of}`}"><span class="medal" aria-hidden="true">${b.icon}</span><b>${b.name}</b>${b.ok ? '<small>Débloqué</small>' : `<small>${big(b.n)} / ${big(b.of)}</small><i class="bar"><i style="width:${b.n / b.of * 100}%"></i></i>`}</button>`).join('')}</section>`;
    view.querySelectorAll('[data-b]').forEach(x => x.onclick = () => { const b = L[x.dataset.b]; toast(`${b.icon} ${b.how}`, 3500); });
  }
  function bilan() {
    const t = today(), b = Calc.weekly(state, t), p = state.plan, pt = state.profile;
    const V = {
      pesees: ['Pas encore assez de pesées', `${b.nW} sur les 7 derniers jours, il en faut au moins 4. Pèse-toi le matin à jeun.`],
      precedente: ['Première semaine en cours', 'Il faut deux semaines de pesées pour comparer. Continue comme ça.'],
      recent: ['On laisse le plan agir', `Ton plan est récent. Un ajustement sera possible à partir du ${dt(Calc.addDays(state.planDate, 14))}.`],
      calories: ['Il manque des calories notées', `${b.nK} jour${b.nK > 1 ? 's' : ''} sur 7. Avec au moins 5 jours, je peux dire si le plan est bon.`],
      ecart: ['Le plan n’a pas encore été suivi', 'Ta moyenne de calories s’écarte de plus de 10 % de l’objectif. Vise d’abord la régularité avant de changer les chiffres.'],
      ok: ['Tu es dans le rythme', 'On ne change rien cette semaine.'],
      plancher: ['Tu es au minimum de calories', 'Je ne descends pas plus bas. Marche davantage ou choisis un rythme plus doux dans le profil.'],
      ajuster: [b.delta > 0 ? 'On remonte un peu les calories' : 'On baisse un peu les calories', `Ton poids évolue de ${signed(b.change ?? 0, 2)} kg par semaine, pour ${signed(p.rate, 2)} prévu${p.rate ? 's' : ''}.`]
    }[b.reason || b.status];
    const day7 = (n, txt) => `${n ? txt : '–'}<small>${n} jour${n > 1 ? 's' : ''} noté${n > 1 ? 's' : ''} sur 7</small>`;
    view.innerHTML = `<p class="mut">Du ${dt(b.from)} au ${dt(b.end)}</p><section class="verdict">${rex('side', b.status === 'attente')}<h1>${V[0]}</h1><p>${V[1]}</p>${b.status === 'ajuster' ? `<button class="btn" id="adj">Passer à ${nf(b.newKcal)} kcal (${signed(b.delta, 0)})</button>` : ''}</section>
      <section class="card"><dl><dt>Poids moyen</dt><dd>${day7(b.nW, kg(b.avg ?? 0) + ' kg')}</dd>
      <dt>Évolution</dt><dd>${b.change === null ? '–' : signed(b.change, 2) + ' kg'}<small>${p.rate ? signed(p.rate, 2) + ' kg prévus' : 'stable prévu'}</small></dd>
      <dt>Calories</dt><dd>${day7(b.nK, nf(b.kcal ?? 0) + ' kcal')}</dd>
      <dt>Protéines atteintes</dt><dd>${day7(b.nP, b.pHit + ' j')}</dd><dt>Pas par jour</dt><dd>${day7(b.nS, nf(b.steps ?? 0))}</dd></dl></section>`;
    if ($('#adj')) $('#adj').onclick = () => {
      const old = state, w = b.avg;
      state = { ...state, planDate: t, plan: { ...p, kcal: b.newKcal, ...Calc.macros(b.newKcal, pt, w) } };
      if (save()) { toast('Nouvel objectif enregistré'); render(); } else state = old;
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
    const card = (title, big, text, ...src) => `<section class="card tipc"><h2>${title}</h2>${big ? `<p class="range">${big}</p>` : ''}<p>${text}</p>${src.length ? `<p class="src">Source : ${src.map(k => `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${SRC[k][0]}</a>`).join(', ')}</p>` : ''}</section>`;
    const kcal = { prise: 'Vise un surplus modéré, de 10 à 20 % au-dessus de ta dépense. Manger beaucoup plus ajoute surtout du gras.', perte: 'Au-delà de 500 kcal de déficit par jour, la force tient, mais prendre du muscle devient difficile.', recomp: 'Reste proche de ta dépense. C’est plus lent, et ça marche surtout si tu débutes, si tu reprends ou si tu as du gras à perdre.' }[g];
    const prot = { prise: 'Le gain de muscle plafonne en moyenne vers 1,6 g par kilo. Aller jusqu’à 2,2 g laisse une marge, plus n’apporte rien de clair.', perte: 'En déficit, vise le haut de la fourchette, surtout si tu es déjà sec : ça aide à garder ton muscle.', recomp: 'Vise le milieu ou le haut de la fourchette : tu construis du muscle sans surplus de calories.' }[g];
    view.innerHTML = `<div class="row between"><h1>Conseils pour toi</h1>${rex('mini')}</div>
      <div class="seg" style="margin-top:12px" role="group" aria-label="Objectif">${[['perte', 'Perte'], ['prise', 'Prise'], ['recomp', 'Recompo']].map(([v, l]) => `<button data-g="${v}" aria-pressed="${g === v}">${l}</button>`).join('')}</div>
      ${g === me.goal ? '' : '<p class="mut small" style="margin:0 4px 12px">Chiffres calculés pour toi, à titre d’exemple. Ton plan ne change pas.</p>'}
      ${noel ? card('Repas de fêtes', '', 'Un gros repas ne fait pas grossir en une soirée. Le poids qui monte le lendemain, c’est surtout de l’eau et du sel : il redescend en quelques jours. Profite, puis reprends ton plan normal dès le repas suivant, sans sauter de repas pour compenser.') : ''}
      ${card('Protéines par jour', `${lo} à ${hi} g`, `${prot} Ton objectif : ${pl.p} g.`, ...(g === 'perte' ? ['morton', 'helms'] : ['morton', 'iraki']))}
      ${card('Protéines par repas', `${Math.round(ref * .4 / 5) * 5} à ${Math.round(ref * .55 / 5) * 5} g`, 'Sur 3 à 6 repas. Le total de la journée compte plus que l’heure exacte.', 'iraki')}
      ${card('Où les trouver', '', `Protéines pour 100 g, en valeurs arrondies :<table><tbody>${[['Blanc de poulet cuit', 31], ['Thon en boîte, égoutté', 25], ['Œufs entiers (2 environ)', 12], ['Yaourt grec', 10], ['Lentilles cuites', 9]].map(([a, b]) => `<tr><td>${a}</td><td>${b} g</td></tr>`).join('')}</tbody></table>`.replace('arrondies :<', 'arrondies. L’étiquette fait foi.<'), 'usda')}
      ${card('Calories par jour', `${nf(pl.kcal)} kcal`, `${gap ? `Soit ${signed(gap, 0)} kcal par rapport à ta dépense estimée. ` : ''}${kcal}`, g === 'prise' ? 'iraki' : 'murphy')}
      ${z ? card('Rythme par semaine', `${nf(z.lo, 2)} à ${nf(z.hi, 2)} kg`, g === 'prise' ? (me.level === 'avance' ? 'À ton niveau, le muscle vient lentement : reste à 0,25 % de ton poids ou moins.' : 'Soit 0,25 à 0,5 % de ton poids. Si ton tour de taille grimpe vite, ralentis.') : 'La recherche conseille 0,5 à 1 % du poids. Chez des athlètes, 0,7 % a mieux préservé le muscle que 1,4 %. L’app te garde du côté prudent.', ...(g === 'prise' ? ['iraki'] : ['helms', 'garthe'])) : ''}
      ${card('Musculation', '12 à 20 séries', 'Par muscle et par semaine si tu es entraîné, en passant chaque muscle au moins deux fois. Si tu débutes, moins suffit. Ajoute des charges ou des répétitions petit à petit, et n’insiste pas sur une articulation douloureuse.', 'volume', 'freq')}
      ${card('Lipides par jour', `${pl.f} g`, 'La fourchette conseillée va de 0,5 à 1,5 g par kilo. Le reste des calories vient des glucides, utiles pour t’entraîner fort.', 'iraki')}
      ${card('Créatine', '3 à 5 g par jour', 'Facultative. C’est l’un des compléments les mieux étudiés pour la force et le muscle. Elle peut faire monter la balance à cause de l’eau. Problème de reins ou traitement : demande à ton médecin.', 'crea')}
      ${card('Marche', `${nf(pl.steps)} pas`, 'Le bénéfice santé plafonne vers 8 000 à 10 000 pas avant 60 ans, et 6 000 à 8 000 ensuite.', 'pas')}
      ${card('Tour de taille', `Moins de ${num1(me.height / 2)} cm`, 'Garde-le sous la moitié de ta taille. Note-le une fois par semaine dans Mesures.', 'nice')}
      <p class="mut small" style="margin-top:16px">Ces repères valent pour des adultes en bonne santé. Ils ne remplacent pas un avis médical.</p>`;
    view.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { cgoal = b.dataset.g; render(false); });
  }

  /* ---------- Profil ---------- */
  function profil() {
    if (fview) return amis();
    if (aview) return autoPas();
    const p = state.profile, pl = state.plan;
    view.innerHTML = `<h1>${GOALS[p.goal][0]}</h1><p class="mut">${p.goal === 'recomp' ? 'Poids stable' : `${kg(p.target)} kg, à ${nf(p.pace, 2)} kg par semaine`}</p>
      <h2>Ton plan par jour</h2><section class="card"><dl><dt>Calories</dt><dd>${nf(pl.kcal)} kcal</dd><dt>Protéines</dt><dd>${pl.p} g</dd><dt>Glucides</dt><dd>${pl.c} g</dd><dt>Lipides</dt><dd>${pl.f} g</dd><dt>Pas</dt><dd>${nf(pl.steps)}</dd></dl></section>
      <button class="btn ghost" id="edit" style="margin-top:12px">Modifier mon objectif</button>
      <h2>${noel ? 'Défi des fêtes' : 'Défi de pas entre potes'}</h2><section class="card"><p>${localStorage.getItem(FON) ? 'Ton classement de la semaine contre tes amis.' : 'Invite tes amis et comparez vos pas de la semaine et du jour.'}</p><button class="btn" id="fopen" style="margin-top:12px">${localStorage.getItem(FON) ? 'Voir le classement' : 'Mes amis'}</button></section>
      <h2>Réglages</h2><section class="card"><label class="switch"><span><b>Pas automatiques</b><small>Sur iPhone : un Raccourci envoie tes pas de l’app Santé.</small></span><input type="checkbox" role="switch" id="apas" ${localStorage.getItem(APAS) ? 'checked' : ''}></label>${localStorage.getItem(APAS) ? '<button class="link small" id="aset" style="padding:0">Revoir le mode d’emploi</button>' : ''}<div class="noelset"><b>Thème de Noël</b><div class="seg" style="margin:8px 0 0" role="group" aria-label="Thème de Noël">${[['auto', 'Auto'], ['oui', 'Toujours'], ['non', 'Jamais']].map(([v, l]) => `<button data-noel="${v}" aria-pressed="${(localStorage.getItem(NOEL) || 'auto') === v}">${l}</button>`).join('')}</div></div><p class="small mut" style="margin-top:6px">Auto : du 1er décembre au 6 janvier.</p></div></section>${APP ? '<button class="btn ghost" id="tourb" style="margin-top:12px">Revoir le tour guidé</button>' : ''}
      ${account()}
      <h2>Copie de secours</h2><p class="mut small" style="margin-bottom:12px">Un fichier à garder où tu veux, par exemple dans iCloud ou Google Drive.<br>Dernière copie : ${state.backupAt ? dLong(state.backupAt) : 'aucune'}.</p>
      <button class="btn" id="exp">Sauvegarder mes données</button><button class="btn ghost" id="imp">Restaurer une sauvegarde</button><button class="btn link danger" id="del" style="background:none">Tout effacer</button>`;
    $('#edit').onclick = () => { draft = { ...p, sports: p.sports?.map(x => ({ ...x })), mlevel: p.level, weight: Calc.r1(Calc.avg7(state.entries, today()) ?? Calc.lastWeight(state.entries, today()) ?? 75) }; draft.sig = p.goal === 'recomp' ? '' : sig(draft); step = 0; render(); };
    $('#fopen').onclick = () => { fview = true; render(); };
    view.querySelectorAll('[data-noel]').forEach(b => b.onclick = () => { try { b.dataset.noel === 'auto' ? localStorage.removeItem(NOEL) : localStorage.setItem(NOEL, b.dataset.noel); } catch { /* stockage plein */ } noelApply(); render(false); });
    if ($('#tourb')) $('#tourb').onclick = () => { localStorage.removeItem(TOUR); tourStart(); };
    $('#apas').onchange = e => {
      if (e.target.checked) { aview = true; return render(); }
      e.target.checked = true;
      ask('Arrêter les pas automatiques ? Ton lien ne marchera plus. Les pas déjà notés restent.', 'Arrêter', async () => {
        try { if (Cloud.session()) await Cloud.stepStop(); } catch { /* hors ligne : le lien restera actif côté serveur */ }
        localStorage.removeItem(APAS); toast('Pas automatiques arrêtés'); render(false);
      });
    };
    if ($('#aset')) $('#aset').onclick = () => { aview = true; render(); };
    $('#imp').onclick = restore;
    $('#exp').onclick = backup;
    bindAccount();
    const on = !!Cloud.session();
    $('#del').onclick = () => ask(on ? 'Effacer ton profil et toutes tes données de ce téléphone ? Ta copie en ligne reste sur ton compte, et tu seras déconnecté.' : 'Effacer ton profil et toutes tes pesées ? C’est définitif.', 'Tout effacer', () => { try { localStorage.removeItem(KEY); } catch { return toast('Effacement impossible'); } if (on) Cloud.signOut(); state = null; draft = null; step = 0; render(); });
  }
  /* ---------- Pas automatiques (Raccourci iPhone) ----------
     Le Raccourci lit les pas du jour dans Santé et appelle /functions/v1/pas avec un jeton secret ;
     l'app récupère ces pas à chaque synchro et garde la plus grande valeur du jour. */
  const APAS = 'palier.autopas';
  async function pullSteps() {
    if (!localStorage.getItem(APAS) || !Cloud.session() || !state) return;
    const rows = await Cloud.stepsSince(Calc.addDays(today(), -14)); let n = 0;
    for (const { day: d, steps } of rows) {
      const cur = state.entries[d]?.s || 0;
      if (Number.isInteger(steps) && steps > cur) { state.entries[d] = { ...state.entries[d], s: steps }; n++; }
    }
    if (n && save() && tab === 'jour' && !document.activeElement?.matches('input')) renderGoals();
    return rows;
  }
  async function autoPas() {
    const head = `<div class="row day" style="margin-bottom:12px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">Pas automatiques</h1></div>`;
    const back = () => { aview = false; render(); };
    if (!Cloud.session()) {
      view.innerHTML = `${head}<div class="empty">${rex('hi')}<p>Il te faut un compte : c’est lui qui reçoit tes pas envoyés par l’iPhone.</p><button class="btn" id="lin" style="margin-top:20px">Créer mon compte</button></div>`;
      $('#fb').onclick = back; $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return;
    }
    view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:40px 0">Préparation de ton lien…</p>`; $('#fb').onclick = back;
    let tok;
    try { tok = await Cloud.stepToken(); } catch (e) {
      if (!aview || tab !== 'profil') return;
      view.innerHTML = `${head}<p style="text-align:center;padding:32px 0 16px">${e.kind === 'offline' ? 'Pas de connexion internet.' : 'Le serveur ne répond pas. Réessaie dans un instant.'}</p><button class="btn ghost" id="fr">Réessayer</button>`;
      $('#fb').onclick = back; $('#fr').onclick = () => render(false); return;
    }
    if (!aview || tab !== 'profil') return;
    localStorage.setItem(APAS, '1');
    const url = Cloud.stepUrl(tok);
    view.innerHTML = `${head}<p>Un Raccourci iPhone lit tes pas dans l’app Santé et les envoie à TyFit, plusieurs fois par jour, sans rien toucher. À faire une seule fois, environ 3 minutes.</p>
      <h2>1. Copie ton lien</h2><section class="card"><p class="small mut">Ton lien personnel. Ne le partage pas : il permet d’envoyer des pas sur ton compte.</p><p class="link-box">${esc(url)}</p><button class="btn" id="acopy" style="margin-top:12px">Copier le lien</button></section>
      <h2>2. Crée le Raccourci</h2><ol class="how">
        <li>Ouvre l’app <b>Raccourcis</b>, onglet <b>Raccourcis</b>, puis touche <b>+</b>. Renomme-le « Pas TyFit ».</li>
        <li>Ajoute l’action <b>Rechercher des échantillons de santé</b>. Choisis le type <b>Pas</b>, ajoute le filtre <b>Date de début</b> <b>est aujourd’hui</b>.</li>
        <li>Ajoute l’action <b>Calculer des statistiques</b> et choisis <b>Somme</b>.</li>
        <li>Ajoute l’action <b>Obtenir le contenu de l’URL</b>. Dans l’URL, colle ton lien, puis juste à la fin, sans espace, insère la variable <b>Statistiques</b> (la somme).</li>
        <li>Touche ▶︎ pour l’essayer. La première fois, autorise l’accès à Santé. Tu dois voir « ✓ … pas envoyés à TyFit ».</li></ol>
      <h2>3. Rends-le automatique</h2><ol class="how">
        <li>Dans Raccourcis, onglet <b>Automatisation</b>, touche <b>+</b>, puis <b>Heure de la journée</b>.</li>
        <li>Choisis par exemple <b>22:00</b>, <b>Quotidiennement</b>, et coche <b>Exécuter immédiatement</b>.</li>
        <li>Choisis le raccourci <b>Pas TyFit</b>. Refais-le pour 13:00 et 18:00 si tu veux un classement à jour dans la journée.</li></ol>
      <button class="btn ghost" id="acheck" style="margin-top:20px">Vérifier les pas reçus</button><p class="small" id="ares" role="status" style="margin-top:8px;text-align:center"></p>
      <p class="small mut" style="margin-top:16px">Les pas reçus remplacent ceux que tu as tapés seulement s’ils sont plus élevés. Tu peux toujours corriger à la main sur l’écran Jour.</p>
      <button class="btn link" id="anew" style="background:none;margin-top:8px">Créer un nouveau lien (l’ancien ne marchera plus)</button>`;
    $('#fb').onclick = back;
    $('#acopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch { toast('Copie impossible : sélectionne le lien à la main.', 3500); } };
    $('#acheck').onclick = async () => {
      $('#ares').textContent = 'Vérification…';
      try { const L = await pullSteps(), last = (L || []).sort((a, b) => a.day < b.day ? 1 : -1)[0];
        $('#ares').textContent = last ? `Reçu : ${nf(last.steps)} pas ${last.day === today() ? 'aujourd’hui' : `le ${dt(last.day)}`}. Ça marche !` : 'Rien reçu pour l’instant. Lance le Raccourci une fois avec ▶︎.'; }
      catch { $('#ares').textContent = 'Vérification impossible : regarde ta connexion.'; }
    };
    $('#anew').onclick = () => ask('Créer un nouveau lien ? L’ancien ne marchera plus : il faudra le remplacer dans ton Raccourci.', 'Nouveau lien', async () => { try { await Cloud.stepToken(true); toast('Nouveau lien créé'); } catch { toast('Impossible pour l’instant. Réessaie.'); } render(false); });
  }

  /* ---------- Amis : défi de pas ----------
     Mes amis ne voient que mon prénom et des scores (pas, séances, badges), jamais mon poids ni mes repas. */
  const FON = 'palier.amis', FSENT = 'palier.amis.envoi', INV = 'palier.invite';
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ALPHA[b % 32]).join('');
  const inviteUrl = code => `${location.origin}${location.pathname}#ami=${code}`;
  async function pushStats(force) { // envoyé seulement quand ça change
    if (!localStorage.getItem(FON) || !Cloud.session() || !state) return;
    const st = Calc.friendStats(state, today()), j = JSON.stringify(st);
    if (!force && localStorage.getItem(FSENT) === j) return;
    await Cloud.friendStats(st); localStorage.setItem(FSENT, j);
  }
  async function amis() {
    const head = `<div class="row day" style="margin-bottom:12px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">${noel ? 'Défi des fêtes' : 'Défi de pas'}</h1></div>`;
    const back = () => { fview = false; render(); };
    const s = Cloud.session();
    if (!s) {
      view.innerHTML = `${head}<div class="empty">${rex('hi')}<p>Pour défier tes amis, il te faut un compte. Il sauvegarde aussi tes données automatiquement.</p><button class="btn" id="lin" style="margin-top:20px">Créer mon compte</button></div>`;
      $('#fb').onclick = back; $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return;
    }
    view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:40px 0">Chargement…</p>`; $('#fb').onclick = back;
    let all;
    try { await pushStats(); all = await Cloud.friends(); }
    catch (e) {
      if (!fview || tab !== 'profil') return;
      view.innerHTML = `${head}<p style="text-align:center;padding:32px 0 16px">${e.kind === 'offline' ? 'Pas de connexion : le classement a besoin d’internet.' : e.kind === 'signedout' ? 'Ta session a expiré. Reconnecte-toi depuis le Profil.' : 'Le serveur ne répond pas. Réessaie dans un instant.'}</p><button class="btn ghost" id="fr">Réessayer</button>`;
      $('#fb').onclick = back; $('#fr').onclick = () => render(false); return;
    }
    if (!fview || tab !== 'profil') return;
    const me = all.find(r => r.user_id === s.uid);
    if (!me) return amisStart(head, back);
    localStorage.setItem(FON, '1');
    if (localStorage.getItem(FSENT) === null) await pushStats(true).catch(() => {});
    const inv = localStorage.getItem(INV);
    if (inv && inv !== me.code) { localStorage.removeItem(INV); return addCode(inv); }
    localStorage.removeItem(INV);
    const t = today(), wk = Calc.monday(t), mine = Calc.friendStats(state, t);
    const val = r => { const st = r.user_id === s.uid ? mine : r.stats || {}; return fwhen === 'jour' ? (st.day === t ? st.today || 0 : 0) : (st.wk === wk ? st.steps || 0 : 0); };
    const rows = all.map(r => ({ r, v: val(r), you: r.user_id === s.uid })).sort((a, b) => b.v - a.v || a.r.name.localeCompare(b.r.name)), max = Math.max(1, ...rows.map(x => x.v));
    const medal = i => ['🥇', '🥈', '🥉'][i] || `<span class="mut">${i + 1}</span>`;
    const left = 6 - ((new Date().getDay() + 6) % 7);
    view.innerHTML = `${head}<div class="seg" style="margin-top:0" role="group" aria-label="Période">${[['semaine', 'Cette semaine'], ['jour', 'Aujourd’hui']].map(([v, l]) => `<button data-fw="${v}" aria-pressed="${fwhen === v}">${l}</button>`).join('')}</div>
      <p class="mut small" style="margin-bottom:12px">${fwhen === 'jour' ? 'Les pas notés aujourd’hui.' : `Du lundi au dimanche. ${left ? `Fin du défi dans ${left} jour${left > 1 ? 's' : ''}.` : 'Dernier jour du défi !'}`}</p>
      <section class="card list rank">${rows.map((x, i) => `<${x.you ? 'div' : `button data-fr="${x.r.user_id}"`} class="frow${x.you ? ' you' : ''}"><span class="pos" aria-hidden="true">${medal(i)}</span><span class="who">${esc(x.r.name)}${x.you ? ' <small>toi</small>' : ''}<i class="meter"><i style="width:${x.v / max * 100}%"></i></i></span><b>${nf(x.v)}<small> pas</small></b></${x.you ? 'div' : 'button'}>`).join('')}</section>
      ${rows.length < 2 ? '<p class="mut small" style="margin-top:12px">Pour l’instant tu es seul : invite tes potes avec ton lien ci-dessous.</p>' : '<p class="mut small" style="margin-top:8px">Touche un ami pour le retirer. Tes pas se notent sur l’écran Jour.</p>'}
      <h2>Inviter un ami</h2><section class="card"><p class="small mut">Ton code d’ami</p><p class="code">${me.code}</p><button class="btn" id="fshare" style="margin-top:12px">Envoyer mon lien</button></section>
      <form novalidate id="fadd"><div class="q"><label for="fc">Ajouter avec le code d’un ami</label><div class="field"><input id="fc" autocomplete="off" autocapitalize="characters" maxlength="8" placeholder="ABCD2345" spellcheck="false"></div></div><p class="err" id="fe" role="alert"></p><button class="btn ghost">Ajouter</button></form>
      <h2>Ce que voient tes amis</h2><p class="small mut">Ton prénom, tes pas, ton nombre de séances de la semaine et de badges. Jamais ton poids ni tes repas.</p>
      <button class="btn link" id="fname" style="background:none;margin-top:8px">Changer mon prénom (${esc(me.name)})</button><button class="btn link danger" id="fleave" style="background:none">Ne plus partager</button>`;
    $('#fb').onclick = back;
    view.querySelectorAll('[data-fw]').forEach(b => b.onclick = () => { fwhen = b.dataset.fw; render(false); });
    view.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { const r = all.find(x => x.user_id === b.dataset.fr); ask(`Retirer ${r.name} de tes amis ? Vous ne verrez plus vos pas l’un et l’autre.`, 'Retirer', async () => { try { await Cloud.removeFriend(r.user_id); toast(`${r.name} retiré`); } catch { toast('Impossible pour l’instant. Réessaie.'); } render(false); }); });
    $('#fshare').onclick = async () => {
      const url = inviteUrl(me.code), text = `Défi de pas sur TyFit ! Ouvre ce lien pour qu’on soit amis (code ${me.code}) :`;
      try { if (navigator.share) await navigator.share({ title: 'TyFit', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Lien copié : colle-le dans un message.'); } }
      catch (e) { if (e?.name !== 'AbortError') toast(`Ton code : ${me.code}`, 4000); }
    };
    $('#fadd').onsubmit = e => { e.preventDefault(); const c = $('#fc').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-HJ-NP-Z2-9]{8}$/.test(c)) { $('#fe').textContent = 'Un code d’ami a 8 caractères, par exemple ABCD2345.'; return $('#fc').focus(); } addCode(c); };
    $('#fname').onclick = () => { const n = prompt('Ton prénom pour tes amis', me.name)?.trim(); if (!n || n === me.name) return; if (n.length < 2 || n.length > 24) return toast('Entre de 2 à 24 caractères.'); Cloud.friendName(n).then(() => { toast('Prénom changé'); render(false); }, () => toast('Impossible pour l’instant. Réessaie.')); };
    $('#fleave').onclick = () => ask('Ne plus partager ? Tu quittes le défi : tes amis ne verront plus tes pas, et tu devras les réinviter pour revenir.', 'Ne plus partager', async () => {
      try { await Cloud.leaveFriends(); localStorage.removeItem(FON); localStorage.removeItem(FSENT); toast('Tu ne partages plus rien'); fview = false; } catch { toast('Impossible pour l’instant. Réessaie.'); }
      render(false);
    });
  }
  async function addCode(c) {
    const WHY = { inconnu: 'Aucun ami avec ce code. Vérifie les 8 caractères.', soi: 'C’est ton propre code.', max: 'Tu as déjà 50 amis, le maximum.', profil: 'Active d’abord les amis.' };
    try { const r = await Cloud.addFriend(c); if (r?.ok) toast('Ami ajouté ! Que le meilleur gagne.', 3000); else toast(WHY[r?.why] || 'Ajout impossible.', 3500); }
    catch (e) { toast(e.kind === 'offline' ? 'Pas de connexion.' : 'Ajout impossible pour l’instant. Réessaie.', 3500); }
    render(false);
  }
  function amisStart(head, back) {
    view.innerHTML = `${head}${rex('hi')}<p>Lance un défi de pas avec tes potes : un classement de la semaine, du lundi au dimanche, et un du jour.</p>
      <form novalidate><div class="q"><label for="fn">Ton prénom, tel que tes amis le verront</label><div class="field"><input id="fn" autocomplete="given-name" maxlength="24" placeholder="Prénom ou surnom"></div></div><p class="err" id="fe" role="alert"></p>
      <p class="small mut" style="margin-top:12px">Tes amis verront ton prénom, tes pas, ton nombre de séances de la semaine et de badges. Jamais ton poids ni tes repas. Tu peux arrêter quand tu veux.</p>
      <div class="foot"><button class="btn">Activer le défi</button></div></form>`;
    $('#fb').onclick = back;
    view.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const n = $('#fn').value.trim();
      if (n.length < 2) { $('#fe').textContent = 'Entre au moins 2 caractères.'; return $('#fn').focus(); }
      const btn = view.querySelector('form .btn'); btn.disabled = true;
      try {
        for (let i = 0; i < 4; i++) if (await Cloud.friendCreate(n, newCode(), Calc.friendStats(state, today()))) { localStorage.setItem(FON, '1'); localStorage.removeItem(FSENT); toast('Défi activé'); return render(false); }
        throw new Error('code');
      } catch (er) { btn.disabled = false; $('#fe').textContent = er.kind === 'offline' ? 'Pas de connexion internet.' : 'Activation impossible pour l’instant. Réessaie.'; }
    };
  }

  /* ---------- Compte et sauvegarde en ligne ---------- */
  const sync = { st: 'busy', at: null }; let syncing = null, again = false, syncT;
  const SYNC_TXT = {
    ok: () => `À jour${sync.at ? `, à ${sync.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : ''}`,
    busy: () => 'Envoi en cours…', off: () => 'Pas de réseau : tes données attendent sur ce téléphone.',
    out: () => 'Session expirée : reconnecte-toi.', err: () => 'Problème passager, nouvel essai bientôt.'
  };
  function syncShow(st) { sync.st = st; if (st === 'ok') sync.at = new Date(); const el = $('#syncst'); if (el) el.textContent = SYNC_TXT[st](); return st; }
  function queueSync(ms = 1500) { clearTimeout(syncT); syncT = setTimeout(runSync, ms); }
  function adopt(s) { // données venues du compte : pas de nouvel envoi
    state = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* plein */ }
    if (!draft && !login && !food && document.activeElement?.tagName !== 'INPUT') render(false);
  }
  function runSync() {
    if (syncing) { again = true; return syncing; }
    return syncing = doSync().then(() => pullSteps().catch(() => {})).then(() => pushStats().catch(() => {})).finally(() => { syncing = null; if (again) { again = false; queueSync(300); } });
  }
  async function doSync() {
    const s = Cloud.session(); if (!s) return;
    const done = (rev, mark) => { const cur = Cloud.meta().dirty; Cloud.setMeta({ uid: s.uid, rev, dirty: cur && cur !== mark ? cur : 0 }); return syncShow('ok'); };
    syncShow('busy');
    try {
      for (let i = 0; i < 3; i++) {
        const m = Cloud.meta(), r = await Cloud.pull();
        if (!state) { const rem = r && Calc.sanitize(r.data); if (rem) { adopt(rem); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: 0 }); } return syncShow('ok'); }
        if (!r) { if (await Cloud.insert(state)) return done(1, m.dirty); continue; }
        if (m.uid === s.uid && r.rev === m.rev) {
          if (!m.dirty) return syncShow('ok');
          if (await Cloud.update(state, r.rev)) return done(r.rev + 1, m.dirty); continue;
        }
        const rem = Calc.sanitize(r.data); // la copie en ligne a changé sur un autre appareil
        if (!rem || m.dirty) {
          const next = rem ? Calc.merge(state, rem) : state; if (rem) adopt(next);
          if (await Cloud.update(next, r.rev)) return done(r.rev + 1, m.dirty); continue;
        }
        adopt(rem); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: 0 }); return syncShow('ok');
      }
      syncShow('err'); queueSync(30000);
    } catch (e) {
      syncShow(e.kind === 'offline' ? 'off' : e.kind === 'signedout' ? 'out' : 'err');
      if (e.kind === 'signedout' && tab === 'profil' && state && !draft && !login && !food) render(false);
      else if (e.kind !== 'offline' && e.kind !== 'signedout') queueSync(30000);
    }
  }
  function account() {
    const s = Cloud.session();
    if (s) return `<h2>Ton compte</h2><section class="card"><dl><dt>E-mail</dt><dd class="small mail">${esc(s.email || '')}</dd><dt>Sauvegarde</dt><dd id="syncst" class="small">${SYNC_TXT[sync.st]()}</dd></dl></section>
      <button class="btn ghost" id="lout" style="margin-top:12px">Me déconnecter</button><button class="btn link danger" id="ldel" style="background:none">Supprimer mon compte</button>`;
    const was = Cloud.meta().uid;
    return `<h2>Sauvegarde automatique</h2><section class="card"><p>${was ? 'Ta session a expiré. Reconnecte-toi pour reprendre la sauvegarde : rien n’est perdu.' : 'Crée un compte avec ton e-mail : tes données seront copiées en ligne, et tu les retrouveras si tu changes de téléphone.'}</p><button class="btn" id="lin" style="margin-top:12px">${was ? 'Me reconnecter' : 'Activer avec mon e-mail'}</button></section>`;
  }
  function bindAccount() {
    if ($('#lin')) $('#lin').onclick = () => { login = { step: 'email' }; render(); };
    if ($('#lout')) $('#lout').onclick = () => ask('Te déconnecter ? Tes données restent sur ce téléphone, mais elles ne seront plus sauvegardées en ligne.', 'Me déconnecter', async () => { await runSync(); Cloud.signOut(); render(false); toast('Déconnecté'); });
    if ($('#ldel')) $('#ldel').onclick = () => ask('Supprimer ton compte et ta copie en ligne ? Tes données restent sur ce téléphone. C’est définitif.', 'Supprimer', async () => {
      try { await Cloud.deleteAccount(); toast('Compte supprimé. Tes données restent sur ce téléphone.', 3500); }
      catch (e) { toast(e.kind === 'offline' ? 'Pas de connexion internet.' : 'Suppression impossible pour l’instant. Réessaie plus tard.', 3500); }
      render(false);
    });
    if (Cloud.session() && sync.st !== 'busy') queueSync(0);
  }
  function loginView() {
    const L = login, code = L.step === 'code';
    const err = m => { $('#lerr').textContent = m; };
    const why = e => e.kind === 'offline' ? 'Pas de connexion internet. Réessaie quand tu as du réseau.' : e.kind === 'rate' ? 'Trop de demandes d’affilée. Attends une minute et réessaie.' : null;
    view.innerHTML = `<div class="row day" style="margin-bottom:16px"><button id="lb" aria-label="Retour">‹</button><h1 style="text-align:left">${code ? 'Entre ton code' : 'Sauvegarde automatique'}</h1></div>
      ${code ? `<p>Un code à 8 chiffres a été envoyé à <b>${esc(L.email)}</b>. Il peut mettre une minute à arriver : regarde aussi dans les spams.</p>`
        : '<p>Entre ton e-mail : tu recevras un code pour te connecter, sans mot de passe. Tes données seront copiées en ligne, et tu les retrouveras sur un autre téléphone.</p>'}
      <form novalidate class="card" style="margin-top:16px"><label for="li" class="small mut">${code ? 'Code reçu par e-mail' : 'Ton e-mail'}</label>
        <div class="field mail${code ? ' code' : ''}">${code ? '<input id="li" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="12345678">'
          : `<input id="li" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="toi@exemple.fr" value="${esc(L.email || '')}">`}</div>
        <p class="err" id="lerr" role="alert"></p><button class="btn" style="margin-top:12px">${code ? 'Valider' : 'Recevoir un code'}</button></form>
      ${code ? '<button class="btn link" id="lr" style="background:none">Renvoyer le code</button><button class="btn link" id="lm" style="background:none">Changer d’e-mail</button>'
        : '<p class="mut small" style="margin-top:16px">Tes données sont stockées dans l’Union européenne, chez Supabase. Les autres personnes qui utilisent TyFit ne peuvent pas les voir, mais l’administrateur de l’app pourrait techniquement y accéder. Tu peux supprimer ton compte à tout moment, dans Profil.</p>'}`;
    const inp = $('#li'), btn = view.querySelector('form .btn');
    inp.focus(); inp.oninput = () => err('');
    $('#lb').onclick = () => { login = code ? { ...L, step: 'email' } : null; render(); };
    const send = async email => {
      btn.disabled = true;
      try { await Cloud.sendCode(email); login = { step: 'code', email, sent: Date.now() }; render(); toast('Code envoyé'); }
      catch (e) { btn.disabled = false; err(why(e) || 'L’envoi a échoué. Vérifie ton adresse et réessaie.'); }
    };
    view.querySelector('form').onsubmit = async e => {
      e.preventDefault();
      if (!code) {
        const email = inp.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err('Cette adresse e-mail n’a pas l’air valide.');
        return send(email);
      }
      const c = inp.value.replace(/\D/g, '');
      if (c.length < 6) return err('Entre les chiffres reçus par e-mail.');
      btn.disabled = true;
      try { await Cloud.verify(L.email, c); }
      catch (x) { btn.disabled = false; return err(why(x) || 'Code incorrect ou expiré. Vérifie-le, ou demande un nouveau code.'); }
      login = null;
      Cloud.setMeta({ uid: Cloud.session().uid, dirty: state ? Date.now() : 0 }); // tout est fusionné, rien n'est écrasé
      const had = !!state;
      await runSync();
      if (!had && state) { draft = null; step = 0; tab = 'jour'; day = today(); }
      render(); toast(!had && state ? 'Données récupérées' : had ? 'Sauvegarde automatique activée' : 'Connecté. Remplis ton profil, il sera sauvegardé.', 3500);
    };
    if (code) {
      $('#lm').onclick = () => { login = { step: 'email', email: L.email }; render(); };
      $('#lr').onclick = () => { const w = Math.ceil((L.sent + 60e3 - Date.now()) / 1000); if (w > 0) return err(`Attends encore ${w} s avant de redemander un code.`); send(L.email); };
    }
  }

  async function backup() {
    const data = { ...state, backupAt: today() }, name = `palier-${today()}.json`;
    const file = new File([JSON.stringify(data, null, 1)], name, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; return toast('Le partage a échoué, réessaie.'); }
    } else {
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
    }
    state.backupAt = today(); if (save()) { toast('Sauvegarde créée'); if (tab === 'profil') render(false); }
  }
  function restore() {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
    i.onchange = async () => {
      let s = null; try { s = Calc.sanitize(JSON.parse(await i.files[0].text())); } catch { /* fichier illisible */ }
      if (!s) return toast('Ce fichier n’est pas une sauvegarde TyFit.', 4000);
      const go = () => { const old = state; state = s; if (save()) { draft = null; step = 0; tab = 'jour'; day = today(); render(); toast('Données restaurées'); } else state = old; };
      state ? ask('Remplacer les données de ce téléphone par celles de la sauvegarde ?', 'Remplacer', go) : go();
    };
    i.click();
  }

  document.addEventListener('visibilitychange', () => { // passage à minuit, app restée ouverte
    if (document.hidden || seen === today()) return;
    if (food) return; // ne pas perdre une saisie en cours
    if (day === seen) day = today(); seen = today(); if (state && !draft && !login) render();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && Cloud.session()) queueSync(0); });
  addEventListener('online', () => { if (Cloud.session()) queueSync(0); });
  let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; if (state && !draft && !login && !food && document.activeElement.tagName !== 'INPUT') render(false); } });
  if ('serviceWorker' in navigator) { // nouvelle version : vérifiée à chaque retour dans l'app, appliquée dès qu'on n'est pas en train d'écrire
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
    let fresh = false;
    const reload = () => { if (!fresh) return; const a = document.activeElement; if (a?.matches('input,textarea') || $('#dlg').open) return setTimeout(reload, 3000); location.reload(); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; reload(); } });
  }
  { // lien d'invitation : …#ami=CODE
    const m = location.hash.match(/^#ami=([A-HJ-NP-Z2-9]{8})$/i);
    if (m) { try { localStorage.setItem(INV, m[1].toUpperCase()); } catch {} history.replaceState(null, '', location.pathname + location.search); }
  }
  noelApply();
  load(); if (state && localStorage.getItem(INV)) { tab = 'profil'; fview = true; } render(); if (Cloud.session()) queueSync(0);
})();
