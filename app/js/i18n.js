/* ---------- Langues et unités ----------
   Les textes sont écrits en français dans le code et passent par tx() ; lang/xx.js donne leur version dans une autre langue,
   écrite pour sonner naturelle (pas une traduction mot à mot). Clé = texte français exact ; variables entre accolades : {n}.
   Les poids et tailles sont toujours enregistrés en kg et cm ; l'affichage suit le réglage Unités. */
const LANG = 'palier.lang', UNITS = 'palier.units', LANGS = { fr: 'Français', en: 'English' };
const navLang = () => (navigator.language || 'fr').toLowerCase();
let lang = localStorage.getItem(LANG) || (navLang().startsWith('fr') ? 'fr' : 'en');
if (!LANGS[lang]) lang = 'fr';
let imperial = (localStorage.getItem(UNITS) || (/^en-(us|lr)\b|^my\b/.test(navLang()) ? 'imperial' : 'metric')) === 'imperial';
let DICT = {};
const LOC = () => lang === 'fr' ? 'fr-FR' : navLang().startsWith(lang) ? navigator.language : 'en-US';
function langLoad() {
  document.documentElement.lang = lang;
  if (lang === 'fr') { DICT = {}; return Promise.resolve(); }
  return new Promise(ok => {
    const s = document.createElement('script'); s.src = `lang/${lang}.js`;
    s.onload = () => { DICT = self.I18N?.[lang] || {}; ok(); };
    s.onerror = () => { s.remove(); lang = 'fr'; DICT = {}; ok(); }; // fichier introuvable (hors ligne, premier lancement) : français
    document.head.append(s);
  });
}
const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : s;
const tx = (s, v) => fill(DICT[s] ?? s, v);
/* Pluriel : one/other sont les deux formes françaises (« {n} jour », « {n} jours ») ; le français met le singulier sous 2, l'anglais seulement à 1. */
const txn = (n, one, other, v) => tx((lang === 'fr' ? Math.abs(n) < 2 : Math.abs(n) === 1) ? one : other, { n: nf(n), ...v });
/* Textes fixes de index.html : data-t sur l'élément, le français reste dans la page. */
function tStatic() { document.querySelectorAll('[data-t]').forEach(e => { e.dataset.t ||= e.textContent.trim(); e.lastChild.textContent = tx(e.dataset.t); }); }
function setLang(l) { try { localStorage.setItem(LANG, l); } catch { /* stockage plein */ } location.reload(); }
function setUnits(u) { try { localStorage.setItem(UNITS, u); } catch { /* stockage plein */ } imperial = u === 'imperial'; }
/* Unités : poids (kg ↔ lb), longueurs (cm ↔ pouces). */
const LB = 2.2046226, IN = 2.54;
const wU = () => imperial ? 'lb' : 'kg', lU = () => imperial ? 'in' : 'cm';
const toW = k => imperial ? k * LB : k, fromW = x => imperial ? x / LB : x;
const toL = c => imperial ? c / IN : c, fromL = x => imperial ? x * IN : x;
/* Message d'erreur de Calc.validate : texte simple, ou [texte, chiffres] (w… = poids, h… = taille, r = rythme par semaine). */
const vmsg = e => {
  if (!Array.isArray(e)) return tx(e);
  // bornes (w1/h1 = mini, w2/h2 = maxi) arrondies vers l'intérieur, pour qu'une valeur affichée soit toujours acceptée
  const edge = (k, v) => k.endsWith('1') ? Math.ceil(v - 1e-9) : k.endsWith('2') ? Math.floor(v + 1e-9) : null;
  const inch = (k, cm) => { const i = edge(k, cm / IN) ?? Math.round(cm / IN); return imperial ? `${Math.floor(i / 12)} ft ${i % 12} in` : `${Math.round(cm)} cm`; };
  const o = {}; for (const [k, x] of Object.entries(e[1])) o[k] = k[0] === 'w' ? (imperial ? `${num1(edge(k, toW(x)) ?? Math.ceil(toW(x) * 10 - 1e-9) / 10)} lb` : wt(x, toW(x) % 1 ? 1 : 0)) : k[0] === 'h' ? inch(k, x) : k === 'r' ? `${nf(toW(x), 2)} ${wU()}` : x;
  return tx(e[0], o);
};
