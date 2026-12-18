const test = require('node:test'), assert = require('node:assert');
const C = require('../app/calc.js');
const T = '2026-12-14';
const P = { goal: 'perte', sex: 'h', age: 30, height: 180, activity: 'moyen', level: 'intermediaire', target: 90, bf: null, pace: 0.55 };
// 21 jours de données finissant hier, perte de perWeek kg par semaine
function state(perWeek, over = {}, kcalOff = 0) {
  const plan = C.computePlan(P, 100), entries = {};
  for (let i = 1; i <= 21; i++) entries[C.addDays(T, -i)] = { w: 100 + perWeek * i / 7, k: plan.kcal + kcalOff, p: plan.p, s: 8000 };
  return { app: 'palier', v: 1, profile: P, plan, planDate: C.addDays(T, -21), entries, ...over };
}
test('dates : année bissextile et changement d’heure', () => {
  assert.equal(C.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(C.addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(C.diffDays('2026-12-14', '2027-01-01'), 18);
  assert.equal(C.isDate('2027-02-31'), false);
});
test('plan de perte : suit le rythme choisi', () => {
  const r = C.computePlan(P, 100);
  assert.equal(r.rate, -0.55); assert.equal(r.weeks, 18); assert.ok(r.kcal < r.tdee);
  assert.ok(Math.abs(r.p * 4 + r.f * 9 + r.c * 4 - r.kcal) < 40);
});
test('rythme : zones ordonnées, jamais sous les minimums', () => {
  for (const goal of ['perte', 'prise']) for (const sex of ['h', 'f']) for (const w of [45, 60, 80, 100, 150, 250])
    for (const activity of ['faible', 'moyen', 'actif', 'tres']) for (const level of ['debutant', 'intermediaire', 'avance']) {
      const p = { ...P, goal, sex, activity, level }, z = C.paceZones(p, w);
      assert.ok(z.lo > 0 && z.lo <= z.suggest + 1e-9 && z.suggest <= z.hi + 1e-9 && z.hi <= z.max && z.max < z.end, JSON.stringify([p, w, z]));
      assert.ok(C.computePlan({ ...p, pace: 5 }, w).kcal >= (sex === 'h' ? 1500 : 1200));
    }
});
test('rythme : appréciation', () => {
  const l = pace => C.paceLevel({ ...P, pace }, 100);
  assert.deepEqual([0.1, 0.5, 1.4].map(l), ['doux', 'bien', 'trop']);
});
test('poids conseillé', () => {
  const a = C.advice({ ...P, bf: 25 }, 100); // 75 kg de masse maigre
  assert.deepEqual([a.lo, a.hi], [87.5, 90.5]); assert.equal(a.suggest, 90); assert.equal(a.flag, null);
  const big = C.advice(P, 140); assert.equal(big.flag, 'palier'); assert.equal(big.suggest, 126);
  assert.equal(C.advice({ ...P, bf: 10 }, 75).flag, 'sec');
  const near = C.advice({ ...P, bf: 15 }, 80); assert.ok(near.suggest < 80 && near.suggest >= near.lo);
  const g = C.advice({ ...P, goal: 'prise' }, 70); assert.ok(g.lo > 70 && g.suggest >= g.lo && g.suggest <= g.hi);
  assert.equal(C.advice({ ...P, goal: 'prise', bf: 28 }, 90).flag, 'gras');
});
test('poids conseillé : toujours accepté par la validation', () => {
  for (const goal of ['perte', 'prise']) for (const sex of ['h', 'f']) for (const bf of [null, 12, 18, 24, 32, 45]) for (const w of [50, 65, 80, 100, 140]) {
    const p = { ...P, goal, sex, bf }, a = C.advice(p, w); if (a.suggest === null) continue;
    assert.deepEqual(C.validate({ ...p, target: a.suggest, pace: C.paceZones(p, w).suggest }, w), {}, JSON.stringify([goal, sex, bf, w, a]));
  }
});
test('recomposition', () => {
  const r = C.computePlan({ ...P, goal: 'recomp' }, 80);
  assert.ok(r.rate === 0 && r.weeks === null && r.kcal < r.tdee);
});
test('validation', () => {
  assert.deepEqual(C.validate(P, 100), {});
  assert.ok(C.validate({ ...P, age: 16 }, 100).age);
  assert.ok(C.validate({ ...P, age: NaN }, 100).age);
  assert.ok(C.validate({ ...P, bf: 80 }, 100).bf);
  assert.ok(C.validate({ ...P, target: 101 }, 100).target);
  assert.ok(C.validate({ ...P, target: 55 }, 100).target);
  assert.ok(C.validate({ ...P, bf: 20, target: 80 }, 100).target);
  assert.ok(C.validate({ ...P, pace: 1.4 }, 100).pace);
});
test('ancienne sauvegarde avec date : convertie en rythme', () => {
  const s = state(0.5), { pace, bf, ...old } = s.profile;
  const r = C.sanitize({ ...s, profile: { ...old, date: '2027-04-15' } });
  assert.equal(r.profile.pace, 0.55); assert.equal(r.profile.bf, null); assert.equal('date' in r.profile, false);
  assert.deepEqual(r.entries, s.entries);
});
test('moyenne 7 jours : trois pesées minimum', () => {
  assert.equal(C.avg7({ [T]: { w: 90 } }, T), null);
  assert.equal(C.avg7({ [T]: { w: 90 }, '2026-12-13': { w: 91 }, '2026-12-10': { w: 92 }, '2026-12-01': { w: 200 } }, T), 91);
});
test('bilan : dans le rythme, trop lent, trop rapide', () => {
  assert.equal(C.weekly(state(0.57), T).status, 'ok');
  const slow = C.weekly(state(0), T); assert.equal(slow.status, 'ajuster'); assert.ok(slow.delta < 0);
  const fast = C.weekly(state(1.5), T); assert.equal(fast.status, 'ajuster'); assert.ok(fast.delta > 0 && fast.delta <= 200);
});
test('bilan : pas d’ajustement sans données fiables', () => {
  assert.equal(C.weekly(state(0, { entries: {} }), T).reason, 'pesees');
  assert.equal(C.weekly(state(0, { planDate: C.addDays(T, -5) }), T).reason, 'recent');
  assert.equal(C.weekly(state(0, {}, 600), T).reason, 'ecart');
});
test('bilan avec le poids seul : plus prudent', () => {
  const noK = (perWeek, days = 21) => { const s = state(perWeek); s.entries = Object.fromEntries(Object.entries(s.entries).filter(([d]) => d >= C.addDays(T, -days)).map(([d, e]) => [d, { w: e.w, s: e.s }])); return s; };
  const slow = C.weekly(noK(0), T); assert.equal(slow.status, 'ajuster'); assert.equal(slow.delta, -100); assert.equal(slow.weightOnly, true);
  assert.equal(C.weekly(noK(0.55), T).status, 'ok');
  assert.equal(C.weekly(noK(0.3), T).status, 'ok'); // 0,25 kg d'écart : on attend
  assert.equal(C.weekly(state(0.3), T).status, 'ajuster'); // avec les repas notés, on ajuste déjà
  assert.equal(C.weekly(noK(0, 12), T).reason, 'calories'); // pas encore 3 semaines de pesées
  const half = state(0); for (const d of Object.keys(half.entries).slice(0, 3)) delete half.entries[d].k; // 3 jours non notés cette semaine
  assert.equal(C.weekly(half, T).weightOnly, true);
});
test('projection', () => {
  assert.ok(C.projection(state(0.57), T).date > T);
  assert.ok(C.projection(state(-0.5), T).away);
});
test('import : aller-retour, rejet et nettoyage', () => {
  const s = state(0.5);
  assert.deepEqual(C.sanitize(JSON.parse(JSON.stringify(s))).entries, s.entries);
  assert.equal(C.sanitize({}), null); assert.equal(C.sanitize(null), null);
  assert.equal(C.sanitize({ ...s, profile: { ...P, goal: '<img>' } }), null);
  assert.deepEqual(C.sanitize({ ...s, entries: { x: { w: 90 }, [T]: { w: '<b>', k: 2000 } } }).entries, { [T]: { k: 2000 } });
});

test('activité : reste dans les fourchettes FAO/OMS', () => {
  const b = 10 * 80 + 6.25 * 180 - 150 + 5, k = a => C.computePlan({ ...P, goal: 'recomp', activity: a }, 80).tdee / b;
  assert.ok(k('faible') >= 1.39 && k('moyen') < 1.69 && k('actif') >= 1.69 && k('tres') < 1.99);
});
test('macros : dans les fourchettes publiées, total cohérent', () => {
  for (const goal of ['perte', 'prise', 'recomp']) for (const sex of ['h', 'f']) for (const w of [50, 70, 90]) {
    const p = { ...P, goal, sex, pace: 0.3 }, m = C.computePlan(p, w), ref = C.refWeight(p, w);
    assert.ok(m.p / ref > 1.6 && m.p / ref < 2.2, 'p'); assert.ok(m.f / ref >= 0.5 && m.f / ref <= 1.5, 'f');
    assert.ok(m.f * 9 / m.kcal < 0.32 && m.f * 9 / m.kcal > 0.15, 'f%'); assert.ok(Math.abs(m.p * 4 + m.f * 9 + m.c * 4 - m.kcal) < 45);
  }
});
test('déficit : jamais plus de 750 kcal ni 1 % par semaine', () => {
  for (const w of [60, 90, 120, 180]) { const p = { ...P, activity: 'tres', pace: 5 }, r = C.computePlan(p, w); assert.ok(r.tdee - r.kcal <= 765 && -r.rate <= w * 0.01 + 1e-9); }
});
test('tour de taille : seuils NICE et évolution', () => {
  const at = (t, extra = {}) => C.waist({ profile: P, entries: { [T]: { t, w: 80 }, ...extra } }, T);
  assert.deepEqual([70, 89.9, 90, 107.9, 108].map(t => at(t).level), ['bas', 'ok', 'plus', 'plus', 'haut']);
  assert.equal(at(90).change, null);
  assert.equal(at(90, { [C.addDays(T, -10)]: { t: 95 } }).change, null);
  assert.equal(at(90, { [C.addDays(T, -28)]: { t: 93 } }).change, -3);
  assert.equal(C.waist({ profile: P, entries: { [T]: { t: 120, w: 130 } } }, T).level, 'imc');
  assert.equal(C.waist({ profile: P, entries: {} }, T), null);
});

const F = [...require('../app/foods.js'), ...C.EXTRA], IX = C.foodIndex(F), first = q => C.searchFoods(IX, q)[0]?.n;
test('table d’aliments : valeurs plausibles, courants présents', () => {
  const names = new Set(F.map(f => f[0]));
  for (const n of Object.keys(C.COMMON)) assert.ok(names.has(n), n);
  for (const n of Object.keys(C.COMMON)) for (const [l, g] of C.portions(n)) assert.ok(typeof l === 'string' && /^(\d|1\/)/.test(l) && g >= 5 && g <= 700, `${n} : ${l} ${g}`);
  assert.deepEqual(C.portions('Oeuf dur')[1], ['2 œufs', 110]); assert.deepEqual(C.portions('Inconnu'), []);
  for (const [n, k, p] of F) assert.ok(k >= 0 && k <= 900 && p >= 0 && p <= 100 && p * 4 <= k * 1.25 + 12, `${n} ${k} ${p}`);
});
const FE = [...require('../app/foods-en.js'), ...C.EXTRA_EN], IXE = C.foodIndex(FE, Object.keys(C.COMMON_EN)), firstE = q => C.searchFoods(IXE, q)[0]?.n;
test('table anglaise (USDA) : valeurs plausibles, courants présents, portions', () => {
  const names = new Set(FE.map(f => f[0]));
  assert.ok(FE.length > 7000);
  for (const n of Object.keys(C.COMMON_EN)) assert.ok(names.has(n), n);
  for (const [n, k, p] of FE) assert.ok(k >= 0 && k <= 902 && p >= 0 && p <= 100, `${n} ${k} ${p}`);
  for (const n of Object.keys(C.COMMON_EN)) for (const [l, g] of C.portions(n)) assert.ok(/^(\d|1\/)/.test(l) && g >= 5 && g <= 700, `${n} : ${l} ${g}`);
});
test('recherche en anglais : le bon aliment en premier', () => {
  for (const [q, n] of [['rice', 'Rice, white'], ['chicken breast', 'Chicken, broilers or fryers, breast, meat only, cooked'], ['eggs', 'Egg, whole'], ['banana', 'Bananas, raw'], ['ground beef', 'Beef, ground, 90%'], ['oats', 'Oats'], ['greek yogurt', 'Yogurt, Greek'], ['olive oil', 'Oil, olive']])
    assert.ok(firstE(q)?.startsWith(n), `${q} → ${firstE(q)}`);
});
test('recherche : le bon aliment en premier', () => {
  for (const [q, n] of [['riz', 'Riz blanc, cuit'], ['pâtes', 'Pâtes'], ['poulet', 'Poulet, filet sans peau grillé'], ['œufs', 'Oeuf'], ['steak haché', 'Boeuf, steak haché 5% MG cuit'], ['huile d’olive', 'Huile d'], ['pommes de terre', 'Pomme de terre, bouillie'], ['pomme', 'Pomme'], ['BANANES', 'Banane, chair']])
    assert.ok(first(q)?.startsWith(n), `${q} -> ${first(q)}`);
  assert.equal(C.searchFoods(IX, 'zzzz').length, 0); assert.equal(C.searchFoods(IX, '  ').length, 0);
});
test('totaux des aliments', () => {
  assert.deepEqual(C.foodTotal([{ n: 'a', g: 150, k: 155, p: 3.3 }, { n: 'b', g: null, k: 300, p: 20 }]), { k: 533, p: 25, c: 0, f: 0, nc: 2 });
  assert.deepEqual(C.foodTotal([]), { k: 0, p: 0, c: 0, f: 0, nc: 0 });
  assert.deepEqual(C.foodTotal([{ n: 'Riz', g: 200, k: 155, p: 3.3, c: 33.2, f: 0.7 }, { n: 'b', g: null, k: 300, p: 20, c: 10, f: 12 }]), { k: 610, p: 27, c: 76, f: 13, nc: 0 });
});
test('Open Food Facts : lecture, rejet et doute', () => {
  const h = (n, x = {}) => ({ product_name: 'Skyr', brands: ['xx:Marque'], nutriments: { 'energy-kcal_100g': 57, proteins_100g: 9.5, carbohydrates_100g: 3.6, fat_100g: 0.5, ...n }, ...x });
  assert.deepEqual(C.offItem(h()), { n: 'Skyr, Marque', k: 57, p: 9.5, c: 3.6, f: 0.5, g: null, doubt: false });
  assert.equal(C.offItem(h({ 'energy-kcal_100g': undefined, 'energy-kj_100g': 418.4 })).k, 100);
  assert.equal(C.offItem(h({ proteins_100g: undefined })), null);
  assert.equal(C.offItem(h({ 'energy-kcal_100g': 5000 })), null);
  assert.equal(C.offItem(h({ proteins_100g: 80 })), null);
  assert.equal(C.offItem(h({ 'energy-kcal_100g': 250 })).doubt, true);
  assert.equal(C.offItem({}), null); assert.equal(C.offItem(null), null);
});
test('import : aliments nettoyés, totaux recalculés', () => {
  const s = state(0.5); s.entries = { [T]: { k: 9999, p: 1, f: [{ n: 'Riz', g: 200, k: 155, p: 3.3 }, { n: 'x', g: -5, k: 1, p: 1 }, { n: 7 }, null] } };
  s.meals = [{ n: 'Matin', items: [{ n: 'Riz', g: 100, k: 155, p: 3.3 }] }, { n: 'vide', items: [] }, null]; s.recents = 'x';
  const r = C.sanitize(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(r.entries[T], { k: 310, p: 7, f: [{ n: 'Riz', g: 200, k: 155, p: 3.3 }] });
  assert.equal(r.meals.length, 1); assert.deepEqual(r.recents, []);
});
test('sauvegarde complète : aller-retour sans perte', () => {
  const s = state(0.5); s.recents = [{ n: 'Riz', g: 100, k: 155, p: 3.3 }]; s.meals = [{ n: 'Midi', items: s.recents }];
  s.entries[T] = { k: 688, p: 40, w: 95, t: 90, s: 8000, f: [{ n: 'Déjà noté', g: null, k: 300, p: 20 }, { n: 'Riz', g: 200, k: 155, p: 3.3 }, { n: 'Skyr', g: 150, k: 52, p: 8.9 }] };
  const r = C.sanitize(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(r.entries, s.entries); assert.deepEqual(r.meals, s.meals); assert.deepEqual(r.recents, s.recents);
});

test('masse grasse US Navy : formules publiées', () => {
  // homme : forme directe du rapport d'origine, en pouces
  for (const [t, c, h] of [[85, 38, 178], [95, 40, 180], [110, 42, 185]]) {
    const direct = 86.01 * Math.log10((t - c) / 2.54) - 70.041 * Math.log10(h / 2.54) + 36.76;
    assert.ok(Math.abs(C.bodyFat('h', h, { t, c }) - direct) < 0.8, `${C.bodyFat('h', h, { t, c })} ${direct}`);
  }
  // femme : densité arrondie citée par les National Academies
  const d = -0.35 * Math.log10(75 + 100 - 33) + 0.221 * Math.log10(165) + 1.296;
  assert.ok(Math.abs(C.bodyFat('f', 165, { t: 75, c: 33, h: 100 }) - (495 / d - 450)) < 0.6);
  assert.equal(C.bodyFat('h', 180, { t: 38, c: 40 }), null);
  assert.equal(C.bodyFat('f', 165, { t: 75, c: 33 }), null);
  assert.ok(C.bodyFat('h', 180, { t: 95, c: 40 }) > C.bodyFat('h', 180, { t: 90, c: 40 }));
});
test('masse grasse : cou récent repris, trop ancien refusé', () => {
  const st = n => ({ profile: P, entries: { [T]: { t: 95 }, [C.addDays(T, -n)]: { c: 40 } } });
  assert.equal(C.navy(st(20), T), C.bodyFat('h', 180, { t: 95, c: 40 }));
  assert.equal(C.navy(st(40), T), null); assert.equal(C.navy({ profile: P, entries: {} }, T), null);
});
test('repas : moment conservé, ancien total repris', () => {
  assert.equal(C.cleanItem({ n: 'a', g: 10, k: 1, p: 0, m: 2 }).m, 2);
  assert.equal('m' in C.cleanItem({ n: 'a', g: 10, k: 1, p: 0, m: 9 }), false);
  assert.deepEqual(C.dayFoods({ k: 300, p: 20 }), [{ n: 'Déjà noté', g: null, k: 300, p: 20 }]);
  assert.deepEqual(C.dayFoods({ w: 80 }), []); assert.deepEqual(C.dayFoods(undefined), []);
});

test('fusion de deux sauvegardes : rien ne se perd', () => {
  const base = d => ({ ...d, app: 'palier', v: 1, planDate: T, profile: P, plan: C.computePlan(P, 95) });
  const a = C.sanitize(base({ entries: { [T]: { w: 94 }, [C.addDays(T, -1)]: { s: 9000 } }, recents: [{ n: 'Oeuf dur', g: 110, k: 134, p: 13.5 }], meals: [] }));
  const b = C.sanitize(base({ entries: { [T]: { w: 96, t: 90 }, [C.addDays(T, -5)]: { w: 97 } }, recents: [{ n: 'Oeuf dur', g: 110, k: 134, p: 13.5 }, { n: 'Riz', g: 200, k: 130, p: 2.7 }], meals: [{ n: 'Midi', items: [{ n: 'Riz', g: 200, k: 130, p: 2.7 }] }] }));
  const m = C.merge(a, b);
  assert.deepEqual(m.entries[T], { w: 94, t: 90 });
  assert.equal(m.entries[C.addDays(T, -5)].w, 97); assert.equal(m.entries[C.addDays(T, -1)].s, 9000);
  assert.equal(m.recents.length, 2); assert.equal(m.meals.length, 1);
  assert.equal(C.merge(a, null), a); assert.deepEqual(C.sanitize(m), m);
});

test('objectifs du jour : couleurs', () => {
  assert.equal(C.goalStatus('s', 8500, 8000), 'top'); assert.equal(C.goalStatus('s', 6000, 8000), 'ok');
  assert.equal(C.goalStatus('s', 3000, 8000), 'bad'); assert.equal(C.goalStatus('s', 3000, 8000, true), 'wip');
  assert.equal(C.goalStatus('s', undefined, 8000), null); assert.equal(C.goalStatus('s', 0, 8000), null);
  assert.equal(C.goalStatus('z', 7.5), 'top'); assert.equal(C.goalStatus('z', 6.5), 'ok'); assert.equal(C.goalStatus('z', 5), 'bad'); assert.equal(C.goalStatus('z', 11), 'bad');
  assert.equal(C.goalStatus('k', 2400, 2440), 'top'); assert.equal(C.goalStatus('k', 2200, 2440), 'ok');
  assert.equal(C.goalStatus('k', 2900, 2440, true), 'bad'); assert.equal(C.goalStatus('k', 1200, 2440, true), 'wip'); assert.equal(C.goalStatus('k', 1200, 2440), 'bad');
  assert.equal(C.goalStatus('p', 180, 175), 'top'); assert.equal(C.goalStatus('p', 145, 175), 'ok'); assert.equal(C.goalStatus('p', 90, 175), 'bad');
});
test('millilitres : gardés, et boissons reconnues', () => {
  assert.equal(C.cleanItem({ n: 'Lait', g: 250, k: 46, p: 3.3, u: 'ml' }).u, 'ml');
  assert.equal('u' in C.cleanItem({ n: 'Riz', g: 250, k: 130, p: 2.7, u: 'kg' }), false);
  assert.ok(C.isDrink('Café, non sucré, prêt à boire')); assert.ok(C.isDrink('Lait demi-écrémé, UHT')); assert.ok(C.isDrink('Jus d\'orange, pur jus'));
  assert.ok(!C.isDrink('Riz blanc, cuit')); assert.ok(!C.isDrink('Café, poudre soluble')); assert.ok(!C.isDrink('Fromage blanc nature'));
  const s = C.sanitize({ app: 'palier', v: 1, planDate: T, profile: P, plan: C.computePlan(P, 95), entries: { [T]: { z: 7.5, s: 9000 }, [C.addDays(T, -1)]: { z: 30 } } });
  assert.equal(s.entries[T].z, 7.5); assert.equal(s.entries[C.addDays(T, -1)], undefined);
});

test('séances : nettoyage et dernière fois', () => {
  const x = C.cleanEx([{ n: '  Squat ', s: [[8, 60], [8.4, 62.604], [0, 50], [5, 900], 'x'] }, { n: '', s: [[5, 5]] }, { n: 'Dips', s: [] }]);
  assert.deepEqual(x, [{ n: 'Squat', s: [[8, 60], [8, 62.6]] }]);
  assert.equal(Math.round(C.cleanEx([{ n: 'Squat', s: [[5, 45 / 2.2046226]] }])[0].s[0][1] * 2.2046226 * 10) / 10, 45); // 45 lb
  const en = { '2026-12-01': { x: [{ n: 'Squat', s: [[5, 80]] }] }, '2026-12-03': { x: [{ n: 'squat', s: [[6, 82.5]] }] }, '2026-12-05': { x: [{ n: 'Squat', s: [[1, 100]] }] } };
  assert.deepEqual(C.lastEx(en, 'Squat', '2026-12-05'), { d: '2026-12-03', i: 0, s: [[6, 82.5]] });
  assert.equal(C.lastEx(en, 'Tractions', '2026-12-05'), null);
  // deux séances le même jour : la deuxième voit la première
  const e2 = { '2026-12-05': C.setSessions({ w: 90 }, [{ t: 'Push', x: [{ n: 'Squat', s: [[3, 110]] }] }, { t: '', x: [{ n: 'Squat', s: [[2, 115]] }] }]) };
  assert.deepEqual(e2['2026-12-05'], { w: 90, x: [{ n: 'Squat', s: [[3, 110]] }], xt: 'Push', x2: [{ x: [{ n: 'Squat', s: [[2, 115]] }] }] });
  assert.deepEqual(C.lastEx(e2, 'Squat', '2026-12-05', 1).s, [[3, 110]]);
  assert.deepEqual(C.lastEx(e2, 'Squat', '2026-12-06').s, [[2, 115]]);
  assert.equal(C.lastEx(e2, 'Squat', '2026-12-05'), null);
  assert.deepEqual(C.lastEx(e2, 'Squat', '2026-12-05', 99).s, [[2, 115]]);
  assert.deepEqual(C.setSessions({ w: 90, x: [], xt: 'Push' }, []), { w: 90 });
  // exercices perso et leurs muscles
  assert.deepEqual(C.cleanExo([{ n: ' Pompes  diamant ', p: ['tri', 'zz', 'tri'], s: ['pec', 'tri'] }, { n: 'pompes diamant', p: ['pec'] }, { n: 'Footing', m: 'c', p: ['qua'] }, { n: '' }]),
    [{ n: 'Pompes diamant', p: ['tri'], s: ['pec'] }, { n: 'Footing', m: 'c', p: [], s: [] }]);
  const S = exo => C.sanitize({ app: 'palier', v: 1, planDate: T, profile: P, plan: C.computePlan(P, 95), entries: { [T]: { w: 94 } }, exo });
  assert.deepEqual(C.merge(S([{ n: 'A', p: ['pec'] }]), S([{ n: 'a', p: ['dos'] }, { n: 'B' }])).exo?.map(o => o.n + o.p), ['Apec', 'B']);
  assert.equal(S([]).exo, undefined);
  // volume par muscle
  const VE = { '2026-12-01': { x: [{ n: 'Squat', s: [[5, 100], [5, 100]] }] }, '2026-12-08': { x: [{ n: 'Développé couché', s: [[8, 60], [8, 60], [8, 60]] }, { n: 'Course', m: 'c', s: [[30, 5]] }, { n: 'Truc', s: [[10, 0]] }], x2: [{ t: '', x: [{ n: 'Dips', s: [[10, 0]] }] }] } };
  const MU = { 'développé couché': { p: ['pec'], s: ['tri', 'epa'] }, dips: { p: ['pec', 'tri'], s: ['epa'] }, squat: { p: ['qua'], s: [] }, course: { p: [], s: [] } };
  assert.deepEqual(C.muscleVolume(VE, '2026-12-02', '2026-12-08', n => MU[n.toLowerCase()]), { v: { pec: 4, tri: 2.5, epa: 2 }, unknown: 1 });
  // durée et cardio
  assert.deepEqual(C.cleanEx([{ n: 'Gainage', m: 't', s: [[90, 0], [4000, 0], [45.4, 10]] }, { n: 'Course', m: 'c', s: [[30, 5.2], [0, 3], [700, 1]] }, { n: 'Dips', m: 'zz', s: [[150, 0]] }]),
    [{ n: 'Gainage', m: 't', s: [[90, 0], [45, 10]] }, { n: 'Course', m: 'c', s: [[30, 5.2]] }]);
  assert.equal(C.lastEx({ '2026-12-01': { x: [{ n: 'Gainage', m: 't', s: [[60, 0]] }] } }, 'gainage', '2026-12-02').m, 't');
  assert.deepEqual(C.cleanTpl([{ n: 'Core', ex: [{ n: 'Gainage', k: 3, m: 't' }, { n: 'Dips', k: 2, m: 'r' }] }]), [{ n: 'Core', ex: [{ n: 'Gainage', k: 3, m: 't' }, { n: 'Dips', k: 2 }] }]);
  const st = { app: 'palier', v: 1, profile: { goal: 'perte' }, plan: { p: 100 }, entries: { '2026-12-01': { x: [{ n: 'Gainage', m: 't', s: [[60, 0]] }] }, '2026-12-02': { x: [{ n: 'Gainage', m: 't', s: [[90, 0]] }] } } };
  assert.equal(C.badges(st, '2026-12-02').find(b => b.k === 'records').n, 0); // pas de record « force » sur une durée
});

test('plusieurs séances par jour et séances types', () => {
  const T = C.iso(new Date()), P = { goal: 'perte', sex: 'h', age: 30, height: 180, bf: null, activity: 'moyen', level: 'intermediaire', target: 88, pace: 0.5 };
  const base = { app: 'palier', v: 1, planDate: T, profile: P, plan: C.computePlan(P, 95), recents: [], meals: [] };
  const two = { x: [{ n: 'Squat', s: [[5, 100]] }], xt: 'Jambes', x2: [{ t: 'Pull', x: [{ n: 'Tractions', s: [[8, 0]] }] }, { t: 'vide', x: [] }, 'x'] };
  const a = C.sanitize({ ...base, entries: { [T]: two }, tpl: [{ n: ' Push ', ex: [{ n: 'Dips', k: 4 }, { n: '', k: 2 }, { n: 'Pompes', k: 99 }] }, { n: 'push', ex: [{ n: 'x', k: 1 }] }, { n: 'Vide', ex: [] }] });
  assert.deepEqual(a.entries[T].x2, [{ t: 'Pull', x: [{ n: 'Tractions', s: [[8, 0]] }] }]);
  assert.deepEqual(a.tpl, [{ n: 'Push', ex: [{ n: 'Dips', k: 4 }, { n: 'Pompes', k: 3 }] }]);
  assert.deepEqual(C.sanitize(JSON.parse(JSON.stringify(a))), a);
  assert.equal('tpl' in C.sanitize(base), false); // jamais créées : on les déduira de l'historique
  // une deuxième séance seule (sans première) devient la première
  assert.deepEqual(C.sanitize({ ...base, entries: { [T]: { x: [], x2: [{ t: 'Pull', x: [{ n: 'Dips', s: [[5, 0]] }] }] } } }).entries[T], { x: [{ n: 'Dips', s: [[5, 0]] }], xt: 'Pull' });
  // fusion : les séances d'un jour viennent d'un seul appareil, les séances types s'additionnent
  const b = C.sanitize({ ...base, entries: { [T]: { w: 94, x: [{ n: 'Dips', s: [[9, 0]] }] } }, tpl: [{ n: 'Jambes', ex: [{ n: 'Squat', k: 3 }] }] });
  const m = C.merge(b, a);
  assert.deepEqual(m.entries[T], { w: 94, x: [{ n: 'Dips', s: [[9, 0]] }] });
  assert.deepEqual(m.tpl.map(t => t.n), ['Jambes', 'Push']);
  assert.equal(C.merge(a, b).entries[T].x2.length, 1);
  // badges et amis : chaque séance compte
  assert.equal(C.friendStats(a, T).sessions, 2);
});

test('séances gardées par sanitize et merge', () => {
  const T = C.iso(new Date()), P = { goal: 'perte', sex: 'h', age: 30, height: 180, bf: null, activity: 'moyen', level: 'intermediaire', target: 88, pace: 0.5 };
  const base = { app: 'palier', v: 1, planDate: T, profile: P, plan: C.computePlan(P, 95), recents: [], meals: [] };
  const a = C.sanitize({ ...base, entries: { [T]: { w: 95, x: [{ n: 'Squat', s: [[5, 100]] }] } } });
  assert.deepEqual(a.entries[T].x, [{ n: 'Squat', s: [[5, 100]] }]);
  const b = C.sanitize({ ...base, entries: { [C.addDays(T, -2)]: { x: [{ n: 'Dips', s: [[10, 0]] }] } } });
  const m = C.merge(a, b); assert.equal(m.entries[T].x[0].n, 'Squat'); assert.equal(m.entries[C.addDays(T, -2)].x[0].s[0][1], 0);
});

test('badges et stats des amis', () => {
  const T = '2026-12-16', P = { goal: 'perte', sex: 'h', age: 30, height: 180, bf: null, activity: 'moyen', level: 'intermediaire', target: 88, pace: 0.5 }, pl = C.computePlan(P, 95);
  const en = {};
  for (let i = 0; i < 9; i++) en[C.addDays(T, -i)] = { w: 95 - (8 - i) * 0.4 + 3, s: i === 2 ? 12000 : 6000, p: pl.p };
  en[C.addDays(T, -3)].x = [{ n: 'Squat', s: [[5, 80]] }]; en[C.addDays(T, -1)].x = [{ n: 'squat', s: [[5, 85]] }];
  const st = { entries: en, plan: pl, profile: P };
  const b = Object.fromEntries(C.badges(st, T).map(x => [x.id, x]));
  assert.ok(b.pesee1.ok && b.serie7.ok && !b.serie30.ok); assert.equal(b.serie30.n, 9);
  assert.ok(b.pas10k.ok && b.seance1.ok && b.record1.ok && b.prot7.ok); assert.equal(b.seance10.n, 2);
  assert.equal(C.monday('2026-12-16'), '2026-12-14'); assert.equal(C.monday('2026-12-14'), '2026-12-14'); assert.equal(C.monday('2026-12-20'), '2026-12-14');
  const f = C.friendStats(st, T);
  assert.deepEqual({ ...f, nb: 0 }, { wk: '2026-12-14', day: T, today: 6000, steps: 24000, sessions: 1, prot: 3, weigh: 3, streak: 9, nb: 0 });
  assert.ok(!('w' in f)); assert.equal(C.badges({ ...st, profile: { ...P, goal: 'recomp' } }, T).some(x => x.k === 'kg'), false);
});

test('glucides et lipides des aliments', () => {
  assert.deepEqual(C.cleanItem({ n: 'Riz', g: 150, k: 155, p: 3.3, c: 33.2, f: 0.7 }), { n: 'Riz', g: 150, k: 155, p: 3.3, c: 33.2, f: 0.7 });
  assert.equal('c' in C.cleanItem({ n: 'Riz', g: 150, k: 155, p: 3.3 }), false); // ancien aliment : accepté sans
  assert.equal(C.cleanItem({ n: 'Riz', g: 150, k: 155, p: 3.3, c: 140 }), null); // plus de 100 g pour 100 g
  assert.equal(C.cleanItem({ n: 'Riz', g: 150, k: 155, p: 3.3, f: -1 }), null);
  assert.equal(C.cleanItem({ n: 'Repas', g: null, k: 800, p: 40, c: 300, f: 30 }).c, 300); // total
  const riz = C.foodIndex(F).find(x => x.n === 'Riz blanc, cuit, sans sel ajouté');
  assert.deepEqual([riz.k, riz.p, riz.c, riz.f], [155, 3.3, 33.2, 0.7]);
  assert.ok(F.filter(r => r[3] != null && r[4] != null).length > 3250);
  const s = state(0.5); s.entries = { [T]: { c: 38, f: [{ n: 'Riz', g: 200, k: 155, p: 3.3, c: 33.2, f: 0.7 }] } };
  const e = C.sanitize(s).entries[T];
  assert.equal(e.c, 38); assert.equal(e.k, 310); // le tour de cou n'est pas écrasé par les glucides
});
test('activité : quotidien et sports', () => {
  const p = { sex: 'h', age: 21, height: 177, activity: 'actif' };
  assert.equal(C.pal(p, 102), 1.7); // ancien profil : inchangé
  assert.equal(C.pal({ ...p, daily: 'assis', sports: [] }, 102), 1.4);
  const m = C.pal({ ...p, daily: 'assis', sports: [{ s: 'muscu', n: 4, d: 60 }] }, 102);
  assert.ok(m > 1.48 && m < 1.52, m); // 3,5 MET nets x 102 kg x 4 h / 7 j au-dessus de 1,4
  assert.equal(C.pal({ ...p, daily: 'physique', sports: [{ s: 'course', n: 14, d: 300 }] }, 102), 2.4); // plafond
  assert.deepEqual(C.cleanSports([{ s: 'course', n: 3, d: 45, x: 1 }, { s: 'course', n: 2, d: 30 }, { s: 'golf', n: 1, d: 60 }, { s: 'velo', n: 0, d: 60 }, null]), [{ s: 'course', n: 3, d: 45 }]);
  assert.equal(C.actOf({ ...p, daily: 'assis', sports: [] }, 102), 'faible');
  const s = state(0.5); Object.assign(s.profile, { daily: 'debout', sports: [{ s: 'foot', n: 2, d: 90 }, { s: 'x' }] });
  assert.deepEqual(C.sanitize(s).profile.sports, [{ s: 'foot', n: 2, d: 90 }]);
  assert.equal(C.sanitize(s).profile.daily, 'debout');
  const o = state(0.5); delete o.profile.daily; assert.equal('daily' in C.sanitize(o).profile, false);
});
test('badge de Noël', () => {
  const P = { goal: 'perte', sex: 'h', age: 30, height: 180, bf: null, activity: 'moyen', level: 'intermediaire', target: 88, pace: 0.5 }, pl = C.computePlan(P, 95);
  const b = en => C.badges({ entries: en, plan: pl, profile: P }, '2026-12-31').find(x => x.id === 'noel').ok;
  assert.equal(b({ '2026-12-25': { s: 10400 } }), true);
  assert.equal(b({ '2026-12-25': { s: 9000 }, '2026-12-24': { s: 15000 } }), false);
  assert.equal(b({ '2025-12-25': { s: 12000 } }), true); // une année précédente compte aussi
});
test('recettes maison', () => {
  const r = C.cleanRecipe({ n: '  Pâtes   bolo ', g: 1200, s: 4, items: [{ n: 'Pâtes', g: 400, k: 350, p: 12, c: 70, f: 2, m: 1 }, { n: 'Boeuf haché 5%', g: 500, k: 125, p: 21, c: 0, f: 5 }, { n: 'Sauce tomate', g: 300, k: 40, p: 1.5 }] });
  assert.deepEqual(Object.keys(r), ['n', 'g', 's', 'items']); assert.equal(r.n, 'Pâtes bolo'); assert.equal(r.items[0].m, undefined);
  const f = C.recipeFood(r); // 1400 + 625 + 120 = 2145 kcal pour 1 200 g
  assert.equal(f.k, 179); assert.equal(f.p, 13.2); // total des protéines arrondi au gramme : 158 g assert.equal(f.g, 300); assert.equal(f.c, undefined); // sauce sans glucides connus
  assert.equal(C.recipeFood({ ...r, items: r.items.slice(0, 2) }).c, 23.3);
  assert.equal(C.recipeFood({ ...r, s: undefined }).g, null);
  assert.equal(C.recipeFood({ ...r, g: 100 }), null); // 2 145 kcal dans 100 g : impossible
  assert.equal(C.cleanRecipe({ n: 'Vide', g: 500, items: [] }), null);
  assert.equal(C.cleanRecipe({ n: 'Sans poids', items: r.items }), null);
  assert.equal(C.cleanRecipe({ ...r, s: 0 }).s, undefined);
  const st = { v: 1, app: 'palier', profile: { goal: 'recomp', sex: 'h', age: 30, height: 180, activity: 'moyen', level: 'debutant' }, planDate: '2026-12-01', plan: { kcal: 2500, rate: 0, p: 150, f: 70, c: 300, steps: 8000, tdee: 2600 }, entries: {} };
  const a = C.sanitize({ ...st, recipes: [r, { n: 'x' }] }), b = C.sanitize({ ...st, recipes: [{ ...r, n: 'PÂTES BOLO' }, { ...r, n: 'Chili' }] });
  assert.equal(a.recipes.length, 1); assert.deepEqual(C.merge(a, b).recipes.map(x => x.n), ['Pâtes bolo', 'Chili']);
  assert.deepEqual(C.sanitize(st).recipes, []);
});

test('liste d’exercices : noms uniques, muscles connus', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../app/js/seances.js'), 'utf8');
  const L = new Function(src.match(/const EXO_LIST = `[^`]+`[^\n]+/)[0] + '; return EXO_LIST;')();
  assert.ok(L.length >= 90);
  const seen = new Map();
  for (const o of L) {
    assert.ok(['r', 't', 'c'].includes(o.m), o.fr);
    assert.ok(o.m === 'c' ? !o.p.length && !o.s.length : o.p.length > 0, 'muscles de ' + o.fr);
    for (const k of [...o.p, ...o.s]) assert.ok(C.MUSCLES.includes(k), o.fr + ' : ' + k);
    assert.ok(!o.s.some(k => o.p.includes(k)), o.fr);
    for (const n of new Set([C.norm(o.fr), C.norm(o.en)])) { assert.ok(!seen.has(n), 'doublon : ' + n + ' / ' + seen.get(n)); seen.set(n, o.fr); }
  }
  // les noms proposés avant la liste restent reconnus
  for (const n of ['Développé couché', 'Développé incliné haltères', 'Tirage vertical', 'Curl biceps', 'Extension triceps poulie', 'Mollets debout', 'Gainage', 'Course', 'Rameur', 'Marche inclinée', 'Plank', 'Running', 'Rowing machine']) assert.ok(seen.has(C.norm(n)), n);
});

test('cuillères pour les huiles, sucres, sauces froides, aussi en marque', () => {
  const g = (n, l) => C.portions(n).find(p => p[0] === l)?.[1];
  assert.equal(g("Huile d'olive, Puget", '1 c. à soupe'), 14);
  assert.equal(g('Huile de colza', '1 c. à café'), 5);
  assert.equal(C.portions('Sucre blanc')[0][0], '1 c. à café'); // le sucre se compte à la petite cuillère
  assert.equal(g('Miel', '1 c. à soupe'), 20); // portions déjà prévues : gardées telles quelles
  assert.equal(g('Nutella, Ferrero', '1 c. à soupe'), 16);
  assert.equal(g('Ketchup, Heinz', '1 c. à soupe'), 15);
  assert.equal(C.portions('Beurre à 80% MG minimum, doux')[0][0], '1 noisette'); // la noisette reste la première
  assert.ok(g('Beurre à 80% MG minimum, doux', '1 c. à café'));
  for (const n of ['Sauce bolognaise, Panzani', 'Sauce tomate aux olives, préemballée', 'Sauce au poivre, chaude, préemballée', 'Crème dessert au chocolat, rayon frais', 'Sugar-apples, (sweetsop), raw', 'Mustard greens, raw', 'Skyr nature, Danone', 'Sardine à l’huile'])
    assert.ok(!C.spoony(n), n);
});

test('aliments très cherchés : skyr, whey, coca, nutella, tacos', () => {
  assert.equal(first('skyr'), 'Skyr nature'); assert.equal(first('whey'), 'Protéine en poudre (whey)');
  assert.equal(first('coca'), 'Cola, sucré'); assert.equal(first('coca zero'), 'Cola, sans sucres ajoutés, avec édulcorants');
  assert.equal(first('nutella'), 'Pâte à tartiner chocolat et noisette'); assert.match(first('tacos'), /^Tacos français/);
  assert.equal(firstE('skyr'), 'Yogurt, skyr (Icelandic), plain, nonfat'); assert.equal(firstE('nutella'), 'Chocolate-flavored hazelnut spread');
  assert.equal(firstE('coke'), 'Beverages, carbonated, cola, regular'); assert.equal(firstE('tacos'), 'Taco, beef, hard shell'); assert.equal(firstE('diet coke'), 'Beverages, carbonated, cola, zero sugar (diet)');
  assert.ok(C.isDrink('Cola, sucré') && !C.isDrink('Protéine en poudre (whey)'));
});

test('stats : dépense réelle, mois, régularité, records, tableur', () => {
  // 28 jours à 2 000 kcal en perdant 0,5 kg par semaine : dépense ≈ 2 000 + 0,5 × 7 700 / 7 = 2 550
  const entries = {};
  for (let i = 1; i <= 28; i++) entries[C.addDays(T, -i)] = { w: 90 + 0.5 * i / 7, k: 2000, p: 150, s: 9000 };
  const st = { profile: P, plan: C.computePlan(P, 90), entries };
  const R = C.realTdee(st, T);
  assert.ok(R.ok && R.kcal === 2550 && Math.abs(R.perWeek + 0.5) < 1e-9, JSON.stringify(R));
  // Pas assez de repas notés : pas de chiffre
  for (let i = 1; i <= 10; i++) delete entries[C.addDays(T, -i)].k;
  assert.equal(C.realTdee(st, T).ok, false); assert.equal(C.realTdee(st, T).n, 18);
  // Séances : records et volume
  entries[C.addDays(T, -3)].x = [{ n: 'Squat', s: [[5, 100], [5, 100]] }, { n: 'Gainage', m: 't', s: [[60, 0]] }];
  entries[C.addDays(T, -10)].x = [{ n: 'Squat', s: [[8, 90]] }, { n: 'Tractions', s: [[10, 0]] }];
  entries[C.addDays(T, -10)].xt = 'Jambes';
  const rec = C.records(st, T);
  assert.deepEqual(rec.map(r => [r.n, r.r, r.k]), [['Squat', 5, 100]]); // 5 × 100 (≈ 117) bat 8 × 90 (≈ 114) ; poids du corps ignoré
  const M = C.months(st, T), G = C.regularity(st, T);
  assert.equal(M.reduce((a, m) => a + m.ses, 0), 2); assert.equal(M.reduce((a, m) => a + m.vol, 0), 1000 + 720 + 0);
  assert.equal(G.w, 28); assert.equal(G.k, 18); assert.equal(G.ses, 2);
  // Tableur à la française : point-virgule, virgule décimale, une ligne par jour noté
  entries[C.addDays(T, -2)].f = [{ n: 'Riz', g: 200, k: 130, p: 2.7, c: 28, f: 0.3 }];
  const out = C.csv(st, T, { sep: ';', dec: ',', head: ['Date', 'Poids'], w: k => k, l: c => c }), L = out.trim().split('\r\n');
  assert.ok(out.startsWith('﻿Date;Poids')); assert.equal(L.length, 29);
  const d10 = L.find(l => l.startsWith(C.addDays(T, -10))).split(';');
  assert.equal(d10[1], '90,7'); assert.equal(d10[10], 'Jambes'); assert.equal(d10[11], '2'); assert.equal(d10[12], '720');
  const d2 = L.find(l => l.startsWith(C.addDays(T, -2))).split(';'); assert.equal(d2[4], '56'); assert.equal(d2[5], '1');
});

test('saisie rapide : chaque nom de l’IA retrouve le bon aliment', () => {
  const M = (q, k) => C.matchFood(IX, q, k ? { k } : null)[0]?.n || '';
  const cases = [
    ['blanc de poulet grillé', 165, /^Poulet, filet sans peau grillé/], ['200 grammes de poulet', 165, /^Poulet, filet/], ['poulet 200g', 165, /^Poulet, filet/],
    ['blanc de poulet cuit', 165, /^Poulet, filet sans peau grillé/], ['poulet cuit', 190, /^Poulet/], ['escalope de dinde', 110, /^Dinde, escalope/],
    ['boeuf steak haché 5% cuit', 155, /^Boeuf, steak haché 5% MG cuit/], ['riz blanc cuit', 130, /^Riz blanc, cuit/], ['pâtes cuites', 150, /^Pâtes .*cuites/],
    ['oeuf brouillé', 150, /^Oeuf brouillé/], ['2 oeufs', 150, /^Oeuf/], ['pain complet', 240, /^Pain complet/], ['fromage blanc 0%', 45, /^Fromage blanc, nature, 0% MG/],
    ['crème fraîche', 300, /^Crème 30% MG/], ['chips', 540, /^Chips de pommes de terre/], ['frites', 300, /^Frites/], ['fromage', 350, /^Fromage \(aliment moyen\)/],
    ['café au lait', 45, /^Café au lait/], ['café', 2, /^Café.*prêt à boire/], ['granola', 450, /^Muesli croustillant/], ['porridge', 70, /^Flocons d'avoine bouillis/],
    ['saumon cuit', 200, /^Saumon, cuit/], ['huile d\'olive', 900, /^Huile d'olive/], ['jus d\'orange', 45, /^Jus d'orange/], ['banane', 90, /^Banane, chair/],
    ['pomme de terre cuite', 85, /^Pomme de terre/], ['lentilles cuites', 115, /^Lentille/], ['coca', 42, /^Cola, sucré/], ['skyr', 60, /^Skyr/], ['whey', 380, /whey/]
  ];
  const bad = cases.filter(([q, k, r]) => !r.test(M(q, k))).map(([q, k]) => `${q} → ${M(q, k) || 'rien'}`);
  assert.deepEqual(bad, []);
  // Abats seulement si demandés ; une poudre à 400 kcal n'est jamais crédible pour une boisson à 45
  assert.ok(!/^(Foie|Coeur|Gésier)/.test(M('poulet cuit', 190))); assert.match(M('foie de poulet cuit', 160), /^Foie, poulet/);
  assert.equal(C.plausible({ k: 416 }, { k: 45 }), false); assert.equal(C.plausible({ k: 22 }, { k: 45 }), true); assert.equal(C.plausible({ k: 416 }, null), true);
  assert.equal(C.matchFood(IX, 'poke bowl', { k: 150 }).length, 0);
});

test('jours d’entraînement : plus de glucides les jours de séance, même moyenne sur la semaine', () => {
  const s = state(-0.5), pl = s.plan, mon = C.monday(T); // T est un lundi
  assert.deepEqual(C.dayPlan(s, T), { ...pl, day: null }, 'sans jours choisis : le plan tel quel');
  const st = { ...s, tdays: [0, 2, 4] }, week = [0, 1, 2, 3, 4, 5, 6].map(i => C.dayPlan({ ...st, entries: {} }, C.addDays(mon, i)));
  assert.deepEqual(week.map(d => d.day), ['train', 'rest', 'train', 'rest', 'train', 'rest', 'rest']);
  const avg = week.reduce((a, d) => a + d.kcal, 0) / 7;
  assert.ok(Math.abs(avg - pl.kcal) <= 15, `moyenne ${avg} pour ${pl.kcal}`);
  assert.ok(week[0].kcal > pl.kcal && week[1].kcal < pl.kcal && week[0].kcal - week[1].kcal <= 400, 'écart limité à 400 kcal');
  assert.ok(week.every(d => d.p === pl.p && d.f === pl.f && d.c - pl.c === (d.kcal - pl.kcal) / 4), 'seuls les glucides bougent');
  // Une séance notée un mardi en fait un jour d'entraînement
  const tue = C.addDays(mon, 1);
  assert.equal(C.dayPlan({ ...st, entries: { [tue]: { x: [{ n: 'Squat', m: 'kg', s: [[5, 100]] }] } } }, tue).day, 'train');
  // Jamais sous le plancher : plan à 1 500 kcal pour un homme
  const low = { ...st, plan: { ...pl, kcal: 1500, c: 120 } };
  assert.equal(C.dayPlan(low, tue).kcal, 1500);
  // Tous les jours cochés : pas de différence
  assert.equal(C.dayPlan({ ...st, tdays: [0, 1, 2, 3, 4, 5, 6] }, T).day, null);
  // Sauvegarde : jours gardés et nettoyés
  assert.deepEqual(C.sanitize({ ...st, tdays: [4, 0, 9, 'x', 2, 2] }).tdays, [0, 2, 4]);
});
test('semaine légère : après 6 semaines d’affilée, puis on recommence', () => {
  const days = n => Array.from({ length: n }, (_, i) => C.addDays('2026-01-05', i * 2)); // une séance tous les 2 jours
  const D = days(60);
  assert.equal(C.lightWeek(D, '2026-02-15'), null); // jour 41 : pas encore
  assert.deepEqual(C.lightWeek(D, '2026-02-16'), { end: '2026-02-22' }); // jours 42 à 48
  assert.equal(C.lightWeek(D, '2026-02-23'), null); // nouveau cycle
  assert.equal(C.lightWeek([], '2026-02-16'), null);
  assert.equal(C.lightWeek(['2026-01-05'], '2026-02-16'), null); // plus de 10 jours sans séance
  // une pause de 2 semaines remet le compteur à zéro
  const P2 = [...days(10), ...Array.from({ length: 30 }, (_, i) => C.addDays('2026-02-10', i * 2))];
  assert.equal(C.lightWeek(P2, '2026-03-20'), null);
  assert.ok(C.lightWeek(P2, '2026-03-24'));
});
