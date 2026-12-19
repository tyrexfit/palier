/* ---------- Aliments ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); // noms venus d'une base ouverte ou d'un fichier
const STARTERS_EN = ["Egg, whole, cooked, hard-boiled", "Chicken, broilers or fryers, breast, meat only, cooked, roasted", "Rice, white, long-grain, regular, enriched, cooked", "Pasta, cooked, enriched, without added salt", "Cereals, oats, regular and quick, not fortified, dry", "Yogurt, Greek, plain, nonfat", "Bananas, raw", "Fish, tuna, light, canned in water, drained solids"];
const STARTERS = ["Oeuf dur", "Poulet, filet sans peau grillé/poêlé", "Riz blanc, cuit, sans sel ajouté", "Pâtes sèches, standard, cuites, sans sel ajouté", "Flocons d'avoine", "Fromage blanc, nature, 0% MG", "Banane, chair sans peau, crue", "Thon, au naturel, appertisé, égoutté"];
let index = null, offCtl = null, offAuto = 0, scanStop = null;
/* Saisie rapide par IA (fonction serveur « repas », déployée le 2026-12-16). Au lancement Premium : réservée aux abonnés. */
let aiOn = true;
const IAOK = 'palier.iaok'; // accord donné pour l'envoi à l'IA
// L'IA est réservée à Premium (dans l'appli des stores) : 10 analyses offertes pour la découvrir, puis la limite du serveur (30 par jour) avec Premium.
const IAN = 'palier.iaoffert', IA_FREE = 10;
const iaLeft = () => !ABO || premium ? Infinity : Math.max(0, IA_FREE - (+localStorage.getItem(IAN) || 0));
const iaLeftTxt = () => { const n = iaLeft(); return n ? txn(n, 'Encore {n} analyse offerte', 'Encore {n} analyses offertes') : tx('Tes analyses offertes sont utilisées'); };
const iaUse = () => { if (!ABO || premium) return; localStorage.setItem(IAN, String(IA_FREE - iaLeft() + 1)); const l = $('#wleft'); if (l) l.textContent = iaLeftTxt(); };
// aliments en plus, portions toutes prêtes et « Courants » de la langue choisie
const FX = () => lang === 'fr' ? { extra: Calc.EXTRA, common: Calc.COMMON, starters: STARTERS } : lang === 'fr-CA' ? ((q = self.FOODS?.['fr-CA'] || {}) => ({ extra: [...Calc.EXTRA, ...(q.rows || [])], common: { ...Calc.COMMON, ...q.common }, starters: q.starters || STARTERS, tags: q.tags }))() : lang === 'en' ? { extra: Calc.EXTRA_EN, common: Calc.COMMON_EN, starters: STARTERS_EN } : { extra: [], common: {}, starters: [], ...self.FOODS?.[lang] };
const foodIndex = () => index ||= (Calc.setCommon(FX().common, FX().tags), Calc.foodIndex([...foodTable(), ...FX().extra], Object.keys(FX().common)));
const SLOTS = ['Petit-déj', 'Déjeuner', 'Dîner', 'Collations'], TO = ['au petit-déj', 'au déjeuner', 'au dîner', 'aux collations']; // traduits à l'affichage
/* Photo d'un repas : réduite sur le téléphone (1024 px, JPEG) avant l'envoi, soit 100 à 300 Ko au lieu de plusieurs Mo.
   Renvoie le JPEG en base64, ou null si le navigateur ne sait pas lire l'image. */
async function shrinkPhoto(file, max = 1024) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * r)); c.height = Math.max(1, Math.round(img.naturalHeight * r));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8).split(',')[1] || null;
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
/* Open Food Facts : nom du produit et site dans la langue de l'app. */
const OFF_FIELDS = () => `product_name,product_name_${lang.slice(0, 2)},brands,nutriments,serving_quantity,countries`;
// Pays de la personne au format d'Open Food Facts (« en:france ») : ses produits passent en premier dans les marques.
let offPays;
const offCountry = () => offPays !== undefined ? offPays : (offPays = (() => {
  const r = (navigator.languages || [navigator.language]).map(l => /-([A-Za-z]{2})$/.exec(l || '')?.[1]?.toUpperCase()).find(Boolean)
    || { fr: 'FR', 'fr-CA': 'CA', es: 'ES', pt: 'BR', de: 'DE', it: 'IT', nl: 'NL', pl: 'PL', tr: 'TR' }[lang];
  if (!r) return null;
  const x = { TR: 'turkey', CZ: 'czech-republic' }[r]; if (x) return 'en:' + x;
  try { return 'en:' + new Intl.DisplayNames(['en'], { type: 'region' }).of(r).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, ''); } catch { return null; }
})());
function repas() {
  if (food) return foodView();
  const pl = Calc.dayPlan(state, day), all = Calc.dayFoods(state.entries[day]).map((it, i) => ({ it, i })), tot = Calc.foodTotal(all.map(x => x.it));
  const left = pl.kcal - tot.k, pLeft = pl.p - tot.p, prev = Calc.dayFoods(state.entries[Calc.addDays(day, -1)]);
  const bar = (v, g) => `<div class="meter"><i style="width:${Math.min(100, v / g * 100)}%"></i></div>`;
  const of = m => all.filter(x => x.it.m === m), rest = all.filter(x => x.it.m === undefined);
  const rows = L => L.map(x => foodRow(x.it, `data-i="${x.i}"`)).join(''), now = (h => h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2)(new Date().getHours()), favs = state.meals || [], favOf = m => favs.map((f, j) => ({ f, j })).filter(x => (x.f.m ?? now) === m).slice(0, 6);
  view.innerHTML = `${dayNav()}${sumCards(tot, pl)}`
    + `
    ${SLOTS.map((n, m) => { const L = of(m), y = prev.filter(x => x.m === m), k = Calc.foodTotal(L.map(x => x.it)).k;
      return `<section class="card slot" data-slot="${m}"><button class="shead" data-add="${m}" aria-label="${tx('Ajouter ' + TO[m])}"><span><b>${tx(n)}</b>${L.length ? `<small>${nf(k)} kcal</small>` : ''}</span><i class="plus" aria-hidden="true">+</i></button>${rows(L)}${
        L.length ? `<button class="link small" data-keep="${m}">${tx('Enregistrer en favori')}</button>` : `${y.length ? `<button class="link small" data-yest="${m}">${tx('Comme la veille ({k} kcal)', { k: nf(Calc.foodTotal(y).k) })}</button>` : ''}${favOf(m).length ? `<div class="chips favs">${favOf(m).map(({ f, j }) => `<button data-fav="${j}" data-fm="${m}" aria-label="${tx('Ajouter le favori {n}', { n: esc(f.n) })}"><span aria-hidden="true">★</span> ${esc(f.n)}</button>`).join('')}</div>` : ''}`}</section>`; }).join('')}
    ${rest.length ? `<section class="card slot"><div class="shead"><span><b>${tx('Autres')}</b></span></div>${rows(rest)}</section>` : ''}
    <button class="btn link" id="tot" style="background:none">${tx('Noter juste un total')}</button>`;
  $('#mswap').onclick = () => { try { localStorage.getItem(MACMODE) ? localStorage.removeItem(MACMODE) : localStorage.setItem(MACMODE, 'reste'); } catch { /* stockage plein */ } render(false); };
  bindNav();
  const open = f => { food = f; render(); }, list = all.map(x => x.it);
  view.querySelectorAll('[data-add]').forEach(b => b.onclick = () => open({ v: 'search', q: '', m: +b.dataset.add }));
  view.querySelectorAll('[data-i]').forEach(b => b.onclick = () => open({ v: 'item', it: { ...list[b.dataset.i] }, i: +b.dataset.i, m: list[b.dataset.i].m }));
  view.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { const f = favs[b.dataset.fav], m = +b.dataset.fm; if (putFoods(day, [...list, ...f.items.map(x => ({ ...x, m }))])) { toast(tx('{n} ajouté', { n: f.n })); render(false); } });
  view.querySelectorAll('[data-keep]').forEach(b => b.onclick = () => open({ v: 'meal', m: +b.dataset.keep }));
  view.querySelectorAll('[data-yest]').forEach(b => b.onclick = () => { if (putFoods(day, [...list, ...prev.filter(x => x.m === +b.dataset.yest).map(x => ({ ...x }))])) { toast(tx('Repas repris')); render(false); } });
  $('#tot').onclick = () => { const h = new Date().getHours(); open({ v: 'item', own: true, it: { n: tx('Repas'), g: null, k: NaN, p: NaN }, m: h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2 }); };
}
const qty = it => `${num1(it.g)} ${it.u || 'g'}`;
/* Haut de Repas : carte Calories, puis carte Glucides / Lipides / Protéines.
   ⇄ alterne entre « mangé / objectif » et « reste à manger » (choix mémorisé). */
