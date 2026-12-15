// Langues : chaque texte passé à tx() / txn() dans le code doit avoir sa traduction dans lang/en.js,
// avec les mêmes {variables}. Les textes construits par le code (listes, messages de Calc.validate) sont vérifiés à part.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = path.join(__dirname, '..', 'app');
const ctx = { self: {} }; vm.runInNewContext(fs.readFileSync(path.join(app, 'lang/en.js'), 'utf8'), ctx);
const EN = ctx.self.I18N.en;
const files = fs.readdirSync(path.join(app, 'js')).filter(f => f.endsWith('.js')).map(f => path.join(app, 'js', f));
const src = files.map(f => fs.readFileSync(f, 'utf8')).join('\n'), calc = fs.readFileSync(path.join(app, 'calc.js'), 'utf8');
const lit = String.raw`'((?:[^'\\]|\\.)*)'`, un = s => s.replace(/\\'/g, "'").replace(/\\\\/g, '\\');
const vars = s => (s.match(/\{\w+\}/g) || []).sort().join();

function keys() {
  const k = new Set();
  for (const m of src.matchAll(new RegExp(String.raw`\btx\(\s*` + lit, 'g'))) k.add(un(m[1]));
  for (const m of src.matchAll(new RegExp(String.raw`\btx\(\s*\w+\s*[!=]==?\s*[^?]+\?\s*` + lit + String.raw`\s*:\s*` + lit, 'g'))) { k.add(un(m[1])); k.add(un(m[2])); }
  for (const m of src.matchAll(new RegExp(String.raw`\btxn\([^,]+,\s*` + lit + String.raw`\s*,\s*` + lit, 'g'))) { k.add(un(m[1])); k.add(un(m[2])); }
  for (const m of calc.matchAll(new RegExp(String.raw`e\.\w+ = \[?` + lit, 'g'))) k.add(un(m[1]));
  k.delete('Ajouter '); // « Ajouter » + repas : vérifié plus bas
  return [...k];
}

test('anglais : chaque texte du code est traduit', () => {
  const K = keys();
  assert.ok(K.length > 400, `seulement ${K.length} textes trouvés : l'extraction ne marche plus`);
  const miss = K.filter(k => !(k in EN));
  assert.deepEqual(miss, [], 'textes sans anglais');
});

test('anglais : mêmes {variables} que le français, pas de texte vide', () => {
  const bad = Object.entries(EN).filter(([fr, en]) => !en.trim() || vars(fr) !== vars(en)).map(([fr]) => fr);
  assert.deepEqual(bad, []);
});

test('anglais : textes construits par le code', () => {
  // listes affichées via tx(variable) : on lit les valeurs françaises dans le code
  const pick = (name) => { const m = src.match(new RegExp(`(?:const |, )${name} = (\\{[^;]*\\}(?=;)|\\[[^\\]]*\\]|'(?:[^'\\\\]|\\\\.)*')`)); assert.ok(m, name); return [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(x => un(x[1])); };
  const ids = new Set(['perte', 'prise', 'recomp', 'debutant', 'intermediaire', 'avance', 'nsp', 'assis', 'debout', 'physique', 'muscu', 'course', 'velo', 'natation', 'foot', 'collectif', 'combat', 'raquette', 'fitness', 'autre', 'bad', 'ok', 'top', 'wip', 'sec', 'palier', 'gras', 'doux', 'bien', 'rapide', 'trop', 'bas', 'plus', 'haut', 'imc', 'h', 'f', 'c', 't', 'cou', 'taille', 'hanches']);
  const L = ['GOALS', 'LEVELS', 'DAILY', 'SPORTS', 'ADVICE', 'PACE', 'ST', 'WAIST', 'HOW', 'BFNOTE', 'SLOTS'].flatMap(pick).filter(s => !ids.has(s));
  const TO = pick('TO').map(s => 'Ajouter ' + s);
  const LIM = ['cou', 'taille', 'hanches'].map(n => `Tour de ${n} : entre de {a} à {b}.`);
  const other = ['Homme', 'Femme', 'Poids', 'Mensurations', 'Masse grasse', '30 jours', '90 jours', 'Tout', 'Cette semaine', 'Auto', 'Toujours', 'Jamais',
    'Pas encore assez de pesées', 'Première semaine en cours', 'On laisse le plan agir', 'Encore une semaine de pesées', 'Le plan n’a pas encore été suivi',
    'Tu es dans le rythme', 'Tu es au minimum de calories', 'On remonte un peu les calories', 'On baisse un peu les calories',
    'Prévision : {w}', 'Prévision : {w}, objectif atteint', 'Kilos, série {n}', 'Livres, série {n}', 'Ajout impossible.'];
  const errs = [...src.matchAll(/\['#\w+', '((?:[^'\\]|\\.)*)'\]/g)].map(m => un(m[1])); // erreurs des formulaires Repas
  const fav = [...src.matchAll(/\? '((?:[^'\\]|\\.)*)' :/g)].map(m => un(m[1])).filter(s => /favori|aliment\.$/.test(s));
  const why = pick('WHY');
  const all = [...L, ...TO, ...LIM, ...other, ...errs, ...fav, ...why.filter(s => !['inconnu', 'soi', 'max', 'profil'].includes(s))];
  assert.ok(all.length > 80, `seulement ${all.length}`);
  assert.deepEqual(all.filter(k => !(k in EN)), []);
});
