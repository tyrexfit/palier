// Langues ajoutées après l'anglais (lang/xx.js + foods-xx.js) : même couverture que l'anglais,
// mêmes {variables}, exercices et programmes traduits, liste d'aliments cohérente.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = path.join(__dirname, '..', 'app');
const load = (f, ctx = { self: {} }) => (vm.runInNewContext(fs.readFileSync(path.join(app, f), 'utf8'), ctx), ctx.self);
const EN = load('lang/en.js').I18N.en;
const LANGS = fs.readdirSync(path.join(app, 'lang')).map(f => f.match(/^(\w+)\.js$/)?.[1]).filter(l => l && l !== 'en');
const vars = s => (typeof s === 'string' ? s : Object.values(s).join(' ')).match(/\{\w+\}/g)?.filter((v, i, a) => a.indexOf(v) === i).sort().join() || '';
const seances = fs.readFileSync(path.join(app, 'js/seances.js'), 'utf8');
const EXO = seances.match(/const EXO_LIST = `([^`]*)`/)[1].split('\n').map(l => l.split('|')[0]).filter(Boolean);
const TYPES = [...seances.match(/const TYPES = \[([^\]]*)\]/)[1].matchAll(/'([^']*)'/g)].map(m => m[1]);
const PROG = [...seances.matchAll(/n: '([^']+)', d: '([^']+)'/g)].flatMap(m => [m[1], m[2]]).concat([...seances.matchAll(/^    \['([^']+)', \[/gm)].map(m => m[1]));
const i18n = fs.readFileSync(path.join(app, 'js/i18n.js'), 'utf8');

test('au moins une langue en plus', () => assert.ok(LANGS.includes('es'), LANGS.join()));

for (const l of LANGS) {
  const D = load(`lang/${l}.js`).I18N[l];
  test(`${l} : tous les textes de l'anglais, mêmes {variables}, rien de vide`, () => {
    assert.deepEqual(Object.keys(EN).filter(k => !(k in D)), [], 'textes manquants');
    const bad = Object.entries(D).filter(([fr, v]) => (typeof v === 'string' ? !v.trim() : !v.other) || vars(fr) !== vars(v)).map(([fr]) => fr);
    assert.deepEqual(bad, []);
    const plural = Object.entries(D).filter(([, v]) => typeof v === 'object').filter(([, v]) => Object.keys(v).some(c => !['zero', 'one', 'two', 'few', 'many', 'other'].includes(c)));
    assert.deepEqual(plural, [], 'catégories de pluriel inconnues');
  });
  test(`${l} : exercices, types et programmes traduits`, () => {
    assert.deepEqual([...EXO, ...TYPES, ...PROG].filter(k => typeof D[k] !== 'string'), []);
    const extra = Object.keys(D).filter(k => !(k in EN) && ![...EXO, ...TYPES].includes(k));
    assert.deepEqual(extra, [], 'textes inconnus (fautes de frappe dans la clé ?)');
  });
  test(`${l} : déclarée dans i18n.js (LANGS et LOCS)`, () => {
    assert.match(i18n, new RegExp(`LANGS = \\{[^}]*\\b${l}: '`));
    assert.match(i18n, new RegExp(`LOCS = \\{[^}]*\\b${l}: '`));
  });
  test(`${l} : liste d'aliments`, () => {
    const F = load(`foods-${l}.js`).FOODS[l];
    assert.ok(F.rows.length >= 300, `${F.rows.length} aliments`);
    const names = new Set(F.rows.map(r => r[0]));
    assert.equal(names.size, F.rows.length, 'noms en double');
    const off = [];
    for (const [n, k, p, c, f] of F.rows) {
      assert.ok(typeof n === 'string' && n.length > 1 && [k, p, c, f].every(x => typeof x === 'number' && x >= 0), n);
      assert.ok(p + c + f <= 101 && k <= 902, n);
      // l'alcool (7 kcal/g) n'est pas dans les macros : ces boissons sont listées dans F.alc
      if (!F.alc?.includes(n) && Math.abs(4 * p + 4 * c + 9 * f - k) > Math.max(60, k * 0.35) && k >= 30) off.push(`${n} : ${k} kcal pour ${p}/${c}/${f}`);
    }
    assert.deepEqual(off, [], 'calories incohérentes avec les macros');
    for (const [n, P] of Object.entries(F.common)) { assert.ok(names.has(n), n); assert.ok(P.every(([lab, g]) => lab && g > 0 && g < 2000), n); }
    for (const n of [...F.starters, ...Object.keys(F.tags || {}), ...(F.alc || [])]) assert.ok(names.has(n), n);
    assert.ok(F.starters.length >= 10);
  });
}

// Québécois (fr-CA) : une variante du français. Il ne remplace que ce qui se dit autrement au Québec ; le reste suit le français.
test('fr-CA : textes existants, mêmes {variables}, aliments d’ici valides', () => {
  const D = load('lang/fr-CA.js').I18N['fr-CA'];
  assert.deepEqual(Object.keys(D).filter(k => !(k in EN) && ![...EXO, ...TYPES, ...PROG].includes(k)), [], 'textes français disparus : mettre à jour lang/fr-CA.js');
  assert.deepEqual(Object.entries(D).filter(([fr, v]) => typeof v !== 'string' || !v.trim() || vars(fr) !== vars(v)).map(([fr]) => fr), []);
  assert.match(i18n, /LANGS = \{[^}]*'fr-CA': '/); assert.match(i18n, /LOCS = \{[^}]*'fr-CA': '/);
  const F = load('foods-fr-CA.js').FOODS['fr-CA'], ciq = load('foods.js', { self: {} }) && fs.readFileSync(path.join(app, 'foods.js'), 'utf8');
  const names = new Set(F.rows.map(r => r[0]));
  assert.equal(names.size, F.rows.length, 'noms en double');
  for (const [n, k, p, c, f] of F.rows) {
    assert.ok([k, p, c, f].every(x => typeof x === 'number' && x >= 0) && p + c + f <= 101, n);
    assert.ok(k < 30 || Math.abs(4 * p + 4 * c + 9 * f - k) <= Math.max(60, k * 0.35), `${n} : calories incohérentes`);
    assert.ok(!ciq.includes(JSON.stringify(n) + ','), `${n} existe déjà dans Ciqual`);
  }
  // portions, courants et mots : sur un plat d'ici ou un aliment Ciqual
  for (const n of [...Object.keys(F.common), ...F.starters, ...Object.keys(F.tags)]) assert.ok(names.has(n) || ciq.includes(JSON.stringify(n)), n);
  assert.ok(F.rows.length >= 40 && F.starters.length >= 10);
});
