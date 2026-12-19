/* Dinokal dans l'appli iPhone / Android (coque Capacitor, dossier natif/). Sur le web, NATIF est faux et rien ici ne tourne.
   Pas de bundler : on parle aux extensions natives par le pont de Capacitor (Capacitor.nativePromise / addListener).
   - Pas automatiques : lus dans Santé (iPhone) ou Health Connect (Android), à la place du Raccourci du web.
   - Poids et cardio automatiques : le poids d'une balance connectée et les séances de cardio d'une montre, lus au même endroit.
   - Rappels : le soir si rien n'est noté, le matin sans pesée (au choix), un seul message de retour après quelques jours.
   - Bouton retour d'Android : revient en arrière dans l'app au lieu de la fermer. */
const SANTE = 'palier.sante', SANTE_PLUS = 'palier.santeplus', SANTE_IDS = 'palier.santeids', RAPPEL = 'palier.rappel', RAPPEL_H = 20;
const nat = (plugin, method, options = {}) => Capacitor.nativePromise(plugin, method, options);
const pasAuto = () => !!localStorage.getItem(NATIF ? SANTE : APAS);

/* ---------- Pas depuis Santé / Health Connect ---------- */
async function santeOn() { // vrai si l'accès est demandé ; l'iPhone ne dit jamais si on a refusé : on lit, et 0 pas si non
  const a = await nat('Health', 'isAvailable').catch(() => ({}));
  if (!a.available) return false;
  await nat('Health', 'requestAuthorization', { read: ['steps'], write: [] });
  localStorage.setItem(SANTE, '1');
  santePull().catch(() => {});
  return true;
}
async function santePull() { // 14 derniers jours, on garde la plus grande valeur (comme les pas envoyés par le Raccourci)
  if (!NATIF || !localStorage.getItem(SANTE) || !state) return 0;
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 13);
  const r = await nat('Health', 'queryAggregated', { dataType: 'steps', startDate: start.toISOString(), endDate: new Date().toISOString(), bucket: 'day', aggregation: 'sum' });
  let n = 0;
  for (const s of r.samples || []) {
    const d = Calc.iso(new Date(s.startDate)), v = Math.round(s.value);
    if (Number.isFinite(v) && v > (state.entries[d]?.s || 0)) { state.entries[d] = { ...state.entries[d], s: v }; n++; }
  }
  if (n && save() && tab === 'jour' && !document.activeElement?.matches('input')) renderGoals();
  return n;
}
/* Poids et cardio depuis Santé / Health Connect. Ce que la personne note elle-même passe toujours en premier :
   le poids ne remplit que les jours vides, et une séance déjà notée (même cardio, même durée à 2 min près) n'est pas doublée.
   La muscu de la montre n'est pas reprise : elle doublerait les séances notées exercice par exercice dans Dinokal.
   Les calories actives ne sont pas lues : la dépense réelle vient déjà de l'évolution du poids, on compterait le sport deux fois. */
const CARDIO = { running: 'Course|Running', runningTreadmill: 'Course sur tapis|Treadmill run', walking: 'Marche|Walk', hiking: 'Marche|Walk',
  cycling: 'Vélo|Bike', bikingStationary: 'Vélo d’appartement|Stationary bike', rowing: 'Rameur|Rowing machine', rowingMachine: 'Rameur|Rowing machine',
  elliptical: 'Elliptique|Elliptical', stairClimbing: 'Escaliers|Stair climber', stairs: 'Escaliers|Stair climber', stairClimbingMachine: 'Escaliers|Stair climber',
  jumpRope: 'Corde à sauter|Jump rope', swimming: 'Natation|Swimming', swimmingPool: 'Natation|Swimming', swimmingOpenWater: 'Natation|Swimming',
  dance: 'Danse|Dance', cardioDance: 'Danse|Dance', socialDance: 'Danse|Dance', dancing: 'Danse|Dance',
  highIntensityIntervalTraining: 'HIIT|HIIT', mixedCardio: 'HIIT|HIIT' };