const MACMODE = 'palier.macmode';
function sumCards(tot, pl) {
  const rest = localStorage.getItem(MACMODE) === 'reste', left = pl.kcal - tot.k;
  const bar = (v, g) => `<div class="meter${v > g * 1.05 ? ' over' : ''}"><i style="width:${Math.min(100, v / g * 100)}%"></i></div>`;
  const col = ([l, v, g]) => { const d = g - v;
    return `<div><p class="lab">${l}</p><p class="val">${rest ? `<b>${nf(Math.abs(d))} g</b> <span>${d >= 0 ? tx('restants') : tx('en trop')}</span>` : `<b>${nf(v)} g</b> <span>/ ${nf(g)}</span>`}</p>${bar(v, g)}</div>`; };
  return `<section class="card sum"><p class="lab">${tx('Calories')}${pl.day ? ` <span class="dtag">${pl.day === 'train' ? tx('Jour de séance') : tx('Jour de repos')}</span>` : ''}</p><div class="row between"><p class="val big2"><b>${nf(tot.k)} kcal</b> <span>/ ${nf(pl.kcal)}</span></p>
      <p class="val"><b>${nf(Math.abs(left))}</b> <span>${left >= 0 ? tx('restantes') : tx('en trop')}</span></p></div>${bar(tot.k, pl.kcal)}</section>
    <section class="card sum mac3"><button class="swap" id="mswap" aria-pressed="${rest}" aria-label="${rest ? tx('Afficher ce que j’ai mangé') : tx('Afficher ce qu’il me reste')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg></button>
      <div class="cols">${[[tx('Glucides'), tot.c, pl.c], [tx('Lipides'), tot.f, pl.f], [tx('Protéines'), tot.p, pl.p]].map(col).join('')}</div>
      ${tot.nc ? `<p class="small mut" style="margin-top:12px">${txn(tot.nc, '{n} aliment sans glucides ou lipides connus : touche-le pour les ajouter.', '{n} aliments sans glucides ou lipides connus : touche-les pour les ajouter.')}</p>` : ''}</section>`;
}
/* « P 20 g · G 30 g · L 5 g » : protéines, glucides, lipides (ceux qui sont connus). */
const pgl = (t, fmt = nf) => [[tx('P'), t.p], [tx('G'), t.c], [tx('L'), t.f]].filter(([, v]) => v != null).map(([l, v]) => `${l} ${fmt(v)} g`).join(' · ');
const foodRow = (it, attr) => { const t = Calc.itemTotal(it); return `<button class="frow" ${attr}><span>${esc(it.n)}<small>${it.g == null ? tx('Total noté') : qty(it)} · ${pgl(t)}</small></span><b>${nf(t.k)} kcal</b></button>`; };
const pickRow = (f, attr) => `<button class="frow" ${attr}><span>${esc(f.n)}<small>${tx('Pour 100 g :')} ${pgl(f, num1)}${f.doubt ? tx(', valeurs à vérifier') : ''}</small></span><b>${nf(f.k)} kcal</b></button>`;
function putFoods(d, items) {
  const before = state.entries[d], e = { ...before };
  delete e.f; delete e.k; delete e.p;
  if (items.length) { const T = Calc.foodTotal(items); Object.assign(e, { f: items, k: T.k, p: T.p }); }
  if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
  if (save()) {
    if (items.length > (before?.f?.length || 0)) { // protéines du jour atteintes avec ce repas : Rex le dit
      const goal = Calc.dayPlan(state, d).p, hit = d === today() && (before?.p || 0) < goal && (e.p || 0) >= goal;
      dinoReact(hit ? 'dance' : 'eat', hit ? tx('Protéines du jour : objectif atteint 💪') : undefined);
    }
    return true;
  }
  if (before) state.entries[d] = before; else delete state.entries[d];
  return false;
}
function foodView() {
  const head = t => `<div class="row day" style="margin-bottom:16px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${t}</h1></div>`;
  const m0 = food.m, withM = x => m0 === undefined ? x : { ...x, m: m0 };
  const rd = food.rd; // recette en cours : la recherche ajoute à la recette, pas à la journée
  const leave = f => { offCtl?.abort(); clearTimeout(offAuto); scanStop?.(); if (rd && !f) f = { v: 'recipe' }; food = f && { m: m0, ...(rd && !f.out ? { rd } : {}), ...f }; render(); if (!f) $(`[data-slot="${m0}"]`)?.scrollIntoView({ block: 'center' }); };
  const list = Calc.dayFoods(state.entries[day]);
  // Quantité proposée : celle de la dernière fois, sinon la première portion toute prête, sinon 100 g (250 ml pour une boisson)
  const pick = f => leave({ v: 'item', q: food.q, it: { n: f.n, g: f.g ?? (state.recents || []).find(r => r.n === f.n)?.g ?? Calc.portions(f.n)[0]?.[1] ?? (Calc.isDrink(f.n) ? 250 : 100), k: f.k, p: f.p, ...(f.c != null ? { c: f.c } : {}), ...(f.f != null ? { f: f.f } : {}), ...(f.u || (f.g == null && Calc.isDrink(f.n)) ? { u: 'ml' } : {}) }, doubt: f.doubt, serv: f.serv });
  ({ search: fSearch, item: fItem, meal: fMeal, show: fShow, scan: fScan, recipe: fRecipe, write: fWrite })[food.v]();

  function fSearch() {
    const meals = rd ? [] : state.meals || [], rec = state.recents || [], recs = rd ? [] : (state.recipes || []).map((r, i) => ({ ...Calc.recipeFood(r), i })).filter(x => x.n);
    view.innerHTML = `${head(rd ? tx('Ajouter un ingrédient') : m0 === undefined ? tx('Ajouter') : tx('Ajouter ' + TO[m0]))}<form novalidate role="search"><div class="q" style="margin:0"><div class="field"><input id="fq" type="search" enterkeyhint="search" autocomplete="off" aria-label="${tx('Nom de l’aliment')}" placeholder="${tx('Riz, poulet, skyr…')}" value="${esc(food.q)}"></div></div><button type="button" class="scanb" id="scan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>${tx('Scanner')}</button></form><div id="res"></div>`;
    const q = $('#fq'), res = $('#res');
    $('#fb').onclick = () => leave(null);
    $('#scan').onclick = () => leave({ v: 'scan', q: food.q });
    const draw = () => {
      clearTimeout(offAuto);
      food.q = q.value; const s = q.value.trim(); let h = '', hits = [], basics = [];
      if (!foodsReady()) {
        res.innerHTML = `<p class="mut" role="status" style="padding:20px 0;text-align:center">${tx('Chargement des aliments…')}</p>`;
        loadFoods().then(() => { if (q.isConnected) draw(); }, () => {
          if (!q.isConnected) return;
          res.innerHTML = `<p role="status" style="padding:20px 0 12px;text-align:center">${tx('Les aliments n’ont pas pu se charger. Vérifie ta connexion.')}</p><button class="btn ghost" id="fre">${tx('Réessayer')}</button>`;
          $('#fre').onclick = draw;
        });
        return;
      }
      foodIndex();
      if (!s) {
        if (!rd) h += `<button class="aib" id="ia"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg><span><b>${tx('Décrire mon repas')}${aiOn ? '' : ` <i class="pbadge">${tx('Bientôt')}</i>`}</b><small>${tx('« 3 œufs, 2 tartines, un café au lait »')}</small></span></button>`
          + (aiOn && Cloud.session() ? `<label class="aib" id="iph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.6l1.6-2h6.6l1.6 2h2.6A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.8" r="3.6"/></svg><span><b>${tx('Photo de mon repas')}</b><small>${tx('Prends ton assiette, Dinokal retrouve les aliments')}</small></span><input type="file" accept="image/*" id="iphf" hidden></label>`
            : `<button class="aib" id="iph"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.6l1.6-2h6.6l1.6 2h2.6A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.8" r="3.6"/></svg><span><b>${tx('Photo de mon repas')}${aiOn ? '' : ` <i class="pbadge">${tx('Bientôt')}</i>`}</b><small>${tx('Prends ton assiette, Dinokal retrouve les aliments')}</small></span></button>`);
        if (recs.length) h += `<h2>${tx('Mes recettes')}</h2><section class="card list">${recs.map((f, i) => `<div class="mrow">${pickRow(f, `data-rc="${i}"`)}<button class="plus" data-re="${i}" aria-label="${tx('Modifier la recette {n}', { n: esc(f.n) })}">✎</button></div>`).join('')}</section>`;
        if (meals.length) h += `<h2>${tx('Mes favoris')}</h2><section class="card list">${meals.map((m, i) => { const t = Calc.foodTotal(m.items); return `<div class="mrow">${`<button class="frow" data-ml="${i}"><span>${esc(m.n)}<small>${pgl(t)}</small></span><b>${nf(t.k)} kcal</b></button>`}<button class="plus" data-ma="${i}" aria-label="${tx('Ajouter {n}', { n: esc(m.n) })}">+</button></div>`; }).join('')}</section>`;
        if (rec.length) h += `<h2>${tx('Récents')}</h2><section class="card list">${rec.slice(0, 15).map((f, i) => `<div class="mrow">${foodRow(f, `data-r="${i}"`)}<button class="plus" data-ra="${i}" aria-label="${tx('Ajouter {n}', { n: `${esc(f.n)}, ${qty(f)}` })}">+</button></div>`).join('')}</section>`;
        if (rec.length < 5) { basics = FX().starters.filter(n => !rec.some(r => r.n === n)).map(n => index.find(f => f.n === n)).filter(Boolean); h += `<h2>${tx('Courants')}</h2><section class="card list">${basics.map((f, i) => pickRow(f, `data-b="${i}"`)).join('')}</section>`; }
      } else {
        const own = [...recs, ...rec.filter(r => !recs.some(x => x.n === r.n))];
        const mine = Calc.searchFoods(Calc.foodIndex(own.map(f => [f.n, f.k, f.p]), []), s, 4).map(f => own.find(r => r.n === f.n));
        hits = [...mine, ...Calc.searchFoods(index, s).filter(f => !mine.some(m => m.n === f.n))];
        if (hits.length) h += `<p class="mut small" style="margin:16px 0 8px">${tx('Choisis cru ou cuit, comme tu l’as pesé.')}</p><section class="card list">${hits.map((f, i) => pickRow(f, `data-h="${i}"`)).join('')}</section>`;
        h += `<div id="off"><button class="btn ghost" id="go" style="margin-top:16px">${tx('Chercher « {q} » dans les marques', { q: esc(s.slice(0, 30)) })}</button></div>`;
        // La table de base ne trouve presque rien (une marque, un produit précis) : on cherche dans les marques sans attendre le bouton
        if (s.length >= 3 && hits.length < 3 && navigator.onLine) offAuto = setTimeout(() => $('#go')?.click(), 700);
      }
      h += `<div class="row" style="justify-content:center;gap:4px;flex-wrap:wrap"><button class="btn link" id="own" style="background:none;width:auto">${tx('Créer un aliment')}</button>${rd ? '' : `<button class="btn link" id="newrec" style="background:none;width:auto">${tx('Créer une recette')}</button>`}</div>`;
      if (s) h += `<p class="mut small" style="margin-top:8px">${tx('Aliments simples : table Ciqual de l’Anses. Marques : {off}, remplie par des bénévoles. Seul le mot cherché est envoyé.', { off: `<a href="https://${({ en: 'world', 'fr-CA': 'ca-fr', pt: 'br' })[lang] || lang}.openfoodfacts.org" target="_blank" rel="noopener" style="color:inherit">Open Food Facts</a>` })}</p>`;
      res.innerHTML = h;
      res.querySelectorAll('[data-h]').forEach(b => b.onclick = () => pick(hits[b.dataset.h]));
      res.querySelectorAll('[data-b]').forEach(b => b.onclick = () => pick(basics[b.dataset.b]));
      res.querySelectorAll('[data-ra]').forEach(b => b.onclick = () => { const x = rec[b.dataset.ra]; if (rd) { rd.items.push({ ...x }); toast(tx('Ajouté à la recette')); return leave(null); } if (putFoods(day, [...list, withM({ ...x })])) { toast(tx('Ajouté')); leave(null); } });
      res.querySelectorAll('[data-rc]').forEach(b => b.onclick = () => { const f = recs[b.dataset.rc]; pick({ ...f, serv: f.g }); });
      res.querySelectorAll('[data-re]').forEach(b => b.onclick = () => { const r = state.recipes[recs[b.dataset.re].i]; leave({ v: 'recipe', rd: { ...r, items: r.items.map(x => ({ ...x })), at: recs[b.dataset.re].i } }); });
      if ($('#newrec')) $('#newrec').onclick = () => leave({ v: 'recipe', rd: { n: s, g: NaN, items: [] } });
      res.querySelectorAll('[data-r]').forEach(b => b.onclick = () => pick(rec[b.dataset.r]));
      res.querySelectorAll('[data-ml]').forEach(b => b.onclick = () => leave({ v: 'show', m: +b.dataset.ml }));
      res.querySelectorAll('[data-ma]').forEach(b => b.onclick = () => addMeal(meals[b.dataset.ma]));
      $('#own').onclick = () => leave({ v: 'item', q: food.q, own: true, it: { n: s, g: 100, k: NaN, p: NaN } });
      if ($('#go')) $('#go').onclick = () => brands(s, pick);
      if ($('#ia')) $('#ia').onclick = () => leave({ v: 'write' });
      if ($('#iphf')) $('#iphf').onchange = async e => { const f = e.target.files?.[0]; if (!f) return; const img = await shrinkPhoto(f); if (!img) return toast(tx('Je n’arrive pas à lire cette photo. Essaie avec une autre.')); leave({ v: 'write', w: { text: '', items: null, img, go: true } }); };
      else if ($('#iph')) $('#iph').onclick = () => leave({ v: 'write' });
    };
    q.oninput = () => { offCtl?.abort(); draw(); };
    view.querySelector('form').onsubmit = e => { e.preventDefault(); q.blur(); if (q.value.trim()) $('#go')?.click(); };
    draw(); if (!food.q) q.focus();
  }
  async function brands(s, pick) {
    const box = $('#off'); box.innerHTML = `<p class="mut" style="padding:20px 0;text-align:center" role="status">${tx('Recherche en cours…')}</p>`;
    offCtl?.abort(); const ctl = offCtl = new AbortController(), timer = setTimeout(() => ctl.abort('lent'), 12000);
    const fail = m => { box.innerHTML = `<p style="padding:20px 0 12px;text-align:center" role="status">${m}</p><button class="btn ghost" id="go">${tx('Réessayer')}</button>`; $('#go').onclick = () => brands(s, pick); };
    try {
      const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(s.replace(/[^\p{L}\p{N}%' -]/gu, ' '))}&langs=${lang.slice(0, 2)}&page_size=40&sort_by=-unique_scans_n&fields=${OFF_FIELDS()}`, { signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      // Les plus scannés d'abord (les produits connus), et parmi eux ceux vendus dans le pays de la personne
      const P = offCountry(), H = ((await r.json()).hits || []).sort((a, b) => !!b.countries?.includes(P) - !!a.countries?.includes(P));
      const seen = new Set(), L = H.map(h => Calc.offItem(h, lang)).filter(f => f && !seen.has(f.n + f.k) && seen.add(f.n + f.k)).slice(0, 15);
      if (!box.isConnected) return;
      if (!L.length) return fail(tx('Aucun produit avec des valeurs complètes. Essaie un autre nom, ou crée l’aliment avec son étiquette.'));
      box.innerHTML = `<h2>${tx('Marques')}</h2><section class="card list">${L.map((f, i) => pickRow(f, `data-o="${i}"`)).join('')}</section>`;
      box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const f = L[b.dataset.o]; pick({ ...f, serv: f.g }); });
    } catch { if (box.isConnected && (!ctl.signal.aborted || ctl.signal.reason === 'lent')) fail(navigator.onLine ? tx('La base des marques ne répond pas.') : tx('Tu es hors connexion. Les aliments simples restent disponibles.')); }
    finally { clearTimeout(timer); }
  }
  /* Saisie rapide : l'IA (fonction serveur « repas ») découpe le texte en aliments + quantités ;
     chaque aliment est ensuite retrouvé dans la table de l'app (Ciqual / USDA). L'estimation de l'IA (pour 100 g) sert à écarter
     un résultat invraisemblable, et de secours quand la table n'a rien d'approchant (plat maison, poke bowl…). */
  function fWrite() {
    if (!aiOn) {
      view.innerHTML = `${head(tx('Décrire mon repas'))}<section class="card soon"><p class="pbadge">${tx('Bientôt dans Dinokal Premium')}</p>
        <p style="margin:12px 0">${tx('Écris ou dicte ton repas comme tu le dirais à un ami :')}</p><p class="soonq">${tx('« 3 œufs brouillés, 2 tartines beurrées et un café au lait »')}</p>
        <p style="margin:12px 0 0">${tx('Dinokal retrouve chaque aliment et sa quantité. Tu vérifies, et c’est noté en quelques secondes.')}</p></section>
        <button class="btn" id="wok" style="margin-top:16px">${tx('Compris')}</button>`;
      $('#fb').onclick = $('#wok').onclick = () => leave({ v: 'search', q: '' });
      return;
    }
    // Accord explicite avant le premier envoi à l'IA (règle Apple 5.1.2 : partage avec une IA tierce). Rien ne part avant « J’accepte ».
    if (Cloud.session() && !localStorage.getItem(IAOK)) {
      view.innerHTML = `${head(tx('Décrire mon repas'))}<section class="card"><h2 style="margin-top:0">${tx('Avant ta première analyse')}</h2>
        <p style="margin:12px 0">${tx('Pour reconnaître tes aliments, ton texte ou ta photo passe par le serveur Dinokal jusqu’à l’IA Claude d’Anthropic, qui renvoie la liste des aliments.')}</p>
        <p style="margin:0">${tx('Dinokal ne garde ni le texte ni la photo, et Anthropic ne s’en sert pas pour entraîner son IA.')}</p></section>
        <button class="btn" id="iaok" style="margin-top:16px">${tx('J’accepte')}</button><button class="btn ghost" id="iano" style="margin-top:12px">${tx('Non merci')}</button>`;
      $('#iaok').onclick = () => { localStorage.setItem(IAOK, '1'); fWrite(); };
      $('#fb').onclick = $('#iano').onclick = () => { delete food.w; leave({ v: 'search', q: '' }); };
      return;
    }
    const w = food.w ||= { text: '', items: null }, unitOf = f => f.u || (Calc.isDrink(f.n) ? 'ml' : 'g');
    view.innerHTML = `${head(tx('Décrire mon repas'))}${Cloud.session() ? `<form novalidate id="wf">
      ${w.img ? `<div class="wph"><img src="data:image/jpeg;base64,${w.img}" alt="${tx('Photo de ton repas')}"><button type="button" class="del" id="wpx" aria-label="${tx('Retirer la photo')}">×</button></div>` : ''}
      <div class="field area"><textarea id="wt" rows="${w.img ? 2 : 3}" maxlength="500" aria-label="${w.img ? tx('Précisions sur la photo') : tx('Ce que tu as mangé')}" placeholder="${w.img ? tx('Précisions si tu veux : « 200 g de riz », « sans sauce »') : tx('Ex. : 3 œufs brouillés, 2 tartines de pain complet beurrées, un café au lait')}">${esc(w.text)}</textarea></div>
      <p class="small mut" style="margin:8px 0 16px">${w.img ? tx('Les quantités sont estimées sur la photo : tu les vérifies ensuite.') : tx('Écris-le, ou dicte-le avec le micro du clavier. Les quantités aident : « 150 g de riz ».')}</p>
      ${w.img ? '' : `<label class="btn ghost wpb" style="margin-bottom:12px"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.6l1.6-2h6.6l1.6 2h2.6A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="12.8" r="3.6"/></svg>${tx('Prendre une photo')}<input type="file" accept="image/*" id="wpf" hidden></label>`}
      <button class="btn" id="wgo">${tx('Analyser')}</button>${iaLeft() < Infinity ? `<p class="small mut" id="wleft" style="text-align:center;margin-top:8px">${iaLeftTxt()}</p>` : ''}</form><div id="wres" aria-live="polite"></div>`
      : `<p style="margin-bottom:16px">${tx('La saisie rapide a besoin d’un compte Dinokal, pour éviter les abus. Il est gratuit et sauvegarde aussi tes données.')}</p><button class="btn" id="lin">${tx('Créer un compte ou me connecter')}</button>`}`;
    $('#fb').onclick = () => leave({ v: 'search', q: '' });
    if ($('#lin')) { $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return; }
    const ta = $('#wt'), res = $('#wres'), go = $('#wgo');
    ta.oninput = () => { w.text = ta.value; };
    if ($('#wpx')) $('#wpx').onclick = () => { delete w.img; w.items = null; fWrite(); };
    if ($('#wpf')) $('#wpf').onchange = async e => { const f = e.target.files?.[0]; if (!f) return; const img = await shrinkPhoto(f); if (!img) return toast(tx('Je n’arrive pas à lire cette photo. Essaie avec une autre.')); w.img = img; w.items = null; fWrite(); };
    const kc = x => Calc.itemTotal({ g: x.g, k: x.hits[x.sel].k, p: x.hits[x.sel].p }).k;
    const sum = () => { const ok = w.items.filter(x => x.hits.length && x.g > 0); return { n: ok.length, k: ok.reduce((a, x) => a + kc(x), 0) }; };
    const foot = () => { const t = sum(); $('#wadd').disabled = !t.n; $('#wadd').textContent = t.n ? tx('Ajouter ({n} · {k} kcal)', { n: t.n, k: nf(t.k) }) : tx('Ajouter'); };
    const draw = () => {
      if (!w.items) { res.innerHTML = ''; return; }
      if (!w.items.length) { res.innerHTML = `<p style="margin-top:20px">${w.img ? tx('Je n’ai pas reconnu d’aliment sur la photo. Essaie de plus près et bien éclairé, ou écris ce que tu as mangé.') : tx('Je n’ai pas reconnu d’aliment. Essaie avec des quantités : « 2 œufs, 150 g de riz ».')}</p>`; return; }
      res.innerHTML = `<h2>${tx('Vérifie avant d’ajouter')}</h2><section class="card list">${w.items.map((x, i) => `<div class="airow"><small class="mut">${quote(esc(x.t))}</small>${x.hits.length ? `
        <select data-s="${i}" aria-label="${tx('Aliment pour « {t} »', { t: esc(x.t) })}">${x.hits.map((f, j) => `<option value="${j}"${j === x.sel ? ' selected' : ''}>${esc(f.n)}</option>`).join('')}</select>
        <div class="airow-q"><div class="field"><input data-g="${i}" inputmode="decimal" autocomplete="off" aria-label="${tx('Quantité')}" value="${x.g}"><span>${unitOf(x.hits[x.sel])}</span></div><b data-k="${i}">${nf(kc(x))} kcal</b><button type="button" class="del" data-x="${i}" aria-label="${tx('Retirer {n}', { n: esc(x.t) })}">×</button></div>`
        : `<div class="airow-q"><span class="small" style="flex:1">${tx('Pas trouvé dans la table : ajoute-le ensuite avec la recherche.')}</span><button type="button" class="del" data-x="${i}" aria-label="${tx('Retirer {n}', { n: esc(x.t) })}">×</button></div>`}</div>`).join('')}</section>
        <p class="small mut" style="margin:8px 0 16px">${tx('Quantités estimées : corrige-les si tu as pesé.')}</p><button class="btn" id="wadd"></button>`;
      foot();
      res.querySelectorAll('[data-s]').forEach(el => el.onchange = () => { const x = w.items[el.dataset.s]; x.sel = +el.value; draw(); });
      res.querySelectorAll('[data-g]').forEach(el => el.oninput = () => { const x = w.items[el.dataset.g], v = parseFloat(el.value.replace(',', '.')); x.g = Number.isFinite(v) && v > 0 ? Math.min(v, 5000) : 0; res.querySelector(`[data-k="${el.dataset.g}"]`).textContent = `${nf(x.g ? kc(x) : 0)} kcal`; foot(); });
      res.querySelectorAll('[data-x]').forEach(el => el.onclick = () => { w.items.splice(+el.dataset.x, 1); draw(); });
      $('#wadd').onclick = () => {
        const add = w.items.filter(x => x.hits.length && x.g > 0).map(x => { const f = x.hits[x.sel]; return withM({ n: f.n, g: x.g, k: f.k, p: f.p, ...(f.c != null ? { c: f.c } : {}), ...(f.f != null ? { f: f.f } : {}), ...(unitOf(f) === 'ml' ? { u: 'ml' } : {}) }); });
        if (add.length && putFoods(day, [...list, ...add])) { toast(add.length > 1 ? tx('{n} aliments ajoutés', { n: add.length }) : tx('Ajouté')); leave(null); }
      };
    };
    $('#wf').onsubmit = async e => {
      e.preventDefault(); const t = ta.value.trim(); if (!t && !w.img) return ta.focus();
      if (!iaLeft()) { // les 10 analyses offertes sont faites
        res.innerHTML = `<section class="card" style="margin-top:20px"><span class="pbadge">${CROWN} Premium</span><p style="margin:8px 0">${tx('Tu as utilisé tes 10 analyses offertes. Avec Premium, tu en as 30 par jour. Sinon, ajoute tes aliments avec la recherche ou le scan du code-barres.')}</p><button class="btn" data-abo>${tx('Découvrir Premium')}</button></section>`;
        res.querySelector('[data-abo]').onclick = aboOpen; return;
      }
      ta.blur(); go.disabled = true; go.textContent = tx('Analyse en cours…');
      try {
        const [got] = await Promise.all([Cloud.mealText(t, lang, w.img), foodsReady() ? null : loadFoods()]);
        iaUse();
        if (!go.isConnected) return;
        // Mes aliments récents d'abord (ce que je mange vraiment), puis la table
        const rec = state.recents || [], mine = Calc.foodIndex(rec.map(f => [f.n, f.k, f.p]), []), idx = foodIndex();
        const n2 = v => Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : null;
        w.items = got.map(x => {
          const est = Number.isFinite(x.k) && x.k >= 0 && x.k <= 900 && Number.isFinite(x.p) ? { k: Math.round(x.k), p: n2(x.p), c: n2(x.c), f: n2(x.f) } : null;
          const a = Calc.searchFoods(mine, x.q, 2).map(f => rec.find(r => r.n === f.n)).filter(f => Calc.plausible(f, est));
          const b = Calc.matchFood(idx, x.q, est, 6).filter(f => !a.some(m => m.n === f.n));
          const E = est && { n: tx('{n} (estimation)', { n: x.q.charAt(0).toUpperCase() + x.q.slice(1) }), k: est.k, p: est.p ?? 0, ...(est.c != null ? { c: est.c } : {}), ...(est.f != null ? { f: est.f } : {}) };
          // L'estimation passe en tête si la table n'a rien de crédible, sinon elle reste proposée en dernier
          const good = [...a, ...b].filter(f => Calc.plausible(f, est)), hits = !E ? [...a, ...b] : good.length ? [...good.slice(0, 5), E] : [E, ...b.slice(0, 3)];
          return { t: x.t, g: x.g, sel: 0, hits: hits.slice(0, 6) };
        });
        draw(); res.scrollIntoView({ block: 'start', behavior: 'smooth' });
      } catch (err) {
        if (!go.isConnected) return;
        res.innerHTML = `<p role="alert" style="margin-top:20px">${err.kind === 'rate' ? tx('Tu as atteint la limite d’analyses pour aujourd’hui. Reviens demain, ou ajoute tes aliments avec la recherche.') : err.kind === 'offline' ? tx('Pas de connexion : réessaie quand tu as du réseau.') : err.kind === 'signedout' || err.kind === 'auth' ? tx('Ta session a expiré : reconnecte-toi dans Profil.') : tx('L’analyse n’a pas marché. Réessaie dans un moment.')}</p>`;
      } finally { if (go.isConnected) { go.disabled = false; go.textContent = tx('Analyser'); } }
    };
    draw();
    if (w.go) { delete w.go; $('#wf').requestSubmit(); } else if (!w.items && !w.text && !w.img) ta.focus();
  }
  function fScan() {
    view.innerHTML = `${head(tx('Scanner un produit'))}<div class="scan"><video id="sv" playsinline muted aria-label="${tx('Caméra')}"></video><i class="frame" aria-hidden="true"></i></div>
      <p class="small" id="ss" role="status" style="text-align:center;margin:12px 0 0;min-height:2.9em">${tx('Vise le code-barres du paquet.')}</p>
      <form novalidate id="sf"><div class="q" style="margin-top:8px"><label for="sc">${tx('Ou tape les chiffres sous le code-barres')}</label><div class="field"><input id="sc" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="3017620422003"></div></div><div id="sx"></div><button class="btn ghost" style="margin-top:12px">${tx('Chercher ce code')}</button></form>
      <p class="mut small" style="margin-top:16px">${tx('Produits : Open Food Facts, rempli par des bénévoles. Seul le code est envoyé, l’image de la caméra reste sur ton téléphone.')}</p>`;
    $('#fb').onclick = () => leave({ v: 'search', q: food.q || '' });
    const msg = t => { $('#ss').textContent = t; };
    let busy = false, stream = null, timer = null, alive = true;
    scanStop = () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); stream = null; scanStop = null; };
    async function lookup(code) {
      if (busy) return; busy = true; $('#sx').innerHTML = ''; msg(tx('Code {c} : recherche du produit…', { c: code })); navigator.vibrate?.(40);
      try {
        const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=${OFF_FIELDS()}`);
        if (!alive) return;
        const j = r.status === 404 ? {} : r.ok ? await r.json() : Promise.reject(r.status), f = j.status === 1 ? Calc.offItem(j.product, lang) : null;
        if (f) return pick({ ...f, serv: f.g });
        msg(j.status === 1 ? tx('Ce produit est connu, mais ses valeurs sont incomplètes.') : tx('Le code {c} n’est pas dans la base.', { c: code }));
        // Le produit manque (ou ses valeurs) : on propose aussi de le compléter sur Open Food Facts, pour le prochain qui le scannera
        const site = `https://${({ en: 'world', 'fr-CA': 'ca-fr', pt: 'br' })[lang] || lang}.openfoodfacts.org/cgi/product.pl?type=${j.status === 1 ? 'edit' : 'add'}&code=${code}`;
        $('#sx').innerHTML = `<button type="button" class="btn" id="own" style="margin-top:12px">${tx('Créer l’aliment avec son étiquette')}</button>
          <a class="btn ghost" href="${site}" target="_blank" rel="noopener" style="margin-top:8px">${j.status === 1 ? tx('Le compléter sur Open Food Facts') : tx('L’ajouter à Open Food Facts')}</a>
          <p class="mut small" style="margin-top:6px;text-align:center">${tx('Avec un compte gratuit : tu photographies l’étiquette, et le prochain qui scanne ce produit le trouvera.')}</p>`;
        $('#own').onclick = () => leave({ v: 'item', q: food.q, own: true, it: { n: j.product?.['product_name_' + lang] || j.product?.product_name || '', g: 100, k: NaN, p: NaN } });
      } catch { if (alive) msg(navigator.onLine ? tx('La base des produits ne répond pas. Réessaie.') : tx('Il faut internet pour chercher un produit.')); }
      finally { busy = false; if (alive) setTimeout(() => { if (alive && !busy) loop(); }, 2500); }
    }
    $('#sf').onsubmit = e => { e.preventDefault(); const c = $('#sc').value.replace(/\D/g, ''); if (!/^\d{8,14}$/.test(c)) return msg(tx('Un code-barres a de 8 à 14 chiffres.')); $('#sc').blur(); lookup(c); };
    let detect = null; const cv = document.createElement('canvas'), video = $('#sv');
    const loop = () => { if (!alive || busy) return; timer = setTimeout(async () => {
      try { const code = await detect(); if (code && alive) return lookup(code); } catch {}
      loop(); }, 200); };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return msg(tx('Ton navigateur ne donne pas accès à la caméra. Tape les chiffres ci-dessous.'));
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }); }
      catch (e) { return alive && msg(e?.name === 'NotAllowedError' ? tx('Tu as refusé la caméra. Autorise-la dans les réglages du navigateur, ou tape les chiffres ci-dessous.') : tx('Caméra indisponible. Tape les chiffres ci-dessous.')); }
      if (!alive) return stream.getTracks().forEach(t => t.stop());
      video.srcObject = stream; await video.play().catch(() => {});
      const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
      if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats().catch(() => [])).includes('ean_13')) {
        const bd = new BarcodeDetector({ formats: F }); detect = async () => (await bd.detect(video))[0]?.rawValue;
      } else {
        msg(tx('Préparation du scanner…'));
        if (!window.ZXing) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'zxing.min.js'; s.onload = ok; s.onerror = ko; document.head.append(s); }).catch(() => {});
        if (!alive) return;
        if (!window.ZXing) return msg(tx('Le scanner n’a pas pu se charger. Tape les chiffres ci-dessous.'));
        const Z = window.ZXing, hints = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]], [Z.DecodeHintType.TRY_HARDER, true]]), rd = new Z.MultiFormatReader(); rd.setHints(hints);
        detect = async () => { // bande centrale de l'image, là où est le cadre
          const w = video.videoWidth, h = video.videoHeight; if (!w) return null;
          const cw = Math.min(w, 960), ch = Math.round(cw * 0.45); cv.width = cw; cv.height = ch;
          const sw = w * 0.9, sh = sw * 0.45; cv.getContext('2d', { willReadFrequently: true }).drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cw, ch);
          try { return rd.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); } catch { return null; }
        };
      }
      msg(tx('Vise le code-barres du paquet.')); loop();
    })();
  }
  function addMeal(m) {
    if (putFoods(day, [...list, ...m.items.map(x => withM({ ...x }))])) { toast(tx('{n} ajouté', { n: m.n })); leave(null); }
  }
  function fItem() {
    const it = food.it, edit = food.i !== undefined, free = it.g == null, c = Calc.portions(it.n); let slot = m0, unit = it.u || 'g';
    const chips = () => free ? [] : [...(food.serv ? [[tx('1 portion'), food.serv]] : []), ...c.map(([l, g]) => [tx(l), g]), ...(unit === 'ml' ? [100, 250, 330, 500] : Calc.spoony(it.n) ? [10, 20, 50] : c.length ? [100, 200] : [50, 100, 150, 200]).map(g => [`${g} ${unit}`, g])];
    const chipHtml = () => chips().map(([l, g]) => `<button type="button" data-g="${g}">${tx(l)}${/^\d+ (g|ml)$/.test(l) ? '' : ` ≈ ${g} ${unit}`}</button>`).join('');
    const val = v => Number.isFinite(v) ? String(v).replace('.', DEC()) : '';
    view.innerHTML = `${head(food.own ? (free ? tx('Noter un total') : tx('Créer un aliment')) : esc(it.n))}<form novalidate>
      ${food.own ? `<div class="q" style="margin-top:0"><label for="xn">${tx('Nom')}</label><div class="field"><input id="xn" autocomplete="off" maxlength="90" value="${esc(it.n)}"></div></div>` : ''}
      ${free ? '' : `<div class="q"><div class="row between" style="margin:0 0 8px"><label for="xg" style="margin:0">${tx('Quantité')}</label><div class="seg unit" role="group" aria-label="${tx('Unité')}">${['g', 'ml'].map(u => `<button type="button" data-u="${u}" aria-pressed="${unit === u}">${u === 'g' ? tx('Grammes') : tx('Millilitres')}</button>`).join('')}</div></div><div class="field"><input id="xg" inputmode="decimal" autocomplete="off" value="${val(it.g)}"><span id="xu">${unit}</span></div><div class="chips" id="xc">${chipHtml()}</div><p class="small mut" id="xml" ${unit === 'ml' ? '' : 'hidden'} style="margin-top:8px">${tx('1 ml est compté comme 1 g : c’est presque exact pour les boissons.')}</p></div>`}
      <div class="q"><p style="font-weight:600;margin-bottom:8px" id="x100">${free ? tx('Total') : tx('Pour 100 {u}', { u: unit })}</p>${food.doubt ? `<p class="small" style="margin-bottom:8px">${tx('Ces valeurs ne sont pas cohérentes entre elles. Vérifie-les sur l’étiquette.')}</p>` : ''}
      <div class="pair"><div><label for="xk">${tx('Calories')}</label><div class="field"><input id="xk" inputmode="decimal" autocomplete="off" value="${val(it.k)}"><span>kcal</span></div></div><div><label for="xp">${tx('Protéines')}</label><div class="field"><input id="xp" inputmode="decimal" autocomplete="off" value="${val(it.p)}"><span>g</span></div></div></div>
      <div class="pair" style="margin-top:12px"><div><label for="xgl">${tx('Glucides')}</label><div class="field"><input id="xgl" inputmode="decimal" autocomplete="off" placeholder="–" value="${val(it.c)}"><span>g</span></div></div><div><label for="xli">${tx('Lipides')}</label><div class="field"><input id="xli" inputmode="decimal" autocomplete="off" placeholder="–" value="${val(it.f)}"><span>g</span></div></div></div>
      <p class="small mut" style="margin-top:8px">${tx('Glucides et lipides : facultatifs, sur l’étiquette.')}</p></div>
      ${edit || (free && food.own) ? `<fieldset><legend>${tx('Repas')}</legend><div class="chips" style="margin:0">${SLOTS.map((n, i) => `<button type="button" data-sl="${i}" aria-pressed="${slot === i}">${tx(n)}</button>`).join('')}</div></fieldset>` : ''}
      <p class="err" id="xe" role="alert"></p><div class="foot"><p id="xt" class="range" style="margin-bottom:12px" aria-live="polite"></p><button class="btn">${edit ? tx('Enregistrer') : tx('Ajouter')}</button>${edit ? `<button type="button" class="btn link danger" id="xd" style="background:none">${tx('Retirer cet aliment')}</button>` : ''}</div></form>`;
    const get = () => ({ n: food.own ? $('#xn').value.trim() : it.n, g: free ? null : parse($('#xg').value), k: parse($('#xk').value), p: parse($('#xp').value), ...opt('c', '#xgl'), ...opt('f', '#xli'), ...(!free && unit === 'ml' ? { u: 'ml' } : {}) });
    function opt(key, sel) { const v = $(sel).value.trim(); return v ? { [key]: parse(v) } : {}; }
    const live = () => { const x = Calc.cleanItem({ ...get(), n: 'x' }), t = x && Calc.itemTotal(x); $('#xt').innerHTML = t ? `${nf(t.k)} kcal <span class="mut" style="font-size:1rem;font-weight:400">· ${pgl(t)}</span>` : '–'; $('#xe').textContent = ''; };
    live();
    const f = view.querySelector('form'); f.oninput = live;
    if (!free) $('#xg').onfocus = () => $('#xg').select();
    const bindChips = () => view.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { $('#xg').value = b.dataset.g; live(); });
    bindChips();
    view.querySelectorAll('[data-u]').forEach(b => b.onclick = () => {
      unit = b.dataset.u; view.querySelectorAll('[data-u]').forEach(x => x.setAttribute('aria-pressed', x === b));
      $('#xu').textContent = unit; $('#x100').textContent = tx('Pour 100 {u}', { u: unit }); $('#xml').hidden = unit !== 'ml'; $('#xc').innerHTML = chipHtml(); bindChips(); live();
    });
    view.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { slot = +b.dataset.sl; view.querySelectorAll('[data-sl]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#fb').onclick = () => leave(edit || free ? null : { v: 'search', q: food.q || '' });
    f.onsubmit = e => {
      e.preventDefault(); const g = get(), x = Calc.cleanItem(g);
      const u = { u: unit }, bad = !g.n ? ['#xn', 'Donne un nom à cet aliment.'] : !free && !(g.g > 0 && g.g <= 5000) ? ['#xg', 'Entre une quantité de 1 à 5 000 {u}.'] : !x && !(g.k >= 0 && g.k <= (free ? 15000 : 905)) ? ['#xk', free ? 'Entre un total de calories valide.' : 'Entre de 0 à 900 kcal pour 100 {u}.'] : !(g.p >= 0 && g.p <= (free ? 1000 : 100)) ? ['#xp', 'Entre un nombre de protéines valide.']
        : g.c !== undefined && !(g.c >= 0 && g.c <= (free ? 2000 : 100)) ? ['#xgl', free ? 'Entre un total de glucides valide.' : 'Entre de 0 à 100 g de glucides pour 100 {u}.']
        : g.f !== undefined && !(g.f >= 0 && g.f <= (free ? 2000 : 100)) ? ['#xli', free ? 'Entre un total de lipides valide.' : 'Entre de 0 à 100 g de lipides pour 100 {u}.']
        : !free && g.p + (g.c || 0) + (g.f || 0) > 105 ? ['#xp', 'Protéines, glucides et lipides dépassent 100 g pour 100 {u}.']
        : !x ? ['#xp', 'Entre un nombre de protéines valide.'] : !free && g.p * 4 > g.k * 1.25 + 12 ? ['#xp', 'Trop de protéines pour ces calories : 1 g de protéines apporte 4 kcal.'] : null;
      if (bad) { $('#xe').textContent = tx(bad[1], u); return $(bad[0]).focus(); }
      if (rd) { // ingrédient de la recette : pas de repas, pas d'ajout à la journée
        state.recents = [{ n: x.n, g: x.g, k: x.k, p: x.p, ...(x.c != null ? { c: x.c } : {}), ...(x.f != null ? { f: x.f } : {}), ...(x.u ? { u: x.u } : {}) }, ...(state.recents || []).filter(r => r.n !== x.n)].slice(0, 40);
        rd.items.push(x); toast(tx('Ajouté à la recette')); return leave(null);
      }
      if (slot !== undefined) x.m = slot;
      const next = edit ? list.map((y, i) => i === food.i ? x : y) : [...list, x], old = state.recents;
      if (!free) state.recents = [{ n: x.n, g: x.g, k: x.k, p: x.p, ...(x.c != null ? { c: x.c } : {}), ...(x.f != null ? { f: x.f } : {}), ...(x.u ? { u: x.u } : {}) }, ...(old || []).filter(r => r.n !== x.n)].slice(0, 40);
      if (putFoods(day, next)) { toast(edit ? tx('Modifié') : tx('Ajouté')); leave(null); } else state.recents = old;
    };
    if ($('#xd')) $('#xd').onclick = () => { if (putFoods(day, list.filter((_, i) => i !== food.i))) { toast(tx('Retiré')); leave(null); } };
  }
  /* Recette maison : ingrédients pesés crus, puis poids total une fois cuit ; portions facultatives. */
  function fRecipe() {
    const r = rd, old = r.at === undefined ? null : state.recipes[r.at], raw = r.items.reduce((a, x) => a + x.g, 0), T = Calc.foodTotal(r.items);
    const val = v => Number.isFinite(v) ? String(v).replace('.', DEC()) : '';
    view.innerHTML = `${head(old ? tx('Modifier la recette') : tx('Nouvelle recette'))}<form novalidate>
      <div class="q" style="margin-top:0"><label for="rn">${tx('Nom de la recette')}</label><div class="field"><input id="rn" autocomplete="off" maxlength="60" placeholder="${tx('Pâtes bolognaise')}" value="${esc(r.n || '')}"></div></div>
      <fieldset><legend>${tx('Ingrédients')} <span class="mut small" style="font-weight:400">${tx('pesés crus')}</span></legend>${r.items.length ? `<section class="card list">${r.items.map((x, i) => `<div class="mrow">${foodRow(x, 'tabindex="-1" disabled')}<button type="button" class="del" data-rx="${i}" aria-label="${tx('Retirer {n}', { n: esc(x.n) })}">×</button></div>`).join('')}</section><p class="small mut" style="margin-top:8px">${tx('Total : {k} kcal · {g} g crus', { k: nf(T.k), g: nf(raw) })}</p>` : `<p class="small mut">${tx('Ajoute chaque ingrédient avec son poids, comme pour un repas.')}</p>`}
      <button type="button" class="btn ghost" id="radd" style="margin-top:12px">${tx('Ajouter un ingrédient')}</button></fieldset>
      <div class="pair" style="margin-top:20px"><div><label for="rg">${tx('Poids une fois cuit')}</label><div class="field"><input id="rg" inputmode="decimal" autocomplete="off" placeholder="${raw ? nf(raw) : '–'}" value="${val(r.g)}"><span>g</span></div></div>
      <div><label for="rs">${tx('Portions')} <span class="mut small" style="font-weight:400">${tx('facultatif')}</span></label><div class="field"><input id="rs" inputmode="numeric" autocomplete="off" maxlength="2" placeholder="–" value="${r.s ?? ''}"><span>×</span></div></div></div>
      <p class="small mut" style="margin-top:8px">${tx('Pèse la casserole pleine moins la casserole vide. Laisse vide si tu ne l’as pas pesé : on prend le poids des ingrédients.')}</p>
      <p class="err" id="xe" role="alert"></p><div class="foot"><p id="xt" class="range" style="margin-bottom:12px" aria-live="polite"></p><button class="btn">${tx('Enregistrer la recette')}</button>${old ? `<button type="button" class="btn link danger" id="rdel" style="background:none">${tx('Supprimer cette recette')}</button>` : ''}</div></form>`;
    const read = () => { r.n = $('#rn').value; const g = $('#rg').value.trim(); r.g = g ? parse(g) : NaN; const s = $('#rs').value.trim(); r.s = s ? parse(s) : undefined; };
    const cur = () => ({ ...r, g: Number.isFinite(r.g) ? r.g : raw, n: r.n.trim() || 'x' });
    const live = () => { read(); const c = Calc.cleanRecipe(cur()), f = c && Calc.recipeFood(c); $('#xt').innerHTML = f ? `${nf(f.k)} kcal <span class="mut" style="font-size:1rem;font-weight:400">${tx('pour 100 g')}${f.g ? ` · ${tx('{k} kcal la portion de {g} g', { k: nf(Math.round(f.k * f.g / 100)), g: nf(f.g) })}` : ''}</span>` : '–'; $('#xe').textContent = ''; };
    live(); view.querySelector('form').oninput = live;
    $('#fb').onclick = () => leave({ v: 'search', q: '', out: true });
    $('#radd').onclick = () => { read(); leave({ v: 'search', q: '' }); };
    view.querySelectorAll('[data-rx]').forEach(b => b.onclick = () => { read(); r.items.splice(+b.dataset.rx, 1); render(false); });
    view.querySelector('form').onsubmit = e => {
      e.preventDefault(); read();
      const n = r.n.trim(), others = (state.recipes || []).filter((_, i) => i !== r.at), g = Number.isFinite(r.g) ? r.g : raw;
      let err = !n ? ['#rn', 'Donne un nom à cette recette.'] : !r.items.length ? ['#radd', 'Ajoute au moins un ingrédient.']
        : !(g >= 1 && g <= 20000) ? ['#rg', 'Entre un poids cuit de 1 à 20 000 g.'] : r.s !== undefined && !(Number.isInteger(r.s) && r.s >= 1 && r.s <= 50) ? ['#rs', 'Entre de 1 à 50 portions.']
        : others.some(x => x.n.toLowerCase() === n.toLowerCase()) ? ['#rn', 'Tu as déjà une recette avec ce nom.'] : !old && others.length >= 50 ? ['#rn', 'Tu as atteint 50 recettes. Supprimes-en une d’abord.'] : null;
      if (err) err = [err[0], tx(err[1])];
      const c = !err && Calc.cleanRecipe({ ...r, n, g });
      const bad = err || (!c || !Calc.recipeFood(c) ? ['#rg', tx('Ce poids cuit est trop petit pour ces ingrédients. Vérifie-le.')] : null);
      if (bad) { $('#xe').textContent = bad[1]; return $(bad[0]).focus(); }
      const prev = state.recipes; state.recipes = old ? prev.map((x, i) => i === r.at ? c : x) : [...(prev || []), c];
      if (save()) { toast(old ? tx('Recette modifiée') : tx('Recette enregistrée')); leave({ v: 'search', q: '', out: true }); } else state.recipes = prev;
    };
    if ($('#rdel')) $('#rdel').onclick = () => ask(tx('Supprimer la recette « {n} » ? Tes journées déjà notées ne changent pas.', { n: old.n }), tx('Supprimer'), () => { const prev = state.recipes; state.recipes = prev.filter((_, i) => i !== r.at); if (save()) leave({ v: 'search', q: '', out: true }); else state.recipes = prev; });
  }
  function fMeal() {
    // Nom déjà rempli avec le repas (« Petit-déj », puis « Petit-déj 2 »…) : on peut valider tel quel ou le changer.
    const taken = n => (state.meals || []).some(m => m.n.toLowerCase() === n.toLowerCase()), base = m0 === undefined ? '' : tx(SLOTS[m0]);
    let name = base; for (let k = 2; name && taken(name) && k < 60; k++) name = `${base} ${k}`;
    view.innerHTML = `${head(tx('Nouveau favori'))}<form novalidate><div class="q" style="margin-top:0"><label for="mn">${tx('Nom du favori')}</label><div class="field"><input id="mn" autocomplete="off" maxlength="60" value="${esc(name)}" placeholder="${tx('Ex. : mon petit-déj habituel')}"></div></div>
      <fieldset><legend>${tx('Aliments à garder')}</legend><section class="card list">${list.map((x, i) => x.m !== m0 ? '' : `<label class="check"><input type="checkbox" value="${i}" checked><span>${esc(x.n)}${x.g == null ? '' : `, ${qty(x)}`}</span></label>`).join('')}</section></fieldset><p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer en favori')}</button></div></form>`;
    $('#fb').onclick = () => leave(null);
    view.querySelector('form').onsubmit = e => {
      e.preventDefault(); const n = $('#mn').value.trim(), items = [...view.querySelectorAll(':checked')].map(c => { const { m, ...x } = list[c.value]; return x; }), old = state.meals || [];
      const err = !n ? 'Donne un nom à ce favori.' : !items.length ? 'Choisis au moins un aliment.' : old.some(m => m.n.toLowerCase() === n.toLowerCase()) ? 'Tu as déjà un favori avec ce nom.' : old.length >= 50 ? 'Tu as atteint 50 favoris. Supprimes-en un d’abord.' : '';
      if (err) { $('#xe').textContent = tx(err); return; }
      state.meals = [...old, { n, ...(m0 === undefined ? {} : { m: m0 }), items: items.slice(0, 30) }]; if (save()) { toast(tx('Favori enregistré')); leave(null); } else state.meals = old;
    };
  }
  function fShow() {
    const m = state.meals[food.m], t = Calc.foodTotal(m.items);
    view.innerHTML = `${head(esc(m.n))}<p class="range">${nf(t.k)} kcal</p><p class="mut small">${pgl(t)}</p><section class="card list" style="margin:16px 0 24px">${m.items.map(x => `<div class="frow"><span>${esc(x.n)}<small>${x.g == null ? tx('Total noté') : qty(x)} · ${pgl(Calc.itemTotal(x))}</small></span><b>${nf(Calc.itemTotal(x).k)} kcal</b></div>`).join('')}</section><button class="btn" id="ma">${tx('Ajouter à ma journée')}</button><button class="btn link danger" id="md" style="background:none">${tx('Supprimer ce favori')}</button>`;
    $('#fb').onclick = () => leave({ v: 'search', q: '' });
    $('#ma').onclick = () => addMeal(m);
    $('#md').onclick = () => ask(tx('Supprimer le favori « {n} » ? Tes journées déjà notées ne changent pas.', { n: m.n }), tx('Supprimer'), () => { const old = state.meals; state.meals = old.filter(x => x !== m); if (save()) leave({ v: 'search', q: '' }); else state.meals = old; });
  }
}
