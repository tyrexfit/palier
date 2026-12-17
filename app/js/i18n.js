/* ---------- Langues et unités ----------
   Les textes sont écrits en français dans le code et passent par tx() ; lang/xx.js donne leur version dans une autre langue,
   écrite pour sonner naturelle (pas une traduction mot à mot). Clé = texte français exact ; variables entre accolades : {n}.
   Les poids et tailles sont toujours enregistrés en kg et cm ; l'affichage suit le réglage Unités. */
/* Ajouter une langue : lang/xx.js (textes), foods-xx.js (aliments du pays), puis une ligne ici dans LANGS et LOCS.
   Le français et l'anglais ont leur code à part (tables Ciqual et USDA) ; les autres passent par lx() et les fichiers de la langue.
   Le québécois (fr-CA) est une variante : il garde le français et lang/fr-CA.js ne remplace que ce qui se dit autrement au Québec ;
   ses aliments = table Ciqual + foods-fr-CA.js (plats d'ici, portions et mots d'ici). */
const LANG = 'palier.lang', UNITS = 'palier.units', LANGS = { fr: 'Français', 'fr-CA': 'Français (Canada)', en: 'English', es: 'Español', pt: 'Português', de: 'Deutsch', it: 'Italiano', nl: 'Nederlands', pl: 'Polski', tr: 'Türkçe' };
const LOCS = { fr: 'fr-FR', 'fr-CA': 'fr-CA', en: 'en-US', es: 'es-ES', pt: 'pt-BR', de: 'de-DE', it: 'it-IT', nl: 'nl-NL', pl: 'pl-PL', tr: 'tr-TR' };
const navLang = () => (navigator.language || 'fr').toLowerCase();
const navPick = () => { const n = navLang(), L = Object.keys(LANGS); return L.find(l => l.includes('-') && n.startsWith(l.toLowerCase())) || L.find(l => n.startsWith(l)); };
let lang = localStorage.getItem(LANG) || navPick() || 'en';
if (!LANGS[lang]) lang = 'fr';
let imperial = (localStorage.getItem(UNITS) || (/^en-(us|lr)\b|^my\b/.test(navLang()) ? 'imperial' : 'metric')) === 'imperial';
let DICT = {};
const isFr = () => lang === 'fr' || lang === 'fr-CA'; // le québécois suit le français partout où il ne dit rien
const LOC = () => lang === 'fr' ? 'fr-FR' : navLang().startsWith(lang) ? navigator.language : LOCS[lang] || 'en-US';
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
const tx = (s, v) => { const t = DICT[s]; return fill(typeof t === 'string' ? t : s, v); };
/* Pluriel : one/other sont les deux formes françaises (« {n} jour », « {n} jours ») ; le français met le singulier sous 2, l'anglais seulement à 1.
   Les autres langues suivent Intl.PluralRules : la traduction de `other` peut être { one, few, many, other } (polonais…). */
let plural = null;
function txn(n, one, other, v) {
  v = { n: nf(n), ...v };
  if (isFr() || lang === 'en') return tx((isFr() ? Math.abs(n) < 2 : Math.abs(n) === 1) ? one : other, v);
  const c = (plural ||= new Intl.PluralRules(LOCS[lang])).select(Math.abs(n)), t = DICT[other];
  return t && typeof t === 'object' ? fill(t[c] ?? t.other, v) : tx(c === 'one' ? one : other, v);
}
/* Nom écrit en français et en anglais dans le code (exercices, types de séance) : les autres langues le trouvent dans leur fichier, sinon l'anglais. */
const lx = (fr, en) => isFr() ? (typeof DICT[fr] === 'string' ? DICT[fr] : fr) : lang === 'en' ? en : typeof DICT[fr] === 'string' ? DICT[fr] : en;
/* Virgule ou point décimal, et guillemets, selon la langue. */
const DEC = () => nf(1.5, 1).replace(/\d/g, '');
const QUOTES = { fr: ['« ', ' »'], 'fr-CA': ['« ', ' »'], es: ['«', '»'], pt: ['“', '”'], de: ['„', '“'], it: ['«', '»'], nl: ['‘', '’'], pl: ['„', '”'], tr: ['“', '”'] };
const quote = s => { const [a, b] = QUOTES[lang] || ['“', '”']; return a + s + b; };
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