async function santePlusOn() {
  const a = await nat('Health', 'isAvailable').catch(() => ({}));
  if (!a.available) return false;
  await nat('Health', 'requestAuthorization', { read: ['weight', 'workouts'], write: [] });
  localStorage.setItem(SANTE_PLUS, '1');
  santePlusPull().catch(() => {});
  return true;
}
async function santePlusPull() { // 14 derniers jours
  if (!NATIF || !localStorage.getItem(SANTE_PLUS) || !state) return 0;
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - 13);
  const span = { startDate: start.toISOString(), endDate: new Date().toISOString() };
  let n = 0;
  // Poids : la première pesée du jour (le matin, comme conseillé), seulement les jours où rien n'est noté
  const w = await nat('Health', 'readSamples', { dataType: 'weight', ...span, limit: 200, ascending: true }).catch(() => ({}));
  for (const x of w.samples || []) {
    const d = Calc.iso(new Date(x.startDate)), v = Math.round((x.unit === 'gram' ? x.value / 1000 : x.value) * 10) / 10;
    if (Number.isFinite(v) && v >= 35 && v <= 300 && state.entries[d]?.w == null) { state.entries[d] = { ...state.entries[d], w: v }; n++; }
  }
  // Cardio : une séance par entraînement de la montre ; une séance supprimée dans Dinokal ne revient pas
  const ids = new Set(JSON.parse(localStorage.getItem(SANTE_IDS) || '[]'));
  const r = await nat('Health', 'queryWorkouts', { ...span, limit: 100, ascending: true }).catch(() => ({}));
  for (const o of r.workouts || []) {
    const id = o.platformId || o.startDate + o.workoutType, ex = CARDIO[o.workoutType], min = Math.min(600, Math.round(o.duration / 60));
    if (!ex || ids.has(id) || !(min >= 1)) continue;
    ids.add(id);
    const name = lx(...ex.split('|')), km = o.totalDistance > 0 ? Math.min(300, Math.round(o.totalDistance / 10) / 100) : 0;
    const d = Calc.iso(new Date(o.startDate)), e = { ...state.entries[d] }, L = Calc.daySessions(e);
    if (L.length >= 10 || L.some(g => g.x.some(x => x.m === 'c' && Calc.norm(x.n) === Calc.norm(name) && Math.abs((x.s[0]?.[0] || 0) - min) <= 2))) continue;
    state.entries[d] = Calc.setSessions(e, [...L, { t: tx('Cardio'), x: [{ n: name, m: 'c', s: [[min, km]] }] }]);
    n++;
  }
  localStorage.setItem(SANTE_IDS, JSON.stringify([...ids].slice(-300)));
  if (n && save() && tab === 'jour' && !document.activeElement?.matches('input')) render(false);
  return n;
}
const santeSync = () => Promise.all([santePull(), santePlusPull()]);

/* ---------- Rappels ----------
   Soir (20 h) : les jours où rien n'est noté. Matin (8 h, au choix) : les jours sans pesée.
   Sans nouvelles de la personne : 3 jours de rappels au plus, puis un seul message gentil de Rex au 5e soir, puis plus rien.
   Tout est reprogrammé à chaque fois que l'appli passe en arrière-plan : revenir remet le compteur à zéro. */
const MATIN = 'palier.matin', MATIN_H = 8, RAPASK = 'palier.rapask', DEFI = 'palier.defi', IDS = [1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 30, 40];
/* Plusieurs phrases par rappel, qui tournent d'un jour à l'autre : la même tous les soirs, plus personne ne la lit. */
const SOIR_L = ['Tu as noté ta journée ? Rex t’attend 🦖', 'Deux minutes pour noter ta journée ? Rex garde le carnet ouvert 📒', 'Petit point du soir avec Rex ? Ta journée compte, même imparfaite.',
  'Rex fait les comptes de la journée… il ne manque que toi 🦖', 'Avant de te poser, un petit tour sur Dinokal ?', 'Ta courbe aime la régularité. On note la journée ?'];
