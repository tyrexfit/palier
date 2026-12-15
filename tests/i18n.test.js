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

test('anglais : phase 2 (tour, badges, conseils, vie privée)', () => {
  const grab = (re, text = src) => [...text.matchAll(re)].map(m => un(m[1]));
  const body = name => { const i = src.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return src.slice(i, src.indexOf('\n}\n', i)); };
  const Q = String.raw`'((?:[^'\\]|\\.)*)'`;
  const tour = grab(new RegExp(String.raw`(?:say|btn): ` + Q, 'g')).concat(grab(new RegExp(String.raw`\? ` + Q + String.raw`\s*: ` + Q, 'g'), src.slice(src.indexOf('const HINT_STEPS'), src.indexOf('const TOUR_STEPS'))));
  const hint = src.slice(src.indexOf('const HINT_STEPS'), src.indexOf('const TOUR_STEPS'));
  const hints = [...hint.matchAll(new RegExp(Q, 'g'))].map(m => un(m[1])).filter(x => x.length > 30);
  const badges = [...calc.matchAll(/\['\w+', '[^']+', '((?:[^'\\]|\\.)*)', '((?:[^'\\]|\\.)*)', '(\w+)', \d+\]/g)].filter(m => m[3] !== 'kg').flatMap(m => [un(m[1]), un(m[2])]);
  const cons = body('conseils'), cards = grab(new RegExp(String.raw`card\(` + Q, 'g'), cons);
  const maps = grab(new RegExp(String.raw`(?:prise|perte|recomp): ` + Q, 'g'), cons);
  const foods = grab(new RegExp(String.raw`\[` + Q + String.raw`, \d+\]`, 'g'), cons);
  const srcs = grab(new RegExp(String.raw`\w+: \[` + Q + ', ', 'g'), src.slice(src.indexOf('const SRC'), src.indexOf('function conseils')));
  const info = grab(new RegExp(Q, 'g'), body('infoView')).filter(x => / /.test(x) && !/^(#|\.|<div|<h2)/.test(x));
  const all = [...tour, ...hints, ...badges, ...cards, ...maps, ...foods, ...srcs, ...info];
  assert.ok(badges.length >= 30 && tour.length >= 12 && cards.length >= 10 && info.length >= 15, JSON.stringify([badges.length, tour.length, cards.length, info.length]));
  assert.deepEqual([...new Set(all.filter(k => !(k in EN)))], []);
});
