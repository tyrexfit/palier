/* ---------- Aliments ---------- */
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); // noms venus d'une base ouverte ou d'un fichier
const STARTERS = ["Oeuf dur", "Poulet, filet sans peau grillé/poêlé", "Riz blanc, cuit, sans sel ajouté", "Pâtes sèches, standard, cuites, sans sel ajouté", "Flocons d'avoine", "Fromage blanc, nature, 0% MG", "Banane, chair sans peau, crue", "Thon, au naturel, appertisé, égoutté"];
let index = null, offCtl = null, scanStop = null;
const SLOTS = ['Petit-déj', 'Déjeuner', 'Dîner', 'Collations'], TO = ['au petit-déj', 'au déjeuner', 'au dîner', 'aux collations'];
function repas() {
  if (food) return foodView();
  const pl = state.plan, all = Calc.dayFoods(state.entries[day]).map((it, i) => ({ it, i })), tot = Calc.foodTotal(all.map(x => x.it));
  const left = pl.kcal - tot.k, pLeft = pl.p - tot.p, prev = Calc.dayFoods(state.entries[Calc.addDays(day, -1)]);
  const bar = (v, g) => `<div class="meter"><i style="width:${Math.min(100, v / g * 100)}%"></i></div>`;
  const of = m => all.filter(x => x.it.m === m), rest = all.filter(x => x.it.m === undefined);
  const rows = L => L.map(x => foodRow(x.it, `data-i="${x.i}"`)).join(''), now = (h => h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2)(new Date().getHours()), favs = state.meals || [], favOf = m => favs.map((f, j) => ({ f, j })).filter(x => (x.f.m ?? now) === m).slice(0, 6);
  view.innerHTML = `${dayNav()}${sumCards(tot, pl)}`
    + `
    ${SLOTS.map((n, m) => { const L = of(m), y = prev.filter(x => x.m === m), k = Calc.foodTotal(L.map(x => x.it)).k;
      return `<section class="card slot" data-slot="${m}"><button class="shead" data-add="${m}" aria-label="Ajouter ${TO[m]}"><span><b>${n}</b>${L.length ? `<small>${nf(k)} kcal</small>` : ''}</span><i class="plus" aria-hidden="true">+</i></button>${rows(L)}${
        L.length ? `<button class="link small" data-keep="${m}">Enregistrer en favori</button>` : `${y.length ? `<button class="link small" data-yest="${m}">Comme la veille (${nf(Calc.foodTotal(y).k)} kcal)</button>` : ''}${favOf(m).length ? `<div class="chips favs">${favOf(m).map(({ f, j }) => `<button data-fav="${j}" data-fm="${m}" aria-label="Ajouter le favori ${esc(f.n)}"><span aria-hidden="true">★</span> ${esc(f.n)}</button>`).join('')}</div>` : ''}`}</section>`; }).join('')}
    ${rest.length ? `<section class="card slot"><div class="shead"><span><b>Autres</b></span></div>${rows(rest)}</section>` : ''}
    <button class="btn link" id="tot" style="background:none">Noter juste un total</button>`;
  $('#mswap').onclick = () => { try { localStorage.getItem(MACMODE) ? localStorage.removeItem(MACMODE) : localStorage.setItem(MACMODE, 'reste'); } catch { /* stockage plein */ } render(false); };
  bindNav();
  const open = f => { food = f; render(); }, list = all.map(x => x.it);
  view.querySelectorAll('[data-add]').forEach(b => b.onclick = () => open({ v: 'search', q: '', m: +b.dataset.add }));
  view.querySelectorAll('[data-i]').forEach(b => b.onclick = () => open({ v: 'item', it: { ...list[b.dataset.i] }, i: +b.dataset.i, m: list[b.dataset.i].m }));
  view.querySelectorAll('[data-fav]').forEach(b => b.onclick = () => { const f = favs[b.dataset.fav], m = +b.dataset.fm; if (putFoods(day, [...list, ...f.items.map(x => ({ ...x, m }))])) { toast(`${f.n} ajouté`); render(false); } });
  view.querySelectorAll('[data-keep]').forEach(b => b.onclick = () => open({ v: 'meal', m: +b.dataset.keep }));
  view.querySelectorAll('[data-yest]').forEach(b => b.onclick = () => { if (putFoods(day, [...list, ...prev.filter(x => x.m === +b.dataset.yest).map(x => ({ ...x }))])) { toast('Repas repris'); render(false); } });
  $('#tot').onclick = () => { const h = new Date().getHours(); open({ v: 'item', own: true, it: { n: 'Repas', g: null, k: NaN, p: NaN }, m: h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 3 : 2 }); };
}
const qty = it => `${num1(it.g)} ${it.u || 'g'}`;
/* Haut de Repas : carte Calories, puis carte Glucides / Lipides / Protéines.
   ⇄ alterne entre « mangé / objectif » et « reste à manger » (choix mémorisé). */
