/* Dinokal dans l'appli iPhone / Android (coque Capacitor, dossier natif/). Sur le web, NATIF est faux et rien ici ne tourne.
   Pas de bundler : on parle aux extensions natives par le pont de Capacitor (Capacitor.nativePromise / addListener).
   - Pas automatiques : lus dans Santé (iPhone) ou Health Connect (Android), à la place du Raccourci du web.
   - Rappel du soir : une notification locale à 20 h, seulement les jours où rien n'est noté.
   - Bouton retour d'Android : revient en arrière dans l'app au lieu de la fermer. */
const SANTE = 'palier.sante', RAPPEL = 'palier.rappel', RAPPEL_H = 20;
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
  return `<label class="switch" style="margin-top:14px"><span><b>${tx('Rappel du soir')}</b><small>${tx('À 20 h, les jours où tu n’as encore rien noté.')}</small></span><input type="checkbox" role="switch" id="rappel" ${localStorage.getItem(RAPPEL) ? 'checked' : ''}></label>`;
}
function natifBind() {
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
    else santePull().catch(() => {});
  });
  Capacitor.addListener('App', 'backButton', () => { // Android
    if ($('#dlg').open) return $('#dlg').close();
    const back = view.querySelector(`#pb, #fb, [aria-label="${tx('Retour')}"]`);
    if (back) return back.click();
    if (tab !== 'jour') return $('#tabs [data-tab="jour"]').click();
    nat('App', 'exitApp').catch(() => {});
  });
}