const MATIN_L = ['Bonjour ! Une petite pesée à jeun avant le petit-déj ? 🦖', 'Debout ! La balance t’attend avant le café ☕', 'Pesée du matin ? Rex s’occupe de la moyenne, toi juste de monter dessus.', 'Nouveau jour, nouvelle pesée. Rex est prêt 🦖'];
/* Le rappel de ce soir, d'après ce qui est déjà noté aujourd'hui. Rien à dire : pas de rappel. */
function soirDuJour(e, t, pick) {
  if (!Object.keys(e).length) return pick(SOIR_L, 0);
  if (!e.f?.length) return e.w != null ? tx('Ta pesée est notée, il ne manque que tes repas 🦖') : null;
  const gap = Calc.dayPlan(state, t).p - (e.p || 0);
  if (gap > 60) return pick(SOIR_L, 0); // trop loin pour un soir : on ne culpabilise pas
  if (gap >= 20) return tx('Encore {g} g de protéines pour finir la journée en beauté 💪', { g: nf(Math.round(gap / 5) * 5) });
  const b = e.w != null && Calc.badges(state, t).find(x => !x.ok && ['weigh', 'streak'].includes(x.k) && x.of - x.n === 1);
  return b ? tx('Demain matin, une pesée et tu décroches le trophée « {b} » 🏆', { b: bName(b) }) : null;
}
/* Au plus un message par rappel activé et par jour, pour les 3 prochains jours. Le matin : la pesée, ou le lundi « ton bilan est prêt ».
   Le soir : le rappel adapté à ce qui manque, la fin du défi de pas le dimanche, ou le bilan le lundi si le rappel du matin est coupé.
   Sans nouvelles : un seul message de retour au 5e soir, puis plus rien. Tout est refait à chaque passage en arrière-plan. */
async function rappelPlan() {
  if (!NATIF) return;
  await nat('LocalNotifications', 'cancel', { notifications: IDS.map(id => ({ id })) }).catch(() => {});
  const soir = !!localStorage.getItem(RAPPEL), matin = !!localStorage.getItem(MATIN);
  if (!(soir || matin) || !state) return;
  const t = today(), e = state.entries[t] || {}, list = [], now = new Date(), seed = Calc.diffDays('2026-01-01', t);
  const pick = (L, n) => tx(L[(seed + n) % L.length]);
  const at = (d, h) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x; };
  const add = (id, when, body) => { if (body && when > now) list.push({ id, title: 'Dinokal', body, schedule: { at: when, allowWhileIdle: true }, isExactNotification: false }); };
  const bilanOk = Calc.values(state.entries, t, 'w').filter(Number.isFinite).length >= 3, bilan = tx('Ton bilan de la semaine est prêt 🦖 Viens voir ce que Rex en pense.');
  let defi = null; try { defi = JSON.parse(localStorage.getItem(DEFI) || 'null'); } catch { /* rien */ }
  for (let d = 0; d < 3; d++) {
    const wd = (at(d, 12).getDay() + 6) % 7, lundi = wd === 0 && d > 0 && bilanOk; // wd : 0 = lundi
    if (matin && (d > 0 || e.w == null)) add(11 + d, at(d, MATIN_H), lundi ? bilan : pick(MATIN_L, d));
    if (!soir) continue;
    if (wd === 6 && defi?.wk === Calc.monday(Calc.addDays(t, d))) add(1 + d, at(d, 18), defi.lead ? tx('{n} est devant toi au défi de pas. Dernier jour pour reprendre la tête 👀', { n: defi.lead }) : tx('Tu mènes le défi de pas ! Dernier jour pour garder la tête 👑'));
    else add(1 + d, at(d, RAPPEL_H), lundi && !matin ? bilan : d === 0 ? soirDuJour(e, t, pick) : pick(SOIR_L, d));
  }
  list.push({ id: 30, title: 'Dinokal', body: tx('Rex garde ta place au chaud. Reviens quand tu veux, même une journée imparfaite compte 🦖'), schedule: { at: at(4, RAPPEL_H), allowWhileIdle: true }, isExactNotification: false });
  await nat('LocalNotifications', 'schedule', { notifications: list });
}
async function notifOk() {
  let p = await nat('LocalNotifications', 'checkPermissions').catch(() => ({}));
  if (p.display !== 'granted') p = await nat('LocalNotifications', 'requestPermissions').catch(() => ({}));
  return p.display === 'granted';
}
async function rappelOn(k = RAPPEL) { if (!(await notifOk())) return false; localStorage.setItem(k, '1'); await rappelPlan(); return true; }
async function rappelOff(k = RAPPEL) { localStorage.removeItem(k); await rappelPlan(); }
/* Une seule fois, au premier retour sur Jour après le tour guidé (et l'offre Premium) : Rex propose le rappel du soir.
   Demandé là plutôt que caché dans Réglages, et avant la fenêtre du téléphone, pour que la personne sache pourquoi. */
function rappelAsk() {
  if (!NATIF || !state || touring || abo || localStorage.getItem(RAPASK) || localStorage.getItem(RAPPEL) || !localStorage.getItem(TOUR)) return;
  localStorage.setItem(RAPASK, '1');
  setTimeout(() => ask(tx('Je te fais signe à 20 h, seulement les jours où tu as oublié de noter ? Tu pourras changer ça dans Réglages.'), tx('Oui, préviens-moi'), async () => {
    if (await rappelOn()) { toast(tx('Rappel du soir activé')); dinoReact('dance'); }
    else toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000);
  }), 600);
}