const MACMODE = 'palier.macmode';
function sumCards(tot, pl) {
  const rest = localStorage.getItem(MACMODE) === 'reste', left = pl.kcal - tot.k;
  const bar = (v, g) => `<div class="meter${v > g * 1.05 ? ' over' : ''}"><i style="width:${Math.min(100, v / g * 100)}%"></i></div>`;
  const col = ([l, v, g]) => { const d = g - v;
    return `<div><p class="lab">${l}</p><p class="val">${rest ? `<b>${nf(Math.abs(d))} g</b> <span>${d >= 0 ? 'restants' : 'en trop'}</span>` : `<b>${nf(v)} g</b> <span>/ ${nf(g)}</span>`}</p>${bar(v, g)}</div>`; };
  return `<section class="card sum"><p class="lab">Calories</p><div class="row between"><p class="val big2"><b>${nf(tot.k)} kcal</b> <span>/ ${nf(pl.kcal)}</span></p>
      <p class="val"><b>${nf(Math.abs(left))}</b> <span>${left >= 0 ? 'restantes' : 'en trop'}</span></p></div>${bar(tot.k, pl.kcal)}</section>
    <section class="card sum mac3"><button class="swap" id="mswap" aria-pressed="${rest}" aria-label="${rest ? 'Afficher ce que j’ai mangé' : 'Afficher ce qu’il me reste'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg></button>
      <div class="cols">${[['Glucides', tot.c, pl.c], ['Lipides', tot.f, pl.f], ['Protéines', tot.p, pl.p]].map(col).join('')}</div>
      ${tot.nc ? `<p class="small mut" style="margin-top:12px">${tot.nc} aliment${tot.nc > 1 ? 's' : ''} sans glucides ou lipides connus : touche-le${tot.nc > 1 ? 's' : ''} pour les ajouter.</p>` : ''}</section>`;
}
/* « P 20 g · G 30 g · L 5 g » : protéines, glucides, lipides (ceux qui sont connus). */
const pgl = (t, fmt = nf) => [['P', t.p], ['G', t.c], ['L', t.f]].filter(([, v]) => v != null).map(([l, v]) => `${l} ${fmt(v)} g`).join(' · ');
const foodRow = (it, attr) => { const t = Calc.itemTotal(it); return `<button class="frow" ${attr}><span>${esc(it.n)}<small>${it.g == null ? 'Total noté' : qty(it)} · ${pgl(t)}</small></span><b>${nf(t.k)} kcal</b></button>`; };
const pickRow = (f, attr) => `<button class="frow" ${attr}><span>${esc(f.n)}<small>Pour 100 g : ${pgl(f, num1)}${f.doubt ? ', valeurs à vérifier' : ''}</small></span><b>${nf(f.k)} kcal</b></button>`;
function putFoods(d, items) {
  const before = state.entries[d], e = { ...before };
  delete e.f; delete e.k; delete e.p;
  if (items.length) { const T = Calc.foodTotal(items); Object.assign(e, { f: items, k: T.k, p: T.p }); }
  if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
  if (save()) return true;
  if (before) state.entries[d] = before; else delete state.entries[d];
  return false;
}
function foodView() {
  const head = t => `<div class="row day" style="margin-bottom:16px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">${t}</h1></div>`;
  const m0 = food.m, withM = x => m0 === undefined ? x : { ...x, m: m0 };
  const leave = f => { offCtl?.abort(); scanStop?.(); food = f && { m: m0, ...f }; render(); if (!f) $(`[data-slot="${m0}"]`)?.scrollIntoView({ block: 'center' }); };
  const list = Calc.dayFoods(state.entries[day]);
  const pick = f => leave({ v: 'item', q: food.q, it: { n: f.n, g: f.g ?? (Calc.isDrink(f.n) ? 250 : 100), k: f.k, p: f.p, ...(f.c != null ? { c: f.c } : {}), ...(f.f != null ? { f: f.f } : {}), ...(f.u || (f.g == null && Calc.isDrink(f.n)) ? { u: 'ml' } : {}) }, doubt: f.doubt, serv: f.serv });
  ({ search: fSearch, item: fItem, meal: fMeal, show: fShow, scan: fScan })[food.v]();

  function fSearch() {
    const meals = state.meals || [], rec = state.recents || [];
    view.innerHTML = `${head(`Ajouter ${TO[m0] ?? ''}`)}<form novalidate role="search"><div class="q" style="margin:0"><div class="field"><input id="fq" type="search" enterkeyhint="search" autocomplete="off" aria-label="Nom de l’aliment" placeholder="Riz, poulet, skyr…" value="${esc(food.q)}"></div></div><button type="button" class="scanb" id="scan"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>Scanner</button></form><div id="res"></div>`;
    const q = $('#fq'), res = $('#res');
    $('#fb').onclick = () => leave(null);
    $('#scan').onclick = () => leave({ v: 'scan', q: food.q });
    const draw = () => {
      food.q = q.value; const s = q.value.trim(); let h = '', hits = [], basics = [];
      if (!foodsReady()) {
        res.innerHTML = '<p class="mut" role="status" style="padding:20px 0;text-align:center">Chargement des aliments…</p>';
        loadFoods().then(() => { if (q.isConnected) draw(); }, () => {
          if (!q.isConnected) return;
          res.innerHTML = '<p role="status" style="padding:20px 0 12px;text-align:center">Les aliments n’ont pas pu se charger. Vérifie ta connexion.</p><button class="btn ghost" id="fre">Réessayer</button>';
          $('#fre').onclick = draw;
        });
        return;
      }
      index ||= Calc.foodIndex(CIQUAL);
      if (!s) {
        if (meals.length) h += `<h2>Mes favoris</h2><section class="card list">${meals.map((m, i) => { const t = Calc.foodTotal(m.items); return `<div class="mrow">${`<button class="frow" data-ml="${i}"><span>${esc(m.n)}<small>${pgl(t)}</small></span><b>${nf(t.k)} kcal</b></button>`}<button class="plus" data-ma="${i}" aria-label="Ajouter ${esc(m.n)}">+</button></div>`; }).join('')}</section>`;
        if (rec.length) h += `<h2>Récents</h2><section class="card list">${rec.slice(0, 15).map((f, i) => `<div class="mrow">${foodRow(f, `data-r="${i}"`)}<button class="plus" data-ra="${i}" aria-label="Ajouter ${esc(f.n)}, ${qty(f)}">+</button></div>`).join('')}</section>`;
        if (rec.length < 5) { basics = STARTERS.filter(n => !rec.some(r => r.n === n)).map(n => index.find(f => f.n === n)).filter(Boolean); h += `<h2>Courants</h2><section class="card list">${basics.map((f, i) => pickRow(f, `data-b="${i}"`)).join('')}</section>`; }
      } else {
        const mine = Calc.searchFoods(Calc.foodIndex(rec.map(f => [f.n, f.k, f.p]), []), s, 3).map(f => rec.find(r => r.n === f.n));
        hits = [...mine, ...Calc.searchFoods(index, s).filter(f => !mine.some(m => m.n === f.n))];
        if (hits.length) h += `<p class="mut small" style="margin:16px 0 8px">Choisis cru ou cuit, comme tu l’as pesé.</p><section class="card list">${hits.map((f, i) => pickRow(f, `data-h="${i}"`)).join('')}</section>`;
        h += `<div id="off"><button class="btn ghost" id="go" style="margin-top:16px">Chercher « ${esc(s.slice(0, 30))} » dans les marques</button></div>`;
      }
      h += '<button class="btn link" id="own" style="background:none">Créer un aliment</button>';
      if (s) h += '<p class="mut small" style="margin-top:8px">Aliments simples : table Ciqual de l’Anses. Marques : <a href="https://fr.openfoodfacts.org" target="_blank" rel="noopener" style="color:inherit">Open Food Facts</a>, remplie par des bénévoles. Seul le mot cherché est envoyé.</p>';
      res.innerHTML = h;
      res.querySelectorAll('[data-h]').forEach(b => b.onclick = () => pick(hits[b.dataset.h]));
      res.querySelectorAll('[data-b]').forEach(b => b.onclick = () => pick(basics[b.dataset.b]));
      res.querySelectorAll('[data-ra]').forEach(b => b.onclick = () => { const x = rec[b.dataset.ra]; if (putFoods(day, [...list, withM({ ...x })])) { toast('Ajouté'); leave(null); } });
      res.querySelectorAll('[data-r]').forEach(b => b.onclick = () => pick(rec[b.dataset.r]));
      res.querySelectorAll('[data-ml]').forEach(b => b.onclick = () => leave({ v: 'show', m: +b.dataset.ml }));
      res.querySelectorAll('[data-ma]').forEach(b => b.onclick = () => addMeal(meals[b.dataset.ma]));
      $('#own').onclick = () => leave({ v: 'item', q: food.q, own: true, it: { n: s, g: 100, k: NaN, p: NaN } });
      if ($('#go')) $('#go').onclick = () => brands(s, pick);
    };
    q.oninput = () => { offCtl?.abort(); draw(); };
    view.querySelector('form').onsubmit = e => { e.preventDefault(); q.blur(); if (q.value.trim()) $('#go')?.click(); };
    draw(); if (!food.q) q.focus();
  }
  async function brands(s, pick) {
    const box = $('#off'); box.innerHTML = '<p class="mut" style="padding:20px 0;text-align:center" role="status">Recherche en cours…</p>';
    offCtl?.abort(); const ctl = offCtl = new AbortController(), timer = setTimeout(() => ctl.abort('lent'), 12000);
    const fail = m => { box.innerHTML = `<p style="padding:20px 0 12px;text-align:center" role="status">${m}</p><button class="btn ghost" id="go">Réessayer</button>`; $('#go').onclick = () => brands(s, pick); };
    try {
      const r = await fetch(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(s.replace(/[^\p{L}\p{N}%' -]/gu, ' '))}&langs=fr&page_size=24&fields=product_name,product_name_fr,brands,nutriments,serving_quantity`, { signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      const seen = new Set(), L = ((await r.json()).hits || []).map(Calc.offItem).filter(f => f && !seen.has(f.n + f.k) && seen.add(f.n + f.k)).slice(0, 15);
      if (!box.isConnected) return;
      if (!L.length) return fail('Aucun produit avec des valeurs complètes. Essaie un autre nom, ou crée l’aliment avec son étiquette.');
      box.innerHTML = `<h2>Marques</h2><section class="card list">${L.map((f, i) => pickRow(f, `data-o="${i}"`)).join('')}</section>`;
      box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const f = L[b.dataset.o]; pick({ ...f, serv: f.g }); });
    } catch { if (box.isConnected && (!ctl.signal.aborted || ctl.signal.reason === 'lent')) fail(navigator.onLine ? 'La base des marques ne répond pas.' : 'Tu es hors connexion. Les aliments simples restent disponibles.'); }
    finally { clearTimeout(timer); }
  }
  function fScan() {
    view.innerHTML = `${head('Scanner un produit')}<div class="scan"><video id="sv" playsinline muted aria-label="Caméra"></video><i class="frame" aria-hidden="true"></i></div>
      <p class="small" id="ss" role="status" style="text-align:center;margin:12px 0 0;min-height:2.9em">Vise le code-barres du paquet.</p>
      <form novalidate id="sf"><div class="q" style="margin-top:8px"><label for="sc">Ou tape les chiffres sous le code-barres</label><div class="field"><input id="sc" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="3017620422003"></div></div><div id="sx"></div><button class="btn ghost" style="margin-top:12px">Chercher ce code</button></form>
      <p class="mut small" style="margin-top:16px">Produits : Open Food Facts, rempli par des bénévoles. Seul le code est envoyé, l’image de la caméra reste sur ton téléphone.</p>`;
    $('#fb').onclick = () => leave({ v: 'search', q: food.q || '' });
    const msg = t => { $('#ss').textContent = t; };
    let busy = false, stream = null, timer = null, alive = true;
    scanStop = () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); stream = null; scanStop = null; };
    async function lookup(code) {
      if (busy) return; busy = true; $('#sx').innerHTML = ''; msg(`Code ${code} : recherche du produit…`); navigator.vibrate?.(40);
      try {
        const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,product_name_fr,brands,nutriments,serving_quantity`);
        if (!alive) return;
        const j = r.status === 404 ? {} : r.ok ? await r.json() : Promise.reject(r.status), f = j.status === 1 ? Calc.offItem(j.product) : null;
        if (f) return pick({ ...f, serv: f.g });
        msg(j.status === 1 ? 'Ce produit est connu, mais ses valeurs sont incomplètes.' : `Le code ${code} n’est pas dans la base.`);
        $('#sx').innerHTML = '<button type="button" class="btn" id="own" style="margin-top:12px">Créer l’aliment avec son étiquette</button>';
        $('#own').onclick = () => leave({ v: 'item', q: food.q, own: true, it: { n: j.product?.product_name_fr || j.product?.product_name || '', g: 100, k: NaN, p: NaN } });
      } catch { if (alive) msg(navigator.onLine ? 'La base des produits ne répond pas. Réessaie.' : 'Il faut internet pour chercher un produit.'); }
      finally { busy = false; if (alive) setTimeout(() => { if (alive && !busy) loop(); }, 2500); }
    }
    $('#sf').onsubmit = e => { e.preventDefault(); const c = $('#sc').value.replace(/\D/g, ''); if (!/^\d{8,14}$/.test(c)) return msg('Un code-barres a de 8 à 14 chiffres.'); $('#sc').blur(); lookup(c); };
    let detect = null; const cv = document.createElement('canvas'), video = $('#sv');
    const loop = () => { if (!alive || busy) return; timer = setTimeout(async () => {
      try { const code = await detect(); if (code && alive) return lookup(code); } catch {}
      loop(); }, 200); };
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) return msg('Ton navigateur ne donne pas accès à la caméra. Tape les chiffres ci-dessous.');
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false }); }
      catch (e) { return alive && msg(e?.name === 'NotAllowedError' ? 'Tu as refusé la caméra. Autorise-la dans les réglages du navigateur, ou tape les chiffres ci-dessous.' : 'Caméra indisponible. Tape les chiffres ci-dessous.'); }
      if (!alive) return stream.getTracks().forEach(t => t.stop());
      video.srcObject = stream; await video.play().catch(() => {});
      const F = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
      if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats().catch(() => [])).includes('ean_13')) {
        const bd = new BarcodeDetector({ formats: F }); detect = async () => (await bd.detect(video))[0]?.rawValue;
      } else {
        msg('Préparation du scanner…');
        if (!window.ZXing) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'zxing.min.js'; s.onload = ok; s.onerror = ko; document.head.append(s); }).catch(() => {});
        if (!alive) return;
        if (!window.ZXing) return msg('Le scanner n’a pas pu se charger. Tape les chiffres ci-dessous.');
        const Z = window.ZXing, hints = new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]], [Z.DecodeHintType.TRY_HARDER, true]]), rd = new Z.MultiFormatReader(); rd.setHints(hints);
        detect = async () => { // bande centrale de l'image, là où est le cadre
          const w = video.videoWidth, h = video.videoHeight; if (!w) return null;
          const cw = Math.min(w, 960), ch = Math.round(cw * 0.45); cv.width = cw; cv.height = ch;
          const sw = w * 0.9, sh = sw * 0.45; cv.getContext('2d', { willReadFrequently: true }).drawImage(video, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cw, ch);
          try { return rd.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)))).getText(); } catch { return null; }
        };
      }
      msg('Vise le code-barres du paquet.'); loop();
    })();
  }
  function addMeal(m) {
    if (putFoods(day, [...list, ...m.items.map(x => withM({ ...x }))])) { toast(`${m.n} ajouté`); leave(null); }
  }
  function fItem() {
    const it = food.it, edit = food.i !== undefined, free = it.g == null, c = Calc.COMMON[it.n]; let slot = m0, unit = it.u || 'g';
    const chips = () => free ? [] : [...(c ? [c] : food.serv ? [['1 portion', food.serv]] : []), ...(unit === 'ml' ? [100, 250, 330, 500] : [50, 100, 150, 200]).map(g => [`${g} ${unit}`, g])];
    const chipHtml = () => chips().map(([l, g]) => `<button type="button" data-g="${g}">${l}${/^\d+ (g|ml)$/.test(l) ? '' : ` ≈ ${g} ${unit}`}</button>`).join('');
    const val = v => Number.isFinite(v) ? String(v).replace('.', ',') : '';
    view.innerHTML = `${head(food.own ? (free ? 'Noter un total' : 'Créer un aliment') : esc(it.n))}<form novalidate>
      ${food.own ? `<div class="q" style="margin-top:0"><label for="xn">Nom</label><div class="field"><input id="xn" autocomplete="off" maxlength="90" value="${esc(it.n)}"></div></div>` : ''}
      ${free ? '' : `<div class="q"><div class="row between" style="margin:0 0 8px"><label for="xg" style="margin:0">Quantité</label><div class="seg unit" role="group" aria-label="Unité">${['g', 'ml'].map(u => `<button type="button" data-u="${u}" aria-pressed="${unit === u}">${u === 'g' ? 'Grammes' : 'Millilitres'}</button>`).join('')}</div></div><div class="field"><input id="xg" inputmode="decimal" autocomplete="off" value="${val(it.g)}"><span id="xu">${unit}</span></div><div class="chips" id="xc">${chipHtml()}</div><p class="small mut" id="xml" ${unit === 'ml' ? '' : 'hidden'} style="margin-top:8px">1 ml est compté comme 1 g : c’est presque exact pour les boissons.</p></div>`}
      <div class="q"><p style="font-weight:600;margin-bottom:8px" id="x100">${free ? 'Total' : `Pour 100 ${unit}`}</p>${food.doubt ? '<p class="small" style="margin-bottom:8px">Ces valeurs ne sont pas cohérentes entre elles. Vérifie-les sur l’étiquette.</p>' : ''}
      <div class="pair"><div><label for="xk">Calories</label><div class="field"><input id="xk" inputmode="decimal" autocomplete="off" value="${val(it.k)}"><span>kcal</span></div></div><div><label for="xp">Protéines</label><div class="field"><input id="xp" inputmode="decimal" autocomplete="off" value="${val(it.p)}"><span>g</span></div></div></div>
      <div class="pair" style="margin-top:12px"><div><label for="xgl">Glucides</label><div class="field"><input id="xgl" inputmode="decimal" autocomplete="off" placeholder="–" value="${val(it.c)}"><span>g</span></div></div><div><label for="xli">Lipides</label><div class="field"><input id="xli" inputmode="decimal" autocomplete="off" placeholder="–" value="${val(it.f)}"><span>g</span></div></div></div>
      <p class="small mut" style="margin-top:8px">Glucides et lipides : facultatifs, sur l’étiquette.</p></div>
      ${edit || (free && food.own) ? `<fieldset><legend>Repas</legend><div class="chips" style="margin:0">${SLOTS.map((n, i) => `<button type="button" data-sl="${i}" aria-pressed="${slot === i}">${n}</button>`).join('')}</div></fieldset>` : ''}
      <p class="err" id="xe" role="alert"></p><div class="foot"><p id="xt" class="range" style="margin-bottom:12px" aria-live="polite"></p><button class="btn">${edit ? 'Enregistrer' : 'Ajouter'}</button>${edit ? '<button type="button" class="btn link danger" id="xd" style="background:none">Retirer cet aliment</button>' : ''}</div></form>`;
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
      $('#xu').textContent = unit; $('#x100').textContent = `Pour 100 ${unit}`; $('#xml').hidden = unit !== 'ml'; $('#xc').innerHTML = chipHtml(); bindChips(); live();
    });
    view.querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { slot = +b.dataset.sl; view.querySelectorAll('[data-sl]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    $('#fb').onclick = () => leave(edit || free ? null : { v: 'search', q: food.q || '' });
    f.onsubmit = e => {
      e.preventDefault(); const g = get(), x = Calc.cleanItem(g);
      const bad = !g.n ? ['#xn', 'Donne un nom à cet aliment.'] : !free && !(g.g > 0 && g.g <= 5000) ? ['#xg', `Entre une quantité de 1 à 5 000 ${unit}.`] : !x && !(g.k >= 0 && g.k <= (free ? 15000 : 905)) ? ['#xk', free ? 'Entre un total de calories valide.' : `Entre de 0 à 900 kcal pour 100 ${unit}.`] : !(g.p >= 0 && g.p <= (free ? 1000 : 100)) ? ['#xp', 'Entre un nombre de protéines valide.']
        : g.c !== undefined && !(g.c >= 0 && g.c <= (free ? 2000 : 100)) ? ['#xgl', free ? 'Entre un total de glucides valide.' : `Entre de 0 à 100 g de glucides pour 100 ${unit}.`]
        : g.f !== undefined && !(g.f >= 0 && g.f <= (free ? 2000 : 100)) ? ['#xli', free ? 'Entre un total de lipides valide.' : `Entre de 0 à 100 g de lipides pour 100 ${unit}.`]
        : !free && g.p + (g.c || 0) + (g.f || 0) > 105 ? ['#xp', `Protéines, glucides et lipides dépassent 100 g pour 100 ${unit}.`]
        : !x ? ['#xp', 'Entre un nombre de protéines valide.'] : !free && g.p * 4 > g.k * 1.25 + 12 ? ['#xp', 'Trop de protéines pour ces calories : 1 g de protéines apporte 4 kcal.'] : null;
      if (bad) { $('#xe').textContent = bad[1]; return $(bad[0]).focus(); }
      if (slot !== undefined) x.m = slot;
      const next = edit ? list.map((y, i) => i === food.i ? x : y) : [...list, x], old = state.recents;
      if (!free) state.recents = [{ n: x.n, g: x.g, k: x.k, p: x.p, ...(x.c != null ? { c: x.c } : {}), ...(x.f != null ? { f: x.f } : {}), ...(x.u ? { u: x.u } : {}) }, ...(old || []).filter(r => r.n !== x.n)].slice(0, 40);
      if (putFoods(day, next)) { toast(edit ? 'Modifié' : 'Ajouté'); leave(null); } else state.recents = old;
    };
    if ($('#xd')) $('#xd').onclick = () => { if (putFoods(day, list.filter((_, i) => i !== food.i))) { toast('Retiré'); leave(null); } };
  }
  function fMeal() {
    view.innerHTML = `${head('Nouveau favori')}<form novalidate><div class="q" style="margin-top:0"><label for="mn">Nom du favori</label><div class="field"><input id="mn" autocomplete="off" maxlength="60" placeholder="Petit-déj"></div></div>
      <fieldset><legend>Aliments à garder</legend><section class="card list">${list.map((x, i) => x.m !== m0 ? '' : `<label class="check"><input type="checkbox" value="${i}" checked><span>${esc(x.n)}${x.g == null ? '' : `, ${qty(x)}`}</span></label>`).join('')}</section></fieldset><p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">Enregistrer en favori</button></div></form>`;
    $('#fb').onclick = () => leave(null);
    view.querySelector('form').onsubmit = e => {
      e.preventDefault(); const n = $('#mn').value.trim(), items = [...view.querySelectorAll(':checked')].map(c => { const { m, ...x } = list[c.value]; return x; }), old = state.meals || [];
      const err = !n ? 'Donne un nom à ce favori.' : !items.length ? 'Choisis au moins un aliment.' : old.some(m => m.n.toLowerCase() === n.toLowerCase()) ? 'Tu as déjà un favori avec ce nom.' : old.length >= 50 ? 'Tu as atteint 50 favoris. Supprimes-en un d’abord.' : '';
      if (err) { $('#xe').textContent = err; return; }
      state.meals = [...old, { n, ...(m0 === undefined ? {} : { m: m0 }), items: items.slice(0, 30) }]; if (save()) { toast('Favori enregistré'); leave(null); } else state.meals = old;
    };
  }
  function fShow() {
    const m = state.meals[food.m], t = Calc.foodTotal(m.items);
    view.innerHTML = `${head(esc(m.n))}<p class="range">${nf(t.k)} kcal</p><p class="mut small">${pgl(t)}</p><section class="card list" style="margin:16px 0 24px">${m.items.map(x => `<div class="frow"><span>${esc(x.n)}<small>${x.g == null ? 'Total noté' : qty(x)} · ${pgl(Calc.itemTotal(x))}</small></span><b>${nf(Calc.itemTotal(x).k)} kcal</b></div>`).join('')}</section><button class="btn" id="ma">Ajouter à ma journée</button><button class="btn link danger" id="md" style="background:none">Supprimer ce favori</button>`;
    $('#fb').onclick = () => leave({ v: 'search', q: '' });
    $('#ma').onclick = () => addMeal(m);
    $('#md').onclick = () => ask(`Supprimer le favori « ${m.n} » ? Tes journées déjà notées ne changent pas.`, 'Supprimer', () => { const old = state.meals; state.meals = old.filter(x => x !== m); if (save()) leave({ v: 'search', q: '' }); else state.meals = old; });
  }
}
