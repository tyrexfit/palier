/* Dinokal — socle commun : état, outils, affichage des onglets. Les fichiers de js/ se chargent dans l'ordre de index.html
   et partagent leurs variables (scripts classiques, pas de modules) : start.js lance l'app une fois tout chargé. */
const KEY = 'palier.v1', $ = s => document.querySelector(s), view = $('#view');
const today = () => Calc.iso(new Date());
const nf = (n, d = 0) => n.toLocaleString(LOC(), { minimumFractionDigits: d, maximumFractionDigits: d });
const kg = n => nf(toW(n), 1); // poids affiché dans l'unité choisie, sans l'unité
// poids avec son unité : « 82,0 kg », ou en livres « 180 lb » / « 181.9 lb » (pas de « .0 »)
const wt = (n, d = 1) => { const v = toW(n); return imperial && d === 1 ? `${num1(Calc.r1(v))} lb` : `${nf(v, d)} ${wU()}`; };
const len = (n, d = 0) => `${nf(toL(n), d)} ${lU()}`; // longueur avec son unité
const signed = (n, d = 1) => { const r = +n.toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '') + nf(Math.abs(r), d); };
const sw = (n, d = 1) => `${signed(toW(n), d)} ${wU()}`; // écart de poids signé, avec son unité
const dt = (s, o = { day: 'numeric', month: 'long' }) => new Date(s + 'T12:00').toLocaleDateString(LOC(), o);
const dLong = s => dt(s, { day: 'numeric', month: 'long', year: 'numeric' });
const parse = s => { const t = String(s).replace(/\s/g, '').replace(',', '.'); return /^\d+(\.\d*)?$/.test(t) ? +t : NaN; };

/* Dinokal Premium. Version de test entre potes : tout est ouvert. À brancher sur l'abonnement au lancement sur les stores. */
let premium = true;
/* Dans l'appli iPhone / Android (Capacitor) plutôt que dans le navigateur : voir js/natif.js. */
const NATIF = !!window.Capacitor?.isNativePlatform?.(), OS = NATIF ? Capacitor.getPlatform() : 'web';
let state = null, tab = 'jour', day = today(), seen = today(), range = 30, mview = 'poids', tview = 'bf', cgoal = null, food = null, gym = null, fview = false, aview = false, pview = null, info = false, fwhen = 'semaine', draft = null, step = 0, login = null;

function load() {
  try { state = Calc.sanitize(JSON.parse(localStorage.getItem(KEY))); } catch { state = null; }
  if (state && foodsReady()) fillMacros();
}
/* Table des aliments (foods.js, 215 Ko) : chargée à part, pour que l'app s'ouvre vite.
   start.js la demande juste après le premier affichage ; la recherche l'attend si besoin. */
let foodsP = null;
// table de la langue choisie : Ciqual (Anses), USDA, ou la liste du pays (foods-xx.js : self.FOODS.xx = { rows, common, starters })
const FOODS_FILES = lang === 'fr' ? ['foods.js'] : lang === 'fr-CA' ? ['foods.js', 'foods-fr-CA.js'] : lang === 'en' ? ['foods-en.js'] : [`foods-${lang}.js`];
const foodTable = () => isFr() ? (typeof CIQUAL !== 'undefined' ? CIQUAL : null) : lang === 'en' ? (typeof FOODS_EN !== 'undefined' ? FOODS_EN : null) : self.FOODS?.[lang]?.rows ?? null;
const foodsReady = () => !!foodTable() && (lang !== 'fr-CA' || !!self.FOODS?.['fr-CA']);
function loadFoods() {
  return foodsP ||= new Promise((ok, ko) => {
    if (foodsReady()) return ok();
    let left = FOODS_FILES.length;
    for (const src of FOODS_FILES) { const s = document.createElement('script'); s.src = src; s.onload = () => --left || ok(); s.onerror = () => { s.remove(); foodsP = null; ko(new Error('foods')); }; document.head.append(s); }
  }).then(() => { if (state && fillMacros()) save(); });
}
/* Aliments notés avant le suivi des glucides et lipides : on les complète depuis la table Ciqual (même nom, mêmes calories). */
function fillMacros() {
  const T = new Map(foodTable().map(r => [r[0], r])); let n = 0;
  const fix = it => { const r = it && it.g != null && it.c == null && it.f == null && T.get(it.n); if (r && r[1] === it.k && r[3] != null && r[4] != null) { it.c = r[3]; it.f = r[4]; n++; } };
  for (const e of Object.values(state.entries)) e.f?.forEach(fix);
  state.recents?.forEach(fix); state.meals?.forEach(m => m.items.forEach(fix));
  return n;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { toast(tx('Impossible d’enregistrer sur ce téléphone. Quitte la navigation privée et réessaie.'), 6000); return false; }
  if (Cloud.session()) { Cloud.setMeta({ ...Cloud.meta(), dirty: Date.now() }); queueSync(); }
  newBadges();
  return true;
}
function newBadges() { // première fois : on mémorise sans rien annoncer
  try {
    const ok = Calc.badges(state, today()).filter(b => b.ok), had = JSON.parse(localStorage.getItem('palier.badges') || 'null');
    localStorage.setItem('palier.badges', JSON.stringify(ok.map(b => b.id)));
    const fresh = had ? ok.filter(b => !had.includes(b.id)) : [];
    if (fresh.length && ok.length >= 3) avisAsk(); // un nouveau trophée : bon moment pour demander un avis
    if (fresh.length) setTimeout(() => fresh.slice(0, 3).forEach(b => fete({ icon: b.icon, title: tx('Trophée débloqué !'), text: `${bName(b)}. ${tx(b.how)}` })), 1300); // une fête par trophée, 3 au plus
  } catch { /* stockage plein : pas d'annonce */ }
}
/* ---------- Thème de Noël : du 1er décembre au 6 janvier, ou toujours / jamais (Profil → Réglages) ---------- */
const NOEL = 'palier.noel';
let noel = false;
function noelApply() {
  const v = localStorage.getItem(NOEL) || 'auto', d = new Date();
  noel = v === 'oui' || (v === 'auto' && (d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)));
  document.documentElement.classList.toggle('noel', noel);
}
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
  const on = !!state && !draft && !login && !info;
  $('#tabs').hidden = !on;
  document.querySelectorAll('#tabs button').forEach(b => b.dataset.tab === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (abo) aboView(); else if (info) infoView(); else if (login) loginView(); else if (!on) { draft ||= { goal: 'perte' }; quiz(); } else ({ jour, repas, seances, mesures, profil })[tab]();
  // Icône Mesures : la courbe descend pour une perte de poids, monte pour une prise ou un maintien
  if (state) $('#mslope').setAttribute('d', state.profile.goal === 'perte' ? 'M3 6c4 0 5 6 9 7s5 4 9 4' : 'M3 17c4 0 5-6 9-7s5-4 9-4');
  if (top) scrollTo(0, 0);
  if (on && tab === 'jour' && !touring && !localStorage.getItem(APP ? TOUR : HINT)) setTimeout(() => APP ? tourStart() : tourStart(HINT_STEPS, HINT), 400);
  else if (on && tab === 'jour') rappelAsk(); // appli iPhone / Android : Rex propose le rappel du soir, une fois
}
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.tab; if (tab === 'jour' || tab === 'repas') day = today(); cgoal = null; food = null; xh = gtpl = sview = pick = mk = prog = null; fview = false; aview = false; pview = null; scanStop?.(); render(); } };
