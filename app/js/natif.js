/* Dinokal dans l'appli iPhone / Android (coque Capacitor, dossier natif/). Sur le web, NATIF est faux et rien ici ne tourne.
   Pas de bundler : on parle aux extensions natives par le pont de Capacitor (Capacitor.nativePromise / addListener).
   - Pas automatiques : lus dans Santé (iPhone) ou Health Connect (Android), à la place du Raccourci du web.
   - Poids et cardio automatiques : le poids d'une balance connectée et les séances de cardio d'une montre, lus au même endroit.
   - Rappel du soir : une notification locale à 20 h, seulement les jours où rien n'est noté.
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

/* ---------- Rappel du soir ---------- */
const IDS = [1, 2, 3, 4, 5, 6, 7];
async function rappelPlan() { // reprogramme les 7 prochains soirs ; ce soir seulement si rien n'est noté aujourd'hui
  if (!NATIF) return;
  await nat('LocalNotifications', 'cancel', { notifications: IDS.map(id => ({ id })) }).catch(() => {});
  if (!localStorage.getItem(RAPPEL) || !state) return;
  const vide = !Object.keys(state.entries[today()] || {}).length, list = [];
  for (const id of IDS) {
    const at = new Date(); at.setDate(at.getDate() + id - 1); at.setHours(RAPPEL_H, 0, 0, 0);
    if (at <= new Date() || (id === 1 && !vide)) continue;
    list.push({ id, title: 'Dinokal', body: tx('Tu as noté ta journée ? Rex t’attend 🦖'), schedule: { at, allowWhileIdle: true }, isExactNotification: false });
  }
  if (list.length) await nat('LocalNotifications', 'schedule', { notifications: list });
}
async function rappelOn() {
  let p = await nat('LocalNotifications', 'checkPermissions').catch(() => ({}));
  if (p.display !== 'granted') p = await nat('LocalNotifications', 'requestPermissions').catch(() => ({}));
  if (p.display !== 'granted') return false;
  localStorage.setItem(RAPPEL, '1'); await rappelPlan(); return true;
}
async function rappelOff() { localStorage.removeItem(RAPPEL); await rappelPlan(); }

/* Réglages : interrupteurs propres à l'appli (appelés depuis profil.js). */
function natifReglages() {
  return `<label class="switch" style="margin-top:14px"><span><b>${tx('Poids et cardio automatiques')}</b><small>${tx(OS === 'ios' ? 'Lus dans l’app Santé : le poids de ta balance connectée et le cardio de ta montre. Ce que tu notes toi-même passe en premier.' : 'Lus dans Health Connect : le poids de ta balance connectée et le cardio de ta montre. Ce que tu notes toi-même passe en premier.')}</small></span><input type="checkbox" role="switch" id="asplus" ${localStorage.getItem(SANTE_PLUS) ? 'checked' : ''}></label><label class="switch" style="margin-top:14px"><span><b>${tx('Rappel du soir')}</b><small>${tx('À 20 h, les jours où tu n’as encore rien noté.')}</small></span><input type="checkbox" role="switch" id="rappel" ${localStorage.getItem(RAPPEL) ? 'checked' : ''}></label>`;
}
function natifBind() {
  const sp = $('#asplus');
  if (sp) sp.onchange = async e => {
    if (!e.target.checked) { localStorage.removeItem(SANTE_PLUS); return toast(tx('Poids et cardio automatiques arrêtés')); }
    if (await santePlusOn()) return toast(tx('Poids et cardio automatiques activés'));
    e.target.checked = false; toast(tx(OS === 'ios' ? 'Santé n’est pas disponible sur cet appareil.' : 'Installe Health Connect pour lire ton poids et tes séances.'), 5000);
  };
  const r = $('#rappel'); if (!r) return;
  r.onchange = async e => {
    if (!e.target.checked) { await rappelOff(); return toast(tx('Rappel du soir arrêté')); }
    if (await rappelOn()) toast(tx('Rappel du soir activé'));
    else { e.target.checked = false; toast(tx('Autorise les notifications de Dinokal dans les réglages du téléphone.'), 5000); }
  };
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