/* ---------- Avis sur le store ----------
   La fenêtre officielle d'Apple / Google, sans question maison avant (Apple interdit de trier les gens contents).
   Seulement après un bon moment : un bilan de semaine « dans le rythme », ou un nouveau trophée à partir du 3e.
   Jamais la première semaine, au plus une fois tous les 4 mois, 3 fois en tout ; le store décide ensuite s'il l'affiche. */
const AVIS = 'palier.avis', DEBUT = 'palier.debut';
if (NATIF && !localStorage.getItem(DEBUT)) localStorage.setItem(DEBUT, today());
function avisAsk() {
  if (!NATIF) return;
  try {
    const a = JSON.parse(localStorage.getItem(AVIS) || '[]'), t = today();
    if (Calc.diffDays(localStorage.getItem(DEBUT) || t, t) < 7 || a.length >= 3 || (a.length && Calc.diffDays(a.at(-1), t) < 120)) return;
    localStorage.setItem(AVIS, JSON.stringify([...a, t]));
  } catch { return; }
  setTimeout(() => nat('InAppReview', 'requestReview').catch(() => {}), 2500);
}

/* Réglages : interrupteurs propres à l'appli (appelés depuis profil.js). */
function natifReglages() {
  return `<label class="switch" style="margin-top:14px"><span><b>${tx('Poids et cardio automatiques')}</b><small>${tx(OS === 'ios' ? 'Lus dans l’app Santé : le poids de ta balance connectée et le cardio de ta montre. Ce que tu notes toi-même passe en premier.' : 'Lus dans Health Connect : le poids de ta balance connectée et le cardio de ta montre. Ce que tu notes toi-même passe en premier.')}</small></span><input type="checkbox" role="switch" id="asplus" ${localStorage.getItem(SANTE_PLUS) ? 'checked' : ''}></label><label class="switch" style="margin-top:14px"><span><b>${tx('Rappel du soir')}</b><small>${tx('À 20 h, les jours où tu n’as encore rien noté.')}</small></span><input type="checkbox" role="switch" id="rappel" ${localStorage.getItem(RAPPEL) ? 'checked' : ''}></label><label class="switch" style="margin-top:14px"><span><b>${tx('Rappel de pesée')}</b><small>${tx('À 8 h, les jours sans pesée.')}</small></span><input type="checkbox" role="switch" id="matin" ${localStorage.getItem(MATIN) ? 'checked' : ''}></label>`;
}
function natifBind() {
  const sp = $('#asplus');
  if (sp) sp.onchange = async e => {
    if (!e.target.checked) { localStorage.removeItem(SANTE_PLUS); return toast(tx('Poids et cardio automatiques arrêtés')); }
    if (await santePlusOn()) return toast(tx('Poids et cardio automatiques activés'));
    e.target.checked = false; toast(tx(OS === 'ios' ? 'Santé n’est pas disponible sur cet appareil.' : 'Installe Health Connect pour lire ton poids et tes séances.'), 5000);
  };
  const sw = (id, k, on, off) => { const r = $(id); if (r) r.onchange = async e => {
    if (!e.target.checked) { await rappelOff(k); return toast(tx(off)); }
    if (await rappelOn(k)) toast(tx(on));
    else { e.target.checked = false; toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000); }
  }; };
  sw('#rappel', RAPPEL, 'Rappel du soir activé', 'Rappel du soir arrêté');
  sw('#matin', MATIN, 'Rappel de pesée activé', 'Rappel de pesée arrêté');
}

if (NATIF) {
  document.documentElement.classList.add('natif', 'natif-' + OS);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) rappelPlan().catch(() => {}); // on vient de noter quelque chose : ce soir, pas de rappel inutile
    else santeSync().catch(() => {});
  });
  Capacitor.addListener('App', 'backButton', () => { // Android
    if ($('#dlg').open) return $('#dlg').close();
    const back = view.querySelector(`#pb, #fb, [aria-label="${tx('Retour')}"]`);
    if (back) return back.click();
    if (tab !== 'jour') return $('#tabs [data-tab="jour"]').click();
    nat('App', 'exitApp').catch(() => {});
  });
}
