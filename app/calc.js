/* Calculs de l'app : aucune dépendance, aucun accès à l'écran ni au stockage. */
const Calc = (() => {
  const KCAL_PER_KG = 7700;
  const ACTIVITY = { faible: 1.4, moyen: 1.55, actif: 1.7, tres: 1.9 }; // FAO/OMS : léger 1,40-1,69, modéré 1,70-1,99
  const GAIN_CAP = { debutant: 0.005, intermediaire: 0.005, avance: 0.0025 }; // part du poids par semaine, Iraki 2019 : 0,25-0,5 %, bas de la fourchette si avancé
  const LOSS_CAP = 0.01; // Helms 2014 : 0,5-1 % par semaine
  const MAX_DEFICIT = 0.25; // part de la dépense estimée (choix prudent de l'app)
  const MAX_DEFICIT_KCAL = 750; // AHA/ACC/TOS 2013 : 500 à 750 kcal par jour
  const CALC_VERSION = 2;
  const FLOOR = { h: 1500, f: 1200 }; // bas des fourchettes AHA/ACC/TOS 2013

  const round = (n, step) => Math.round(n / step) * step;
  const r1 = n => Math.round(n * 10) / 10;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const toUTC = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const addDays = (s, n) => new Date(toUTC(s) + n * 864e5).toISOString().slice(0, 10);
  const diffDays = (a, b) => Math.round((toUTC(b) - toUTC(a)) / 864e5);
  /* Semaine légère : après 6 semaines d'entraînement d'affilée, une semaine plus légère pour récupérer, puis on recommence.
     dates : jours de séance (triés). Une pause de plus de 10 jours remet le compteur à zéro. */
  const lightWeek = (dates, t) => {
    const D = dates.filter(d => d <= t); if (!D.length || diffDays(D.at(-1), t) > 10) return null;
    let start = D[0]; for (let k = 1; k < D.length; k++) if (diffDays(D[k - 1], D[k]) > 10) start = D[k];
    const day = diffDays(start, t) % 49; return day >= 42 ? { end: addDays(t, 48 - day) } : null;
  };
  const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(toUTC(s)) && addDays(s, 0) === s;
  const bmi = (kg, cm) => kg / (cm / 100) ** 2;
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  /* Valeurs d'un champ (w, k, p, s) sur `days` jours finissant à `end` inclus. */
  function values(entries, end, field, days = 7) {
    const out = [];
    for (let i = days - 1; i >= 0; i--) {
      const v = entries[addDays(end, -i)]?.[field];
      if (Number.isFinite(v)) out.push(v);
    }
    return out;
  }
  /* Moyenne du poids sur 7 jours ; null s'il y a moins de `min` pesées. */
  function avg7(entries, end, min = 3) {
    const v = values(entries, end, 'w');
    return v.length >= min ? mean(v) : null;
  }
  function lastWeight(entries, until) {
    const d = Object.keys(entries).filter(x => x <= until && Number.isFinite(entries[x].w)).sort().pop();
    return d ? entries[d].w : null;
  }

  const fr = (n, d = 1) => n.toFixed(d).replace('.', ',');
  /* Activité en deux parties : le quotidien (niveau d'activité physique hors sport, FAO/OMS/UNU 2004 : sédentaire 1,40-1,69)
     plus le sport, en MET (Compendium of Physical Activities, Herrmann et al., 2024). Dépense du sport au-dessus du repos :
     (MET - 1) x kg x heures, répartie sur la semaine. Les anciens profils gardent leur niveau d'activité unique. */
  const DAILY = { assis: 1.4, debout: 1.55, physique: 1.75 };
  const SPORT_MET = { muscu: 4.5, course: 9, velo: 7, natation: 7, foot: 7, collectif: 6.5, combat: 7.5, raquette: 6.5, fitness: 7, danse: 5.5, autre: 6 };
  const bmr = (p, w) => 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === 'h' ? 5 : -161);
  function cleanSports(a) {
    if (!Array.isArray(a)) return [];
    const seen = new Set();
    return a.filter(x => x && Object.hasOwn(SPORT_MET, x.s) && !seen.has(x.s) && seen.add(x.s) && Number.isInteger(x.n) && x.n >= 1 && x.n <= 14 && Number.isInteger(x.d) && x.d >= 10 && x.d <= 300)
      .slice(0, 10).map(({ s, n, d }) => ({ s, n, d }));
  }
  function pal(p, w) {
    if (!Object.hasOwn(DAILY, p.daily)) return ACTIVITY[p.activity];
    const sport = cleanSports(p.sports).reduce((a, x) => a + (SPORT_MET[x.s] - 1) * w * x.n * x.d / 60, 0) / 7;
    return Math.min(2.4, DAILY[p.daily] + sport / bmr(p, w));
  }
  // Ancienne case d'activité la plus proche (gardée pour la compatibilité des sauvegardes).
  const actOf = (p, w) => { const v = pal(p, w); return Object.entries(ACTIVITY).reduce((b, x) => Math.abs(x[1] - v) < Math.abs(b[1] - v) ? x : b)[0]; };
  // Mifflin-St Jeor x activité
  const expend = (p, w) => bmr(p, w) * pal(p, w);
  const leanMin = (p, w) => Math.ceil(w * (1 - p.bf / 100) / (1 - (p.sex === 'h' ? 0.08 : 0.16)) * 10) / 10;

  /* Fourchette de poids conseillée. Avec la masse grasse : à masse maigre constante. Sinon : d'après la taille. */
  function advice(p, w) {
    const h2 = (p.height / 100) ** 2, lvl = ['debutant', 'intermediaire', 'avance'].indexOf(p.level), man = p.sex === 'h';
    const half = n => Math.round(n * 2) / 2;
    let lo, hi, flag = null;
    if (p.goal === 'prise') {
      const [a, b] = [[0.04, 0.08], [0.03, 0.06], [0.02, 0.04]][lvl];
      lo = w * (1 + a); hi = w * (1 + b);
      if (p.bf ? p.bf > (man ? 25 : 32) : w / h2 >= 30) flag = 'gras';
      return { lo: half(lo), hi: half(hi), suggest: half((lo + hi) / 2), flag };
    }
    if (p.bf) {
      const lean = w * (1 - p.bf / 100), [a, b] = man ? [0.14, 0.17] : [0.21, 0.24];
      lo = lean / (1 - a); hi = lean / (1 - b);
    } else { lo = (man ? 22 : 20.5) * h2 + lvl * h2; hi = (man ? 25 : 24) * h2 + lvl * h2; }
    lo = Math.ceil(Math.max(lo, 18.5 * h2) * 2) / 2; hi = half(Math.min(hi, w));
    if (hi <= lo) return { lo: null, hi: null, suggest: null, flag: 'sec' };
    const first = w * 0.9; // un palier à la fois : 10 % du poids au maximum
    if (first > hi) flag = 'palier';
    return { lo, hi, suggest: Math.min(Math.max(lo, half(Math.max((lo + hi) / 2, first))), r1(w - 0.5)), flag };
  }

  /* Repères de rythme en kg par semaine : zone conseillée, maximum accepté, bout du curseur. */
  function paceZones(p, w) {
    const down = n => Math.floor(n * 20 + 1e-9) / 20;
    let lo, hi, max, end;
    if (p.goal === 'prise') { const c = GAIN_CAP[p.level] * w; lo = c / 2; hi = c; max = c * 1.5; end = c * 2.5; }
    else {
      const t = expend(p, w), room = Math.min(t * MAX_DEFICIT, MAX_DEFICIT_KCAL, t - FLOOR[p.sex]) * 7 / KCAL_PER_KG;
      max = Math.min(LOSS_CAP * w, room); hi = Math.min(0.0075 * w, max); lo = Math.min(0.005 * w, hi * 0.7); end = 0.015 * w;
    }
    max = Math.max(0.1, down(max)); hi = Math.min(max, Math.max(0.1, down(hi))); lo = Math.min(hi, Math.max(0.05, down(lo)));
    return { lo, hi, max, end: Math.max(max + 0.1, down(end)), suggest: Math.max(0.05, Math.round((lo + hi) / 2 * 20) / 20) };
  }
  function paceLevel(p, w) {
    const z = paceZones(p, w), v = p.pace + 1e-9;
    return v < z.lo ? 'doux' : p.pace <= z.hi + 1e-9 ? 'bien' : p.pace <= z.max + 1e-9 ? 'rapide' : 'trop';
  }

  /* Renvoie { champ: message } ; vide si tout est bon. */
  function validate(p, weight) {
    const e = {};
    const within = (v, a, b) => Number.isFinite(v) && v >= a && v <= b;
    if (!within(p.age, 18, 90)) e.age = 'Entre un âge de 18 à 90 ans.';
    if (!within(p.height, 130, 220)) e.height = ['Entre une taille de {h1} à {h2}.', { h1: 130, h2: 220 }];
    if (!within(weight, 35, 300)) e.weight = ['Entre un poids de {w1} à {w2}.', { w1: 35, w2: 300 }];
    if (p.bf != null && !within(p.bf, 4, 60)) e.bf = 'Entre un pourcentage de 4 à 60, ou coche « Je ne sais pas ».';
    if (Object.keys(e).length) return e;
    if (p.goal === 'recomp') return e;
    if (!within(p.target, 35, 300)) e.target = ['Entre un poids de {w1} à {w2}.', { w1: 35, w2: 300 }];
    else if (p.goal === 'perte' && p.target >= weight) e.target = 'Pour une perte, vise moins que ton poids actuel.';
    else if (p.goal === 'prise' && p.target <= weight) e.target = 'Pour une prise, vise plus que ton poids actuel.';
    else if (p.goal === 'perte' && bmi(p.target, p.height) < 18.5)
      e.target = ['Trop bas pour ta taille. Le minimum accepté est {w}.', { w: Math.ceil(18.5 * (p.height / 100) ** 2 * 10) / 10 }];
    else if (p.goal === 'perte' && p.bf && p.target < leanMin(p, weight))
      e.target = ['Trop bas : il te resterait trop peu de masse grasse. Vise au moins {w}.', { w: Math.round(leanMin(p, weight) * 10) / 10 }];
    const z = paceZones(p, weight);
    if (!within(p.pace, 0.05, 5)) e.pace = 'Choisis un rythme.';
    else if (p.pace > z.max + 1e-9) e.pace = ['Trop rapide pour toi. Reste à {r} par semaine ou moins.', { r: z.max }];
    return e;
  }

  const refWeight = (p, w) => Math.min(w, 27 * (p.height / 100) ** 2);
  function macros(kcal, p, weight) {
    // Protéines : 1,6-2,2 g/kg (Morton 2018, Iraki 2019). Lipides : 0,5-1,5 g/kg et 30 % des calories au plus.
    // Poids de référence plafonné : évite des protéines démesurées en cas de surpoids important.
    const ref = refWeight(p, weight);
    const prot = round(ref * (p.goal === 'prise' ? 1.8 : 2), 5);
    const fat = round(Math.min(ref * (p.goal === 'prise' ? 1 : 0.8), kcal * 0.3 / 9), 5);
    return { p: prot, f: fat, c: Math.max(0, round((kcal - prot * 4 - fat * 9) / 4, 5)) };
  }

  function computePlan(p, weight) {
    const tdee = expend(p, weight), floor = FLOOR[p.sex];
    let kcal, rate = 0;
    if (p.goal === 'recomp') kcal = bmi(weight, p.height) < 20 ? tdee : tdee * 0.95;
    else {
      rate = Math.min(p.pace, paceZones(p, weight).max) * (p.goal === 'perte' ? -1 : 1);
      kcal = tdee + rate * KCAL_PER_KG / 7;
    }
    kcal = Math.max(floor, round(kcal, 10));
    const weeks = rate ? Math.max(1, Math.round((p.target - weight) / rate)) : null;
    return { kcal, ...macros(kcal, p, weight), steps: p.age >= 60 ? 7000 : 8000, cv: CALC_VERSION, rate, tdee: round(tdee, 10), weeks };
  }

  /* Jours d'entraînement (state.tdays : 0 = lundi … 6 = dimanche). Un jour prévu, ou un jour où une séance est notée.
     Les jours de séance ont plus de glucides, les jours de repos moins ; protéines et lipides ne bougent pas.
     L'écart entre les deux vaut 20 % des calories (400 kcal au plus), réparti pour que la moyenne de la semaine
     reste celle du plan : avec n jours de séance, +écart × (7 − n) / 7 les jours de séance, −écart × n / 7 les autres. */
  const weekday = d => (new Date(d + 'T12:00').getDay() + 6) % 7;
  const trainDay = (state, d) => !!state.tdays?.length && (state.tdays.includes(weekday(d)) || daySessions(state.entries?.[d] || {}).length > 0);
  function dayPlan(state, d) {
    const pl = state.plan, n = state.tdays?.length || 0;
    if (!pl || !n || n >= 7) return { ...pl, day: null };
    const swing = Math.min(400, pl.kcal * 0.2), train = trainDay(state, d);
    const want = train ? swing * (7 - n) / 7 : -swing * n / 7;
    // Jamais sous le plancher de calories, jamais des glucides négatifs
    const low = Math.max(-pl.c, (FLOOR[state.profile?.sex] ?? 0) - pl.kcal) / 4;
    const dc = Math.max(Math.ceil(low / 5) * 5, round(want / 4, 5));
    return { ...pl, kcal: pl.kcal + dc * 4, c: pl.c + dc, day: train ? 'train' : 'rest' };
  }
  const cleanTdays = v => Array.isArray(v) ? [...new Set(v.filter(x => Number.isInteger(x) && x >= 0 && x <= 6))].sort() : null;

  /* Bilan des 7 jours terminés hier (aujourd'hui est incomplet). */
  function weekly(state, today) {
    const end = addDays(today, -1), { entries: en, plan, profile: p } = state;
    const w = values(en, end, 'w'), wp = values(en, addDays(end, -7), 'w');
    const k = values(en, end, 'k'), pr = values(en, end, 'p'), s = values(en, end, 's');
    const out = {
      from: addDays(end, -6), end, avg: mean(w), prev: mean(wp), nW: w.length, nWPrev: wp.length,
      nK: k.length, kcal: mean(k), nP: pr.length, pHit: pr.filter(v => v >= plan.p * 0.9).length,
      nS: s.length, steps: mean(s), change: null, status: 'attente', delta: 0, newKcal: plan.kcal
    };
    if (w.length >= 4 && wp.length >= 4) out.change = out.avg - out.prev;
    if (w.length < 4) return { ...out, reason: 'pesees' };
    if (wp.length < 4) return { ...out, reason: 'precedente' };
    if (diffDays(state.planDate, today) < 14) return { ...out, reason: 'recent' };
    // Moins de 5 jours de repas notés : on juge sur le poids seul, plus prudemment
    // (tendance sur 2 semaines, écart d'au moins 0,3 kg par semaine, 100 kcal à la fois).
    const weightOnly = k.length < 5;
    let trend = out.change;
    if (weightOnly) {
      const a = avg7(en, end), b = avg7(en, addDays(end, -14));
      if (a === null || b === null) return { ...out, reason: 'calories' };
      trend = (a - b) / 2;
    } else if (Math.abs(out.kcal - plan.kcal) > plan.kcal * 0.1) return { ...out, reason: 'ecart' };
    const dev = trend - plan.rate;
    if (Math.abs(dev) < (weightOnly ? 0.3 : 0.2)) return { ...out, status: 'ok', weightOnly, trend };
    const step = weightOnly ? 100 : clamp(round(Math.abs(dev) * KCAL_PER_KG / 7 * 0.5, 50), 100, 200);
    const next = Math.max(FLOOR[p.sex], plan.kcal - Math.sign(dev) * step);
    if (next === plan.kcal) return { ...out, status: 'plancher', weightOnly, trend };
    return { ...out, status: 'ajuster', delta: next - plan.kcal, newKcal: next, weightOnly, trend };
  }

  /* Date estimée d'arrivée au rythme des 14 derniers jours. */
  function projection(state, today) {
    const p = state.profile;
    if (p.goal === 'recomp') return null;
    const a = avg7(state.entries, today), b = avg7(state.entries, addDays(today, -14));
    if (a === null || b === null) return null;
    const left = p.target - a, rate = (a - b) / 2;
    if (p.goal === 'perte' ? left >= 0 : left <= 0) return { done: true };
    if (Math.abs(rate) < 0.05 || Math.sign(rate) !== Math.sign(left)) return { away: true };
    const days = Math.ceil(left / rate * 7);
    return days > 730 ? { away: true } : { date: addDays(today, days) };
  }

  /* ---------- Aliments ----------
     item : { n, g, k, p, c?, f? }. c glucides, f lipides (facultatifs : absents des anciens aliments).
     Avec g (grammes), k, p, c et f valent pour 100 g ; sans g, ce sont des totaux. */
  const norm = s => String(s).toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/ı/g, 'i').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
  const stem = w => w.length > 3 ? w.replace(/[sx]$/, '') : w;
  const itemTotal = it => { const r = it.g == null ? 1 : it.g / 100, x = v => v == null ? null : v * r; return { k: it.k * r, p: it.p * r, c: x(it.c), f: x(it.f) }; };
  /* Totaux ; nc = nombre d'aliments sans glucides ou lipides connus (non comptés). */
  function foodTotal(items) {
    const t = items.map(itemTotal), s = key => Math.round(t.reduce((a, x) => a + (x[key] || 0), 0));
    return { k: s('k'), p: s('p'), c: s('c'), f: s('f'), nc: t.filter(x => x.c == null || x.f == null).length };
  }
  /* Aliments absents des tables officielles mais très cherchés (valeurs moyennes du commerce, pour 100 g ou 100 ml). */
  const EXTRA = [
    ["Skyr nature", 60, 10.5, 4, 0.2],
    ["Protéine en poudre (whey)", 380, 75, 8, 6],
    ["Tacos français (viande, frites, sauce fromagère)", 230, 10, 24, 10.5]
  ];
  const EXTRA_EN = [
    ["Yogurt, skyr (Icelandic), plain, nonfat", 63, 11, 4, 0.2],
    ["Beverages, carbonated, cola, zero sugar (diet)", 0.3, 0, 0, 0],
    ["Taco, beef, hard shell", 226, 9.6, 17.6, 13]
  ];
  /* Mots qu'on tape mais qui ne sont pas dans le nom officiel (marques, surnoms). */
  const TAGS = {
    "Pâte à tartiner chocolat et noisette": "nutella",
    "Cola, sucré": "coca soda", "Cola, sans sucres ajoutés, avec édulcorants": "coca soda zero light",
    "Protéine en poudre (whey)": "proteine",
    "Chocolate-flavored hazelnut spread": "nutella",
    "Beverages, carbonated, cola, regular": "coke coca soda", "Beverages, carbonated, cola, zero sugar (diet)": "coke coca soda zero"
  };
  /* Aliments courants : remontés en tête de recherche, avec leurs portions toutes prêtes [libellé, grammes]. */
  const COMMON = {
    "Skyr nature": [["1 pot", 150]],
    "Protéine en poudre (whey)": [["1 dose", 30]],
    "Cola, sucré": [["1 canette", 330], ["1 verre", 200]],
    "Cola, sans sucres ajoutés, avec édulcorants": [["1 canette", 330], ["1 verre", 200]],
    "Tacos français (viande, frites, sauce fromagère)": [["1 tacos M", 450], ["1 tacos L", 650]],
    "Pâte à tartiner chocolat et noisette": [["1 c. à café", 6], ["1 c. à soupe", 16], ["1 tartine", 20]],
    "Riz blanc, cuit, sans sel ajouté": [["1 assiette",  200], ["1 bol",  150]],
    "Riz basmati, cuit, sans sel ajouté": [["1 assiette",  200], ["1 bol",  150]],
    "Riz complet, cuit, sans sel ajouté": [["1 assiette",  200], ["1 bol",  150]],
    "Riz blanc, cru": [["1 portion",  70]],
    "Pâtes sèches, standard, cuites, sans sel ajouté": [["1 assiette",  220]],
    "Pâtes sèches, standard, crues": [["1 portion",  80]],
    "Pâtes sèches, au blé complet, cuites, sans sel ajouté": [["1 assiette",  220]],
    "Pâtes fraîches, aux oeufs, cuites, sans sel ajouté": [["1 assiette",  200]],
    "Semoule ou graine de couscous, cuite, sans sel ajouté": [["1 assiette",  200]],
    "Quinoa, bouilli/cuit à l'eau, sans sel ajouté": [["1 assiette",  180]],
    "Flocons d'avoine": [["1 bol",  50], ["1 c. à soupe",  10]],
    "Pain de tradition française (par ex. : baguette, boule…)": [["1/4 de baguette",  65], ["1 tranche",  30]],
    "Pain complet ou intégral (à la farine T150)": [["1 tranche",  35]],
    "Pain de mie complet, préemballé": [["1 tranche",  25]],
    "Muesli (aliment moyen)": [["1 bol",  50]],
    "Pomme, chair et peau, crue": [["1 pomme",  150]],
    "Pomme de terre, bouillie/cuite à l'eau": [["1 pomme de terre",  150]],
    "Pomme de terre, rôtie/cuite au four": [["1 pomme de terre",  150]],
    "Patate douce, cuite": [["1 patate douce",  150]],
    "Poulet, filet sans peau grillé/poêlé": [["1 filet",  110]],
    "Poulet, filet sans peau cru": [["1 filet",  150]],
    "Dinde, escalope grillée/poêlée": [["1 escalope",  110]],
    "Dinde, escalope crue": [["1 escalope",  130]],
    "Boeuf, steak haché 5% MG cuit": [["1 steak",  80]],
    "Boeuf, steak haché 5% MG cru": [["1 steak",  100]],
    "Boeuf, steak haché 15% MG cuit": [["1 steak",  80]],
    "Boeuf, steak haché 15% MG cru": [["1 steak",  100]],
    "Jambon cuit, supérieur, découenné dégraissé": [["1 tranche",  45]],
    "Oeuf dur": [["1 œuf",  55], ["2 œufs",  110], ["3 œufs",  165]],
    "Oeuf au plat, sans matière grasse": [["1 œuf",  55], ["2 œufs",  110], ["3 œufs",  165]],
    "Oeuf cru": [["1 œuf",  55], ["2 œufs",  110], ["3 œufs",  165]],
    "Omelette nature, faite maison": [["2 œufs",  120], ["3 œufs",  180]],
    "Thon, au naturel, appertisé, égoutté": [["1 petite boîte",  100]],
    "Saumon, cuit, sans précision (aliment moyen)": [["1 pavé",  120]],
    "Saumon, élevage, cru": [["1 pavé",  130]],
    "Saumon fumé": [["1 tranche",  25]],
    "Cabillaud, cuit, sans précision (aliment moyen)": [["1 filet",  130]],
    "Crevette, cuite": [["1 poignée",  50]],
    "Lentille, bouillie/cuite à l'eau (aliment moyen)": [["1 assiette",  200]],
    "Pois chiche, appertisé, égoutté": [["1/2 boîte",  130]],
    "Haricot rouge, appertisé, égoutté": [["1/2 boîte",  130]],
    "Tofu nature, préemballé": [["1/2 bloc",  100]],
    "Fromage blanc, nature, 0% MG": [["1 pot",  100], ["1 bol",  200]],
    "Fromage blanc, nature, 2-3% MG": [["1 pot",  100], ["1 bol",  200]],
    "Yaourt ou lait fermenté, nature": [["1 pot",  125]],
    "Yaourt à la grecque nature": [["1 pot",  125]],
    "Lait demi-écrémé, UHT": [["1 verre",  200], ["1 bol",  250]],
    "Lait écrémé, UHT": [["1 verre",  200], ["1 bol",  250]],
    "Emmental ou emmenthal": [["1 portion",  30]],
    "Mozzarella au lait de vache": [["1 boule",  125]],
    "Comté": [["1 portion",  30]],
    "Parmesan": [["1 c. à soupe râpé",  7]],
    "Banane, chair sans peau, crue": [["1 banane",  120]],
    "Orange, chair sans peau, sans pépins, crue": [["1 orange",  150]],
    "Brocoli, cuit (aliment moyen)": [["1 assiette",  150]],
    "Haricot vert, cuit": [["1 assiette",  150]],
    "Courgette, chair et peau, cuite": [["1 assiette",  150]],
    "Carotte, crue": [["1 carotte",  80]],
    "Tomate ronde, crue": [["1 tomate",  120]],
    "Avocat, chair sans peau, sans noyau, cru": [["1/2 avocat",  70]],
    "Huile d'olive vierge extra": [["1 c. à soupe",  14], ["1 c. à café",  5]],
    "Beurre à 80% MG minimum, doux": [["1 noisette",  10]],
    "Beurre de cacahuète ou pâte d'arachide": [["1 c. à soupe",  15]],
    "Amande, avec peau, sans sel ajouté": [["1 poignée",  30]],
    "Miel": [["1 c. à café",  7], ["1 c. à soupe",  20]],
    "Chocolat noir 70 % de cacao environ, de dégustation, tablette": [["1 carré",  10]]
  };
  /* Même chose pour la table anglaise (USDA), avec des portions à l'américaine. */
  const COMMON_EN = {
    "Taco, beef, hard shell": [["1 taco", 100], ["2 tacos", 200], ["3 tacos", 300]],
    "Yogurt, skyr (Icelandic), plain, nonfat": [["1 cup", 150]],
    "Beverages, carbonated, cola, regular": [["1 can", 355], ["1 glass", 240]],
    "Beverages, carbonated, cola, zero sugar (diet)": [["1 can", 355], ["1 glass", 240]],
    "Chocolate-flavored hazelnut spread": [["1 tbsp", 18], ["2 tbsp", 37]],
    "Rice, white, long-grain, regular, enriched, cooked": [["1 cup", 158], ["1/2 cup", 79]],
    "Rice, brown, long-grain, cooked": [["1 cup", 195], ["1/2 cup", 98]],
    "Pasta, cooked, enriched, without added salt": [["1 cup", 140], ["1 plate", 220]],
    "Pasta, whole-wheat, cooked": [["1 cup", 140], ["1 plate", 220]],
    "Oats": [["1/2 cup dry", 40], ["1 cup dry", 80]],
    "Bread, white, commercially prepared (includes soft bread crumbs)": [["1 slice", 25]],
    "Bread, whole-wheat, commercially prepared": [["1 slice", 32]],
    "Tortillas, ready-to-bake or -fry, flour, refrigerated": [["1 tortilla (8 in)", 49]],
    "Bagels, plain, enriched, with calcium propionate (includes onion, poppy, sesame)": [["1 bagel", 105]],
    "Apples, raw, with skin": [["1 apple", 180]],
    "Bananas, raw": [["1 banana", 118]],
    "Oranges, raw, all commercial varieties": [["1 orange", 140]],
    "Strawberries, raw": [["1 cup", 150]],
    "Blueberries, raw": [["1 cup", 148]],
    "Avocados, raw, all commercial varieties": [["1/2 avocado", 75]],
    "Potatoes, baked, flesh and skin, without salt": [["1 potato", 170]],
    "Potatoes, boiled, cooked without skin, flesh, without salt": [["1 potato", 135]],
    "Sweet potato, cooked, baked in skin, flesh, without salt": [["1 sweet potato", 115]],
    "Broccoli, cooked, boiled, drained, without salt": [["1 cup", 156]],
    "Broccoli, raw": [["1 cup", 91]],
    "Carrots, raw": [["1 carrot", 61]],
    "Tomatoes, red, ripe, raw, year round average": [["1 tomato", 123]],
    "Spinach, raw": [["1 cup", 30]],
    "Lettuce, cos or romaine, raw": [["1 cup", 47]],
    "Chicken, broilers or fryers, breast, meat only, cooked, roasted": [["1 breast", 140], ["4 oz", 113]],
    "Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw": [["1 breast", 175]],
    "Chicken, broilers or fryers, thigh, meat only, cooked, roasted": [["1 thigh", 70]],
    "Turkey, Ground, cooked": [["4 oz", 113]],
    "Beef, ground, 90% lean meat / 10% fat, patty, cooked, broiled": [["1 patty", 85], ["4 oz", 113]],
    "Beef, ground, 80% lean meat / 20% fat, patty, cooked, broiled": [["1 patty", 85], ["4 oz", 113]],
    "Beef, ground, 90% lean meat / 10% fat, raw": [["4 oz", 113]],
    "Pork, fresh, loin, tenderloin, separable lean only, cooked, roasted": [["4 oz", 113]],
    "Pork, cured, bacon, cooked, microwaved": [["1 slice", 8], ["3 slices", 24]],
    "Ham, sliced, regular (approximately 11% fat)": [["1 slice", 28]],
    "Egg, whole, cooked, hard-boiled": [["1 egg", 50], ["2 eggs", 100], ["3 eggs", 150]],
    "Egg, whole, cooked, fried": [["1 egg", 46], ["2 eggs", 92], ["3 eggs", 138]],
    "Egg, whole, raw, fresh": [["1 egg", 50], ["2 eggs", 100], ["3 eggs", 150]],
    "Egg, whole, cooked, scrambled": [["2 eggs", 122], ["3 eggs", 183]],
    "Egg, white, raw, fresh": [["1 egg white", 33], ["1 cup", 243]],
    "Fish, salmon, Atlantic, farmed, cooked, dry heat": [["1 fillet", 150], ["4 oz", 113]],
    "Fish, salmon, Atlantic, farmed, raw": [["1 fillet", 170]],
    "Fish, tuna, light, canned in water, drained solids": [["1 can", 142]],
    "Fish, cod, Atlantic, cooked, dry heat": [["1 fillet", 150]],
    "Crustaceans, shrimp, cooked": [["4 oz", 113]],
    "Beans, black, mature seeds, cooked, boiled, without salt": [["1 cup", 172], ["1/2 cup", 86]],
    "Lentils, mature seeds, cooked, boiled, without salt": [["1 cup", 198], ["1/2 cup", 99]],
    "Chickpeas (garbanzo beans, bengal gram), mature seeds, canned, drained solids": [["1/2 cup", 82]],
    "Tofu, firm, prepared with calcium sulfate and magnesium chloride (nigari)": [["1/2 block", 200], ["3 oz", 85]],
    "Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D": [["1 cup", 244]],
    "Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)": [["1 cup", 245]],
    "Milk, whole, 3.25% milkfat, with added vitamin D": [["1 cup", 244]],
    "Yogurt, Greek, plain, nonfat": [["1 container", 170], ["1 cup", 245]],
    "Yogurt, plain, whole milk": [["1 container", 170], ["1 cup", 245]],
    "Cheese, cottage, lowfat, 2% milkfat": [["1/2 cup", 113], ["1 cup", 226]],
    "Cheese, cheddar": [["1 slice", 28], ["1 oz", 28]],
    "Cheese, mozzarella, whole milk": [["1 oz", 28]],
    "Cheese, parmesan, grated": [["1 tbsp", 5]],
    "Oil, olive, salad or cooking": [["1 tbsp", 14], ["1 tsp", 5]],
    "Butter, salted": [["1 tbsp", 14], ["1 pat", 5]],
    "Peanut butter, smooth style, without salt": [["1 tbsp", 16], ["2 tbsp", 32]],
    "Nuts, almonds": [["1 handful (1 oz)", 28]],
    "Peanuts, all types, dry-roasted, without salt": [["1 handful (1 oz)", 28]],
    "Honey": [["1 tsp", 7], ["1 tbsp", 21]],
    "Chocolate, dark, 70-85% cacao solids": [["1 square", 10]],
    "Beverages, Protein powder whey based": [["1 scoop", 30]]
  };
  /* Cuillères pour tout ce qui se dose à la cuillère : huiles, beurres, sucres, sauces froides, poudres, graines.
     Marche aussi pour les produits de marque (« Huile d'olive, Puget »), d'après le début du nom.
     [règle, g pour 1 c. à soupe, g pour 1 c. à café, la petite cuillère d'abord ?] ; la première règle qui colle gagne. */
  const HOT = 'tomate|poivre vert|bolognaise|carbonara|béchamel|fromage|champignon|crème|chaude|basquaise|vin |madère|chasseur|indienne|tandoori|légumes|viande|armoricaine|veneur|bourguignonne|oseille|échalote|au beurre|roquefort|pasta|spaghetti|alfredo|marinara|cheese|gravy|mix';
  const SPOON = [
    [/^(huile|oil\b)/iu, 14, 5],
    [/^(beurre d[e'’] ?(cacahu|amande|arachide|cajou|noisette)|pâte à tartiner|nutella|purée d[e'’] ?(amande|arachide|cajou|noisette|sésame)|tahin|peanut butter|almond butter|nut butter)/iu, 16, 6],
    [/^(beurre|margarine|matière grasse|graisse|saindoux|ghee|butter(?!milk| roll| replacement)|lard\b|shortening)/iu, 15, 5],
    [/^(sucre|cassonade|sugars?(?=,| |$))/iu, 12, 4, true],
    [/^(miel|confiture|gelée d|marmelade|sirop d[e'’] ?(érable|agave)|crème de marron|honey(?! roll)|jams|jellies|marmalade|syrups?, (maple|cane|agave|corn))/iu, 20, 7],
    [new RegExp(`^(mayonnaise|ketchup|catsup|moutarde|mustard(?! greens| spinach)|vinaigrette|vinaigre|vinegar|pesto|tapenade|houmous|hummus|guacamole|salad dressing|soy sauce|crème \\d|crème d'isigny|crème fraîche|crème ou spécialité|crème légère|crème chantilly|sour cream|cream, (fluid|sour)|sauce(?!.*(${HOT})))`, 'iu'), 15, 5],
    [/^(farine|cacao|chapelure|levure|maïzena|fécule|cocoa,|wheat flour|flour|bread crumbs|leavening|cornstarch)/iu, 8, 3],
    [/^(chia|graine de (lin|chia|courge|tournesol)|lin,|sésame, graine|seeds, (chia|flaxseed|sesame|sunflower|pumpkin))/iu, 10, 3]
  ];
  const spoon = n => { for (const [r, s, c, small] of SPOON) if (r.test(n)) { const L = [['1 c. à soupe', s], ['1 c. à café', c], ['2 c. à soupe', 2 * s]]; return small ? [L[1], L[0], L[2]] : L; } return null; };
  // Portions toutes prêtes ; les cuillères s'ajoutent si l'aliment n'en a pas déjà.
  let LOCAL = {}, LTAGS = {}; const setCommon = (o, t) => { LOCAL = o || {}; LTAGS = t || {}; };
  const portions = n => { const a = LOCAL[n] || COMMON[n] || COMMON_EN[n] || [], s = spoon(n); return !s || a.some(([l]) => /c\. à|tbsp|tsp|cuchar/.test(l)) ? a : [...a, ...s]; };
  const spoony = n => !!spoon(n);

  /* Tous les mots doivent correspondre à un début de mot. `index` : [{ n, t (mots), b (bonus) }] */
  const foodIndex = (rows, common = Object.keys(COMMON)) => {
    const top = new Map(common.map((n, i) => [n, i]));
    return rows.map(([n, k, p, c, f]) => ({ n, k, p, ...(c == null ? {} : { c }), ...(f == null ? {} : { f }), t: norm([TAGS[n], LTAGS[n], n].filter(Boolean).join(' ')).split(' ').map(stem), b: top.has(n) ? 100 - top.get(n) / 10 + norm(n).split(' ').length : 0 }));
  };
  function searchFoods(index, query, limit = 12) {
    const q = norm(query).split(' ').filter(w => w && !['de', 'du', 'la', 'le', 'les', 'au', 'aux', 'a', 'd', 'l', 'et', 'en', 'del', 'el', 'los', 'las', 'y'].includes(w)).map(stem);
    if (!q.length) return [];
    const out = [];
    for (const f of index) {
      let score = f.b - f.t.length;
      for (const w of q) {
        const i = f.t.findIndex(t => t.startsWith(w));
        if (i < 0) { score = null; break; }
        score += (f.t[i] === w ? 20 : 0) + (i === 0 ? 15 : 0) - Math.min(i, 8);
      }
      if (score !== null) out.push([score, f]);
    }
    return out.sort((a, b) => b[0] - a[0] || a[1].n.length - b[1].n.length).slice(0, limit).map(x => x[1]);
  }
  /* Correspondance d'un nom donné par l'IA avec la table, pour la saisie rapide.
     1. Recherche stricte (tous les mots) ; sinon recherche souple : les mots rares (poulet) comptent plus que les mots courants (blanc, cuit).
     2. Abats et poudres passent après, sauf si le nom les demande.
     3. Avec l'estimation de l'IA (est = { k } pour 100 g) : un aliment aux calories invraisemblables passe après. */
  const STOP = ['de', 'du', 'la', 'le', 'les', 'au', 'aux', 'a', 'd', 'l', 'et', 'en', 'avec', 'sans', 'of', 'the', 'with', 'and', 'in', 'del', 'el', 'los', 'las', 'y', 'con', 'sin', 'al'];
  const SYN = [[/\b(blanc|escalope|aiguillette|supreme)s? (de |d )?(poulet|volaille)\b/g, 'poulet filet'], [/\b(blanc|aiguillette)s? (de |d )?dinde\b/g, 'dinde escalope'],
    [/\bcreme fraiche( epaisse)?\b/g, 'creme 30 epaisse'], [/\bcreme fraiche (legere|allegee)\b/g, 'creme legere epaisse'], [/\bchips\b(?! (de )?mais| tortilla| crevette)/g, 'chips pommes terre'], [/\bporridge\b/g, 'flocons avoine cuits'], [/\bgranola\b/g, 'muesli croustillant'], [/\bchicken breast\b/g, 'chicken breast']];
  const LATE = /\b(foie|coeur|gesier|rognon|langue|abat|cervelle|tripe|liver|heart|gizzard|kidney|tongue|giblets)\b|poudre|deshydrat|lyophilis|powder|dehydrated|dry mix/;
  const idf = new WeakMap();
  function looseSearch(index, q, limit) {
    let df = idf.get(index);
    if (!df) { df = new Map(); for (const f of index) for (const t of new Set(f.t)) df.set(t, (df.get(t) || 0) + 1); idf.set(index, df); }
    const N = index.length, wt = w => { let c = 0; for (const [t, n] of df) if (t.startsWith(w)) c += n; return Math.log(1 + N / (1 + c)); };
    const W = q.map(w => [w, wt(w)]), total = W.reduce((x, [, v]) => x + v, 0), out = [];
    for (const f of index) {
      let got = 0, pos = 0;
      for (const [w, v] of W) { const i = f.t.findIndex(t => t.startsWith(w)); if (i >= 0) { got += v; pos += Math.min(i, 8); } }
      if (got >= total * 0.5) out.push([got * 10 - pos - f.t.length * 0.5 + f.b / 20, f]);
    }
    return out.sort((x, y) => y[0] - x[0] || x[1].n.length - y[1].n.length).slice(0, limit).map(x => x[1]);
  }
  function matchFood(index, name, est = null, limit = 6) {
    // Quantités oubliées dans le nom (« 200 grammes de poulet ») : on les retire, sauf les pourcentages (steak haché 5 %)
    let q = ' ' + norm(name).replace(/\b\d+([.,]\d+)? ?(g|gr|grammes?|kg|kilos?|ml|cl|l|litres?|oz|lbs?|pounds?|cups?|tasses?|tranches?|slices?|portions?|servings?|pieces?|morceaux?)\b/g, ' ').replace(/(^| )\d+([.,]\d+)?(?= |$)(?! ?%)/g, ' ') + ' ';
    for (const [r, v] of SYN) q = q.replace(r, v);
    const words = q.trim().split(' ').filter(w => w && !STOP.includes(w)).map(stem);
    if (!words.length) return [];
    let L = searchFoods(index, words.join(' '), 10);
    if (!L.length) L = looseSearch(index, words, 10);
    const late = f => LATE.test(norm(f.n)) && !LATE.test(q);
    // « cuit », « grillé »… : le cru passe après ; le nom qui commence par le premier mot passe devant (« frites » avant le tacos aux frites)
    const cooked = /\b(cuit|grille|roti|poele|vapeur|bouilli|frit|cooked|grilled|roasted|baked|boiled|fried)/.test(q) && !/\b(cru|crue|raw)\b/.test(q);
    const raw = f => cooked && /\b(cru|crue|raw)\b/.test(norm(f.n)), head = f => f.t[0].startsWith(words[0]) ? 0 : 1;
    const odd = f => est && est.k > 0 && Math.abs(f.k - est.k) > 40 && (f.k / est.k > 1.8 || f.k / est.k < 0.55);
    const rank = f => (late(f) ? 8 : 0) + (odd(f) ? 4 : 0) + (raw(f) ? 2 : 0) + head(f);
    return L.map((f, i) => [rank(f), i, f]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]).slice(0, limit);
  }
  /* Le premier résultat est-il crédible face à l'estimation de l'IA ? */
  const plausible = (f, est) => !est || !(est.k > 0) || !(Math.abs(f.k - est.k) > 40 && (f.k / est.k > 1.8 || f.k / est.k < 0.55));
  /* Produit Open Food Facts -> item, ou null si les valeurs manquent ou sont impossibles. */
  function offItem(h, l = 'fr') {
    const x = h?.nutriments || {}, n100 = k => typeof x[k] === 'number' && isFinite(x[k]) ? x[k] : null;
    const kj = n100('energy-kj_100g'), k = n100('energy-kcal_100g') ?? (kj === null ? null : kj / 4.184), p = n100('proteins_100g');
    const name = String(h?.['product_name_' + l] || h?.product_name || '').trim().slice(0, 90);
    if (!name || k === null || p === null || k < 0 || k > 905 || p < 0 || p > 100 || p * 4 > k * 1.2 + 10) return null;
    const c = n100('carbohydrates_100g'), f = n100('fat_100g');
    const est = c === null || f === null ? null : c * 4 + p * 4 + f * 9;
    const brand = String([].concat(h.brands || [])[0] || '').split(',')[0].replace(/^[a-z]{2}:/, '').trim().slice(0, 30);
    const sq = Number(h.serving_quantity);
    const in100 = v => v !== null && v >= 0 && v <= 100;
    return { n: brand && !norm(name).includes(norm(brand)) ? `${name}, ${brand}` : name, k: Math.round(k), p: r1(p), ...(in100(c) ? { c: r1(c) } : {}), ...(in100(f) ? { f: r1(f) } : {}), g: sq > 0 && sq <= 1000 ? Math.round(sq) : null,
      doubt: est !== null && Math.abs(est - k) > Math.max(25, k * 0.2) };
  }
  function cleanItem(i) {
    const ok = (v, b) => typeof v === 'number' && v >= 0 && v <= b;
    if (!i || typeof i.n !== 'string' || !i.n.trim()) return null;
    const n = i.n.trim().slice(0, 120);
    const m = [0, 1, 2, 3].includes(i.m) ? { m: i.m } : {}; // repas : petit-déj, déjeuner, dîner, collation
    const mac = {}; // glucides et lipides : facultatifs, mais refusés s'ils sont impossibles
    for (const key of ['c', 'f']) if (i[key] != null) { if (!ok(i[key], i.g == null ? 2000 : 100)) return null; mac[key] = i[key]; }
    if (i.g == null) return ok(i.k, 15000) && ok(i.p, 1000) ? { n, g: null, k: i.k, p: i.p, ...mac, ...m } : null;
    const u = i.u === 'ml' ? { u: 'ml' } : {};
    return ok(i.g, 5000) && i.g > 0 && ok(i.k, 905) && ok(i.p, 100) ? { n, g: i.g, k: i.k, p: i.p, ...mac, ...u, ...m } : null;
  }
  /* Recettes maison : { n, g: poids total une fois cuit, s: portions (facultatif), items: ingrédients pesés crus }.
     Devient un aliment « pour 100 g » ; g de l'aliment = 1 portion si les portions sont connues. */
  function cleanRecipe(r) {
    const n = String(r?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), items = cleanItems(r?.items, 40).filter(i => i.g != null).map(({ m, ...i }) => i);
    const g = typeof r?.g === 'number' && r.g >= 1 && r.g <= 20000 ? Math.round(r.g) : null;
    if (!n || !items.length || !g) return null;
    return { n, g, ...(Number.isInteger(r.s) && r.s >= 1 && r.s <= 50 ? { s: r.s } : {}), items };
  }
  function recipeFood(r) {
    const T = foodTotal(r.items), per = v => r1(v * 100 / r.g);
    if (T.k * 100 / r.g > 905 || T.p * 100 / r.g > 100) return null; // poids cuit trop petit pour ces ingrédients
    return { n: r.n, k: Math.round(T.k * 100 / r.g), p: per(T.p), ...(T.nc ? {} : { c: per(T.c), f: per(T.f) }), g: r.s ? Math.round(r.g / r.s) : null, rec: true };
  }
  /* Objectifs du jour : 'top' très bien, 'ok' bien, 'bad' à améliorer, 'wip' journée en cours, null rien de noté.
     Sommeil : 7 à 9 h conseillées chez l'adulte, 6 h ou 10 h encore acceptables (National Sleep Foundation, 2015). */
  function goalStatus(kind, v, goal, isToday) {
    if (!Number.isFinite(v) || (kind !== 'z' && v <= 0)) return null;
    const low = st => st === 'bad' && isToday ? 'wip' : st;
    if (kind === 'z') return v >= 7 && v <= 9 ? 'top' : v >= 6 && v <= 10 ? 'ok' : 'bad';
    if (kind === 'k') { const d = (v - goal) / goal; return Math.abs(d) <= 0.05 ? 'top' : Math.abs(d) <= 0.12 ? 'ok' : d > 0 ? 'bad' : low('bad'); }
    return v >= goal ? 'top' : v >= goal * (kind === 's' ? 0.7 : 0.8) ? 'ok' : low('bad');
  }
  /* Boissons et liquides : quantité proposée en ml par défaut (1 ml compté comme 1 g). */
  const word = L => new RegExp(`(?<!\\p{L})(${L})(?!\\p{L})`, 'iu');
  const DRINK = new RegExp('^(eau|eaux|boisson|jus|nectar|lait|café|thé|soda|cola|coca|ice tea|limonade|citronnade|diabolo|panaché|bière|vin|cidre|kir|apéritif|sirop|smoothie|kéfir|bouillon|soupe|velouté|cocktail|infusion|tisane|chicorée|milkshake|drink)(?!\\p{L})', 'iu');
  const NOT_DRINK = word('poudre|lyophilisé|soluble|fromage|yaourt|dessert|crème glacée|glace|chocolat|biscuit|gâteau|pâtisserie|confiture|riz au lait|sauce|cuit|cuite|cuits|bouilli|bouillie|égoutté|égouttée|appertisé|appertisée|salade|au sirop|à l’eau|à l\'eau|en conserve|pané|panée|gratin|purée|tiramisu|flan|mousse|crêpe|pain|quiche|tarte|cake|semoule|bouchée|pizza|cru|crue|à diluer');
  const isDrink = n => DRINK.test(n) && !NOT_DRINK.test(n) && !(/déshydraté/i.test(n) && !/reconstitué/i.test(n));
  /* Aliments d'un jour ; un total tapé à la main dans une ancienne version devient une ligne. */
  const dayFoods = e => e?.f || (e?.k || e?.p ? [{ n: 'Déjà noté', g: null, k: e.k || 0, p: e.p || 0 }] : []);
  const cleanItems = (a, max) => Array.isArray(a) ? a.map(cleanItem).filter(Boolean).slice(0, max) : [];

  /* Masse grasse, méthode US Navy (Hodgdon et Beckett, 1984), en cm. Erreur type : 3,5 points (hommes), 3,7 (femmes).
     t : taille, c : cou, h : hanches. null si les mesures manquent ou donnent un résultat impossible. */
  function bodyFat(sex, height, { t, c, h }) {
    const x = sex === 'h' ? t - c : t + h - c, L = Math.log10;
    if (!(x > 0) || !(height > 0)) return null;
    const density = sex === 'h' ? 1.0324 - 0.19077 * L(x) + 0.15456 * L(height) : 1.29579 - 0.35004 * L(x) + 0.221 * L(height);
    const bf = 495 / density - 450;
    return bf >= 3 && bf <= 60 ? r1(bf) : null;
  }
  /* Estimation à une date : taille du jour, cou et hanches du jour ou d'une mesure de moins de 31 jours. */
  function navy(state, date) {
    const en = state.entries, t = en[date]?.t, { sex, height } = state.profile;
    if (!Number.isFinite(t)) return null;
    const near = f => { for (let i = 0; i <= 31; i++) { const v = en[addDays(date, -i)]?.[f]; if (Number.isFinite(v)) return v; } return NaN; };
    return bodyFat(sex, height, { t, c: near('c'), h: sex === 'f' ? near('h') : 0 });
  }

  /* Tour de taille : dernière mesure, rapport à la taille (NICE NG246), évolution sur 3 semaines ou plus. */
  function waist(state, today) {
    const days = Object.keys(state.entries).filter(d => d <= today && Number.isFinite(state.entries[d].t)).sort();
    if (!days.length) return null;
    const last = days.at(-1), cm = state.entries[last].t, ratio = cm / state.profile.height, r = Math.floor(ratio * 100 + 1e-9) / 100;
    const from = days.filter(d => diffDays(d, last) >= 21).at(-1) ?? null;
    const w = avg7(state.entries, last) ?? lastWeight(state.entries, last);
    const level = w && bmi(w, state.profile.height) >= 35 ? 'imc' : r < 0.4 ? 'bas' : r < 0.5 ? 'ok' : r < 0.6 ? 'plus' : 'haut';
    const change = from ? cm - state.entries[from].t : null;
    const a = avg7(state.entries, last), b = from ? avg7(state.entries, from) : null;
    return { last, cm, ratio: r, level, from, change, recomp: change !== null && change <= -1 && a !== null && b !== null && Math.abs(a - b) < 1 };
  }

  /* Vérifie et nettoie une sauvegarde importée. Renvoie null si elle est inutilisable. */
  /* Réunit deux sauvegardes (ce téléphone d'abord) : rien n'est perdu, et pour un même jour
     les valeurs de ce téléphone l'emportent. Profil et plan : ceux de ce téléphone. */
  function merge(a, b) {
    if (!a || !b) return a || b;
    const entries = { ...b.entries };
    for (const [d, e] of Object.entries(a.entries)) {
      const x = { ...entries[d], ...e };
      if (!e.f && entries[d]?.f && (e.k !== undefined || e.p !== undefined)) delete x.f; // un total remplace la liste
      if (e.x) { delete x.xt; delete x.x2; Object.assign(x, e); } // les séances du jour viennent d'un seul appareil
      entries[d] = x;
    }
    const uniq = (L, key, n) => { const seen = new Set(); return L.filter(x => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n); };
    return sanitize({ ...a, entries,
      recents: uniq([...a.recents, ...b.recents], x => x.n + '|' + x.g + (x.u || ''), 40),
      meals: uniq([...a.meals, ...b.meals], x => x.n, 50),
      recipes: uniq([...a.recipes, ...b.recipes], x => x.n.toLowerCase(), 50),
      ...(a.exo || b.exo ? { exo: uniq([...a.exo || [], ...b.exo || []], x => norm(x.n), 200) } : {}),
      ...(a.tpl || b.tpl ? { tpl: uniq([...a.tpl || [], ...b.tpl || []], x => x.n.toLowerCase(), 30) } : {}),
      ...(a.dino || b.dino ? { dino: a.dino || b.dino } : {}),
      ...(a.tdays || b.tdays ? { tdays: a.tdays || b.tdays } : {}),
      backupAt: [a.backupAt, b.backupAt].filter(Boolean).sort().at(-1) || null });
  }

  /* Séances : [{ n: exercice, m: mode, s: [[a, b], …] }].
     Mode absent = répétitions : [répétitions, kg] (0 kg = poids du corps) ; 't' = durée : [secondes, kg] ; 'c' = cardio : [minutes, km] (0 km = pas noté). */
  const EX_LIM = { r: [[1, 100], [0, 500]], t: [[1, 3600], [0, 500]], c: [[1, 600], [0, 300]] };
  const exMode = m => m === 't' || m === 'c' ? m : 'r';
  /* Muscles : p = travaillés surtout, s = travaillés aussi (une série compte 1 pour p, ½ pour s). */
  const MUSCLES = ['pec', 'dos', 'epa', 'bic', 'tri', 'avb', 'qua', 'isc', 'fes', 'mol', 'abs'];
  /* Volume par muscle entre deux dates (incluses) : chaque série compte 1 pour les muscles travaillés surtout, ½ pour les autres.
     musOf(nom) donne { p, s } ; le cardio ne compte pas ; unknown = exercices dont on ne connaît pas les muscles. */
  function muscleVolume(entries, from, to, musOf) {
    const v = {}, unknown = new Set();
    for (const [d, e] of Object.entries(entries || {})) {
      if (d < from || d > to) continue;
      for (const g of daySessions(e)) for (const o of g.x) {
        if (o.m === 'c') continue;
        const i = musOf(o.n); if (!i?.p?.length) { unknown.add(norm(o.n)); continue; }
        const n = o.s.length; for (const k of i.p) v[k] = (v[k] || 0) + n; for (const k of i.s || []) v[k] = (v[k] || 0) + n / 2;
      }
    }
    return { v, unknown: unknown.size };
  }
  // Exercices créés ou précisés par l'utilisateur : [{ n, m, p: [muscles], s: [muscles] }].
  function cleanExo(L) {
    const mus = v => [...new Set((Array.isArray(v) ? v : []).filter(k => MUSCLES.includes(k)))];
    const seen = new Set();
    return (Array.isArray(L) ? L : []).map(o => { const n = String(o?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), m = exMode(o?.m), p = m === 'c' ? [] : mus(o?.p);
      return { n, ...(m === 'r' ? {} : { m }), p, s: m === 'c' ? [] : mus(o?.s).filter(k => !p.includes(k)) }; })
      .filter(o => { const k = norm(o.n); if (!k || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 200);
  }
  function cleanEx(L) {
    const ok = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    return (Array.isArray(L) ? L : []).slice(0, 30).map(o => { const m = exMode(o?.m), [A, B] = EX_LIM[m];
      return { n: String(o?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), ...(m === 'r' ? {} : { m }),
        s: (Array.isArray(o?.s) ? o.s : []).filter(z => Array.isArray(z) && ok(z[0], ...A) && ok(z[1], ...B)).slice(0, 20).map(([a, b]) => [Math.round(a), Math.round(b * 100) / 100]) }; })
      .filter(o => o.n && o.s.length);
  }
  /* Plusieurs séances par jour : la première dans x / xt (comme avant), les suivantes dans x2 = [{ t, x }]. */
  const daySessions = e => !e?.x?.length ? [] : [{ t: e.xt || '', x: e.x }, ...(Array.isArray(e.x2) ? e.x2 : []).map(g => ({ t: g.t || '', x: g.x }))];
  function setSessions(e, L) {
    delete e.x; delete e.xt; delete e.x2;
    L = L.filter(g => g.x?.length); if (!L.length) return e;
    e.x = L[0].x; if (L[0].t) e.xt = L[0].t;
    if (L.length > 1) e.x2 = L.slice(1).map(g => ({ ...(g.t ? { t: g.t } : {}), x: g.x }));
    return e;
  }
  /* Séances types : [{ n: nom, ex: [{ n: exercice, k: nombre de séries }] }]. */
  const okRange = r => Array.isArray(r) && r.length === 2 && r.every(v => Number.isInteger(v) && v >= 1 && v <= 100) && r[0] <= r[1];
  const cleanTpl = L => { const seen = new Set(); return (Array.isArray(L) ? L : []).slice(0, 30).map(t => ({ n: String(t?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
    ex: (Array.isArray(t?.ex) ? t.ex : []).slice(0, 30).map(o => ({ n: String(o?.n ?? '').trim().replace(/\s+/g, ' ').slice(0, 60), k: Number.isInteger(o?.k) && o.k >= 1 && o.k <= 20 ? o.k : 3, ...(exMode(o?.m) === 'r' ? {} : { m: o.m }), ...(okRange(o?.r) ? { r: [o.r[0], o.r[1]] } : {}) })).filter(o => o.n) }))
    .filter(t => t.n && t.ex.length && !seen.has(t.n.toLowerCase()) && seen.add(t.n.toLowerCase())); };
  /* Dernière fois qu'un exercice a été fait, avant la séance i du jour donné (par défaut : avant ce jour). */
  function lastEx(entries, name, before, i = 0, key = n => norm(n.trim())) { // key : même exercice sous un autre nom (français / anglais)
    const k = key(name); if (!k) return null;
    for (const d of Object.keys(entries).filter(d => d <= before).sort().reverse()) {
      const L = daySessions(entries[d]);
      for (let j = (d === before ? Math.min(i, L.length) : L.length) - 1; j >= 0; j--) { const x = L[j].x.find(o => key(o.n) === k); if (x) return { d, i: j, s: x.s, ...(x.m ? { m: x.m } : {}) }; }
    }
    return null;
  }
  /* ---------- Badges et stats partagées avec les amis ---------- */
  const BADGES = [
    ['pesee1', '⚖️', 'Première pesée', 'Note ton poids une première fois.', 'weigh', 1],
    ['serie7', '🔥', '7 jours de suite', 'Pèse-toi 7 jours d’affilée.', 'streak', 7],
    ['serie30', '🌋', '30 jours de suite', 'Pèse-toi 30 jours d’affilée.', 'streak', 30],
    ['repas7', '🍽️', 'Repas notés 7 jours', 'Note tes repas 7 jours.', 'meals', 7],
    ['repas30', '🥗', 'Repas notés 30 jours', 'Note tes repas 30 jours.', 'meals', 30],
    ['prot7', '🥩', 'Protéines tenues 7 fois', 'Atteins ton objectif de protéines 7 jours.', 'prot', 7],
    ['prot30', '💪', 'Protéines tenues 30 fois', 'Atteins ton objectif de protéines 30 jours.', 'prot', 30],
    ['pas10k', '👟', '10 000 pas', 'Fais 10 000 pas en une journée.', 'stepsDay', 10000],
    ['pas70k', '🏃', '70 000 pas en une semaine', 'Cumule 70 000 pas du lundi au dimanche.', 'stepsWeek', 70000],
    ['dodo7', '😴', '7 bonnes nuits', 'Dors entre 7 et 9 h, 7 nuits.', 'sleep', 7],
    ['seance1', '🏋️', 'Première séance', 'Note une séance de muscu.', 'sessions', 1],
    ['seance10', '🦖', '10 séances', 'Note 10 séances.', 'sessions', 10],
    ['seance50', '👑', '50 séances', 'Note 50 séances.', 'sessions', 50],
    ['record1', '📈', 'Premier record', 'Bats ta meilleure performance sur un exercice.', 'records', 1],
    ['record10', '🏆', '10 records', 'Bats 10 fois une meilleure performance.', 'records', 10],
    ['kg2', '🎯', '2 kg de progrès', 'Avance de 2 kg vers ton objectif (moyenne sur 7 jours).', 'kg', 2],
    ['kg5', '🥇', '5 kg de progrès', 'Avance de 5 kg vers ton objectif.', 'kg', 5],
    ['kg10', '🦕', '10 kg de progrès', 'Avance de 10 kg vers ton objectif.', 'kg', 10],
    ['noel', '🎄', 'Pas de Noël', 'Fais 10 000 pas un 25 décembre.', 'xmas', 1]
  ].map(([id, icon, name, how, k, of]) => ({ id, icon, name, how, k, of }));
  const monday = d => { const w = (new Date(d + 'T12:00').getDay() + 6) % 7; return addDays(d, -w); };
  const e1rm = ([r, k]) => k * (1 + r / 30); // force estimée (Epley), pour comparer 8 × 60 et 5 × 70
  function counts(state, t) {
    const en = state.entries, days = Object.keys(en).filter(d => d <= t).sort(), pl = state.plan;
    const c = { weigh: 0, streak: 0, streakNow: 0, meals: 0, prot: 0, stepsDay: 0, stepsWeek: 0, sleep: 0, sessions: 0, records: 0, kg: 0, xmas: 0 };
    let run = 0, prev = null; const weeks = {}, best = {};
    for (const d of days) {
      const e = en[d];
      if (Number.isFinite(e.w)) { c.weigh++; run = prev && addDays(prev, 1) === d ? run + 1 : 1; prev = d; c.streak = Math.max(c.streak, run); }
      if (e.f?.length || Number.isFinite(e.k)) c.meals++;
      if (e.p >= pl.p) c.prot++;
      if (e.s >= 10000 && d.endsWith('-12-25')) c.xmas = 1;
      if (e.s > 0) { c.stepsDay = Math.max(c.stepsDay, e.s); const m = monday(d); weeks[m] = (weeks[m] || 0) + e.s; }
      if (e.z >= 7 && e.z <= 9) c.sleep++;
      for (const g of daySessions(e)) { c.sessions++; for (const o of g.x.filter(o => !o.m)) { /* records : exercices en répétitions seulement */ const k = norm(o.n), v = Math.max(...o.s.map(e1rm)); if (best[k] !== undefined && v > best[k] + 1e-9) c.records++; best[k] = Math.max(best[k] ?? 0, v); } }
    }
    c.streakNow = prev && (prev === t || prev === addDays(t, -1)) ? run : 0;
    c.stepsWeek = Math.max(0, ...Object.values(weeks));
    const ws = days.filter(d => Number.isFinite(en[d].w)), dir = state.profile.goal === 'prise' ? 1 : state.profile.goal === 'perte' ? -1 : 0;
    if (dir && ws.length >= 3) { const first = mean(ws.slice(0, 3).map(d => en[d].w)), now = avg7(en, t); if (now !== null) c.kg = r1(Math.max(0, (now - first) * dir)); }
    return c;
  }
  /* ---------- Stats avancées ----------
     Dépense réelle : calories notées en moyenne sur 28 jours, corrigées de l'évolution du poids
     (moyennes sur 7 jours, à 21 jours d'écart ; 7 700 kcal par kg). Il faut 20 jours de repas notés. */
  function realTdee(state, t) {
    const end = addDays(t, -1), en = state.entries, k = values(en, end, 'k', 28).filter(v => v > 0);
    const a = avg7(en, end, 4), b = avg7(en, addDays(end, -21), 4);
    if (k.length < 20 || a === null || b === null) return { n: k.length, ok: false, wOk: a !== null && b !== null };
    const intake = mean(k), perWeek = (a - b) / 3;
    return { ok: true, n: k.length, intake: round(intake, 10), perWeek, kcal: round(intake - (a - b) * KCAL_PER_KG / 21, 10) };
  }
  /* Premium : plan recalé d'un coup sur la dépense réelle, en gardant le rythme visé (plancher conservé). */
  function recal(state, t) {
    const R = realTdee(state, t), pl = state.plan, p = state.profile, w = avg7(state.entries, t) ?? lastWeight(state.entries, t);
    if (!R.ok || !w) return null;
    let kcal = p.goal === 'recomp' ? (bmi(w, p.height) < 20 ? R.kcal : R.kcal * 0.95) : R.kcal + (pl.rate || 0) * KCAL_PER_KG / 7;
    kcal = Math.max(FLOOR[p.sex], round(kcal, 10));
    return { ...pl, kcal, ...macros(kcal, p, w), tdee: R.kcal };
  }
  const volOf = e => daySessions(e).reduce((a, g) => a + g.x.filter(o => !o.m).reduce((b, o) => b + o.s.reduce((c, [r, k]) => c + r * k, 0), 0), 0);
  /* Mois par mois (les `n` derniers mois ayant des données, du plus récent au plus ancien). */
  function months(state, t, n = 6) {
    const en = state.entries, by = {};
    for (const d of Object.keys(en).filter(d => d <= t)) {
      const m = d.slice(0, 7), e = en[d], o = by[m] ||= { m, w: [], k: [], p: [], s: [], ses: 0, vol: 0 };
      if (Number.isFinite(e.w)) o.w.push(e.w);
      if (e.k > 0) o.k.push(e.k);
      if (e.k > 0 && Number.isFinite(e.p)) o.p.push(e.p);
      if (e.s > 0) o.s.push(e.s);
      o.ses += daySessions(e).length; o.vol += volOf(e);
    }
    const L = Object.values(by).filter(o => o.w.length || o.k.length || o.s.length || o.ses).sort((x, y) => x.m < y.m ? 1 : -1).slice(0, n + 1);
    return L.slice(0, n).map((o, i) => ({ m: o.m, w: mean(o.w), nW: o.w.length, k: mean(o.k), nK: o.k.length, p: mean(o.p), s: mean(o.s), ses: o.ses, vol: Math.round(o.vol),
      dw: L[i + 1]?.w.length && o.w.length ? mean(o.w) - mean(L[i + 1].w) : null }));
  }
  /* Régularité sur les 30 derniers jours, aujourd'hui compris. */
  function regularity(state, t) {
    const L = Array.from({ length: 30 }, (_, i) => state.entries[addDays(t, -i)] || {});
    return { w: L.filter(e => Number.isFinite(e.w)).length, k: L.filter(e => e.k > 0).length, ses: L.reduce((a, e) => a + daySessions(e).length, 0),
      s: mean(L.filter(e => e.s > 0).map(e => e.s)) };
  }
  /* Meilleure série de chaque exercice en répétitions avec charge (force estimée), les plus pratiqués d'abord. */
  function records(state, t, n = 8) {
    const R = {};
    for (const d of Object.keys(state.entries).filter(d => d <= t).sort())
      for (const g of daySessions(state.entries[d])) for (const o of g.x.filter(o => !o.m)) {
        const r = R[norm(o.n)] ||= { n: o.n, times: 0, best: null, d: null }; r.times++;
        for (const st of o.s) if (st[1] > 0 && st[0] > 0 && (!r.best || e1rm(st) > e1rm(r.best) + 1e-9)) { r.best = st; r.d = d; }
      }
    return Object.values(R).filter(r => r.best).sort((a, b) => b.times - a.times || (a.n < b.n ? -1 : 1)).slice(0, n)
      .map(r => ({ n: r.n, r: r.best[0], k: r.best[1], d: r.d, e: Math.round(e1rm(r.best)) }));
  }
  /* Tableur : une ligne par jour noté. o = { sep, dec, head, w(kg), l(cm) } ; les nombres suivent le séparateur décimal choisi. */
  function csv(state, t, o) {
    const en = state.entries, q = v => /[";\n,]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
    const num = (v, d = 1) => v == null || !Number.isFinite(v) ? '' : String(Math.round(v * 10 ** d) / 10 ** d).replace('.', o.dec);
    const rows = Object.keys(en).filter(d => d <= t && isDate(d)).sort().map(d => {
      const e = en[d], F = e.f?.length ? foodTotal(e.f) : null, S = daySessions(e), vol = volOf(e);
      return [d, num(Number.isFinite(e.w) ? o.w(e.w) : null), num(e.k > 0 ? e.k : null, 0), num(Number.isFinite(e.p) && e.k > 0 ? e.p : null, 0),
        num(F && !F.nc ? F.c : null, 0), num(F && !F.nc ? F.f : null, 0), num(e.s > 0 ? e.s : null, 0),
        num(Number.isFinite(e.t) ? o.l(e.t) : null), num(Number.isFinite(e.c) ? o.l(e.c) : null), num(Number.isFinite(e.h) ? o.l(e.h) : null),
        q(S.map(g => g.t).filter(Boolean).join(' + ')), num(S.reduce((a, g) => a + g.x.reduce((b, x) => b + x.s.length, 0), 0) || null, 0), num(vol ? o.w(vol) : null, 0)];
    }).filter(r => r.slice(1).some(Boolean));
    return '﻿' + [o.head.map(q), ...rows].map(r => r.join(o.sep)).join('\r\n') + '\r\n';
  }
  function badges(state, t) {
    const c = counts(state, t), dir = state.profile.goal !== 'recomp';
    return BADGES.filter(b => dir || b.k !== 'kg').map(b => ({ ...b, n: Math.min(c[b.k], b.of), ok: c[b.k] >= b.of }));
  }
  /* Ce que voient les amis : des scores de la semaine, jamais le poids ni les repas. */
  function friendStats(state, t) {
    const wk = monday(t), en = state.entries, c = counts(state, t), L = Array.from({ length: 7 }, (_, i) => addDays(wk, i)).filter(d => d <= t).map(d => en[d] || {});
    return { wk, day: t, today: en[t]?.s || 0, steps: L.reduce((a, e) => a + (e.s || 0), 0), sessions: L.reduce((a, e) => a + daySessions(e).length, 0), prot: L.filter(e => e.p >= state.plan.p).length,
      weigh: L.filter(e => Number.isFinite(e.w)).length, streak: c.streakNow, nb: badges(state, t).filter(b => b.ok).length };
  }
  /* Mon dino : seules ces clés existent (le dessin vient de tables, jamais de texte reçu). */
  const DINO = { c: ['vert', 'bleu', 'orange', 'violet', 'rose', 'rouge', 'jaune', 'turquoise', 'chocolat', 'gris', 'nuit', 'neige'],
    h: ['', 'bandeau', 'casquette', 'envers', 'bonnet', 'couronne', 'cowboy', 'casque', 'aureole'], y: ['', 'soleil', 'rondes', 'coeur'], k: ['', 'medaille', 'chaine', 'noeud', 'echarpe', 'ceinture'],
    m: ['haltere', '', 'eau', 'pomme', 'kettle', 'shaker', 'banane', 'ballon', 'or'] };
  const DINO_FREE = { c: ['vert', 'bleu', 'orange'], h: ['', 'bandeau', 'casquette'], y: [''], k: [''], m: ['haltere', '', 'eau', 'pomme'] };
  const DINO_DEF = { c: 'vert', h: 'bandeau', y: '', k: '', m: 'haltere' };
  function cleanDino(d, vip = true) { // sans Premium, un choix Premium redevient celui de base
    if (!d || typeof d !== 'object') return null;
    const o = {};
    for (const s in DINO) if (DINO[s].includes(d[s])) o[s] = vip || DINO_FREE[s].includes(d[s]) ? d[s] : DINO_DEF[s];
    return Object.keys(o).length ? o : null;
  }
  function sanitize(raw) {
    const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
    if (!raw || raw.app !== 'palier' || raw.v !== 1) return null;
    const p = raw.profile, t = raw.plan;
    if (!p || !t || !['perte', 'prise', 'recomp'].includes(p.goal) || !['h', 'f'].includes(p.sex)
      || !Object.hasOwn(ACTIVITY, p.activity) || !Object.hasOwn(GAIN_CAP, p.level)
      || !num(p.age, 18, 90) || !num(p.height, 130, 220) || !isDate(raw.planDate)) return null;
    if (p.goal !== 'recomp' && !num(p.target, 35, 300)) return null;
    if (!num(t.kcal, 1200, 10000) || !num(t.rate, -5, 5) || !['p', 'f', 'c', 'steps', 'tdee'].every(x => num(t[x], 0, 50000))) return null;
    const entries = {}, lim = { w: [35, 300], k: [0, 15000], p: [0, 1000], s: [0, 150000], t: [40, 200], c: [20, 70], h: [50, 200], z: [0, 16] };
    for (const [d, e] of Object.entries(raw.entries || {})) {
      if (!isDate(d) || !e) continue;
      const c = {};
      for (const f in lim) if (num(e[f], ...lim[f])) c[f] = e[f];
      const f = cleanItems(e.f, 100);
      if (f.length) { const T = foodTotal(f); Object.assign(c, { f, k: T.k, p: T.p }); } // c de l'entrée = tour de cou : on n'y met pas les glucides
      const tt = t => typeof t === 'string' ? t.trim().slice(0, 40) : '';
      setSessions(c, [{ t: tt(e.xt), x: cleanEx(e.x) }, ...(Array.isArray(e.x2) ? e.x2.slice(0, 9) : []).map(g => ({ t: tt(g?.t), x: cleanEx(g?.x) }))]);
      if (Object.keys(c).length) entries[d] = c;
    }
    const { goal, sex, activity, level, age, height, target } = p;
    const base = { goal, sex, activity, level, age, height, bf: num(p.bf, 4, 60) ? p.bf : null, ...(Object.hasOwn(DAILY, p.daily) ? { daily: p.daily, sports: cleanSports(p.sports) } : {}) };
    // Les premières versions avaient une date à la place du rythme : on reprend le rythme du plan.
    const pace = num(p.pace, 0.05, 5) ? p.pace : Math.max(0.05, Math.round(Math.abs(t.rate) * 20) / 20);
    return {
      app: 'palier', v: 1, entries, planDate: raw.planDate,
      recents: cleanItems(raw.recents, 40),
      meals: (Array.isArray(raw.meals) ? raw.meals : []).slice(0, 50).map(m => ({ n: String(m?.n ?? '').trim().slice(0, 60), ...([0, 1, 2, 3].includes(m?.m) ? { m: m.m } : {}), items: cleanItems(m?.items, 30) })).filter(m => m.n && m.items.length),
      recipes: (Array.isArray(raw.recipes) ? raw.recipes : []).slice(0, 50).map(cleanRecipe).filter(Boolean),
      ...(Array.isArray(raw.exo) && raw.exo.length ? { exo: cleanExo(raw.exo) } : {}),
      ...(Array.isArray(raw.tpl) ? { tpl: cleanTpl(raw.tpl) } : {}), // absent tant que les séances types n'ont jamais été créées
      profile: goal === 'recomp' ? base : { ...base, target, pace },
      plan: { kcal: t.kcal, p: t.p, f: t.f, c: t.c, steps: t.steps, tdee: t.tdee, rate: t.rate, weeks: num(t.weeks, 1, 5000) ? t.weeks : null, cv: t.cv === CALC_VERSION ? t.cv : 1 },
      ...(cleanDino(raw.dino) ? { dino: cleanDino(raw.dino) } : {}),
      ...(cleanTdays(raw.tdays) ? { tdays: cleanTdays(raw.tdays) } : {}),
      backupAt: isDate(raw.backupAt) ? raw.backupAt : null
    };
  }

  return { setCommon, dayPlan, trainDay, DINO, DINO_FREE, cleanDino, matchFood, plausible, realTdee, recal, months, lightWeek, regularity, records, csv, e1rm, exMode, EX_LIM, MUSCLES, cleanExo, muscleVolume, daySessions, setSessions, cleanTpl, COMMON_EN, EXTRA, EXTRA_EN, portions, spoony, cleanRecipe, recipeFood, pal, actOf, cleanSports, SPORT_MET, goalStatus, isDrink, merge, bodyFat, navy, dayFoods, COMMON, norm, itemTotal, foodTotal, foodIndex, searchFoods, offItem, cleanItem, CALC_VERSION, refWeight, waist, iso, addDays, diffDays, isDate, r1, mean, values, avg7, lastWeight, validate, macros, advice, paceZones, paceLevel, computePlan, weekly, projection, sanitize , cleanEx, lastEx, badges, friendStats, monday, BADGES};
})();
if (typeof module !== 'undefined') module.exports = Calc;
