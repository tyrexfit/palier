/* ---------- Jour ---------- */
function put(d, field, v) {
  const before = state.entries[d], e = { ...before };
  if (v === null) delete e[field]; else e[field] = v;
  if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d];
  if (save()) return true;
  if (before) state.entries[d] = before; else delete state.entries[d];
  return false;
}
function updateCard() { // plan calculé avec d'anciens réglages : on propose, on n'impose pas
  const w = Calc.avg7(state.entries, today()) ?? Calc.lastWeight(state.entries, today()); if (!w) return;
  const np = Calc.computePlan(state.profile, w), old = state.plan.kcal;
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="upd" style="margin-bottom:16px"><b>Les calculs ont été vérifiés</b><p class="small" style="margin:4px 0 12px">Ton objectif recalculé est de ${nf(np.kcal)} kcal et ${np.p} g de protéines, au lieu de ${nf(old)} kcal et ${state.plan.p} g.</p><button class="btn" id="updY">Mettre à jour</button><button class="btn ghost" id="updN">Garder mon plan</button></section>`);
  const apply = (plan, planDate) => { const o = state; state = { ...state, plan, planDate }; if (save()) render(false); else state = o; };
  $('#updY').onclick = () => apply(np, today());
  $('#updN').onclick = () => apply({ ...state.plan, cv: Calc.CALC_VERSION }, state.planDate);
}
/* Profils d'avant les deux questions d'activité : on propose d'y répondre, le nouveau plan s'affiche avant d'être appliqué. */
const ACTASK = 'palier.actask', SAVEASK = 'palier.saveask', BILSEEN = 'palier.bilan';
/* Bilan de la semaine : carte sur Jour jusqu'à ce qu'on l'ait vue, une fois par semaine (à partir du lundi). */
const weekKey = () => { const t = today(); return Calc.addDays(t, -((new Date(t + 'T12:00').getDay() + 6) % 7)); };
const bilanDue = () => { if (localStorage.getItem(BILSEEN) === weekKey()) return null; const b = Calc.weekly(state, today()); return ['ok', 'ajuster', 'plancher'].includes(b.status) ? b : null; };
function bilanCard(b) {
  const V = verdictOf(b), seen = () => { try { localStorage.setItem(BILSEEN, weekKey()); } catch { /* stockage plein */ } };
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="bilc" style="margin-bottom:16px"><b>Ton bilan de la semaine</b><p class="small" style="margin:4px 0 12px"><b>${V[0]}.</b> ${b.status === 'ajuster' ? `Je te propose de passer à ${nf(b.newKcal)} kcal par jour.` : V[1]}</p><button class="btn" id="bilY">${b.status === 'ajuster' ? 'Voir l’ajustement' : 'Voir le détail'}</button><button class="btn ghost" id="bilN">OK</button></section>`);
  $('#bilY').onclick = () => { seen(); tab = 'profil'; pview = 'bilan'; render(); };
  $('#bilN').onclick = () => { seen(); $('#bilc').remove(); };
}
const saveDue = () => {
  if (Cloud.session() || Cloud.meta().uid || localStorage.getItem(SAVEASK)) return 0;
  const ds = Object.keys(state.entries).sort(), n = ds.filter(d => state.entries[d].w != null).length;
  return ds.length && Calc.diffDays(ds[0], today()) >= 3 && n >= 3 ? n : 0;
};
function saveCard(n) {
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="savec" style="margin-bottom:16px"><b>Ne perds pas tes progrès</b><p class="small" style="margin:4px 0 12px">Tu as déjà ${n} pesées. Pour l’instant, elles ne sont que sur ce téléphone : sauvegarde-les en ligne avec ton e-mail, en 1 minute.</p><button class="btn" id="saveY">Sauvegarder</button><button class="btn ghost" id="saveN">Plus tard</button></section>`);
  $('#saveY').onclick = () => { login = { step: 'email', ask: true }; render(); };
  $('#saveN').onclick = () => { try { localStorage.setItem(SAVEASK, today()); } catch { /* stockage plein */ } $('#savec').remove(); toast('Tu pourras le faire dans Profil → Compte et sauvegarde.', 3500); };
}
function actCard() {
  $('.trend').insertAdjacentHTML('afterend', `<section class="card" id="act" style="margin-bottom:16px"><b>Tes calories peuvent être plus justes</b><p class="small" style="margin:4px 0 12px">Ton activité se décrit maintenant en deux questions : ton quotidien, puis tes sports de la semaine. Ça prend 30 secondes, et tu vois ton nouveau plan avant de l’appliquer.</p><button class="btn" id="actY">Répondre</button><button class="btn ghost" id="actN">Plus tard</button></section>`);
  $('#actY').onclick = () => startEdit(2);
  $('#actN').onclick = () => { try { localStorage.setItem(ACTASK, '1'); } catch { /* stockage plein */ } $('#act').remove(); toast('Tu pourras le faire dans Profil → Modifier mon objectif.', 3500); };
}
/* Sous la moyenne, aujourd'hui seulement : la date estimée d'arrivée à l'objectif (tendance des 2 dernières semaines). */
function projText(d) {
  if (d !== today()) return '';
  const pr = Calc.projection(state, d), p = state.profile;
  return pr?.date ? `<br><span class="mut">À ce rythme, ${kg(p.target)} kg vers le ${pr.date.slice(0, 4) === d.slice(0, 4) ? dt(pr.date) : dLong(pr.date)}</span>` : pr?.done ? `<br><span class="mut">Objectif de ${kg(p.target)} kg atteint</span>` : '';
}
function trendText(d) {
  const a = Calc.avg7(state.entries, d), b = Calc.avg7(state.entries, Calc.addDays(d, -7));
  if (a === null) { const n = 3 - Calc.values(state.entries, d, 'w').length; return `Encore ${n} pesée${n > 1 ? 's' : ''} pour voir ta moyenne`; }
  return `Moyenne sur 7 jours : <b>${kg(a)} kg</b>${b === null ? '' : `<br><span class="mut">${signed(a - b)} kg en une semaine</span>`}`;
}
function dayNav() {
  const t = today(), name = day === t ? 'Aujourd’hui' : day === Calc.addDays(t, -1) ? 'Hier' : dt(day, { weekday: 'long', day: 'numeric', month: 'long' });
  return `<div class="row between day"><button id="prev" aria-label="Jour précédent">‹</button><h1>${name}</h1><button id="next" aria-label="Jour suivant" ${day >= t ? 'disabled' : ''}>›</button></div>`;
}
function bindNav() {
  $('#prev').onclick = () => { day = Calc.addDays(day, -1); render(false); };
  $('#next').onclick = () => { day = Calc.addDays(day, 1); render(false); };
}
/* Objectifs du jour : pas et sommeil se notent ici, calories et protéines viennent des repas. */
const ST = { bad: 'À améliorer', ok: 'Bien', top: 'Très bien', wip: 'En cours' };
const hours = v => { const h = Math.floor(v + 1e-9), m = Math.round((v - h) * 60); return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`; };
const parseHours = s => { // 7,5 ou 7h30 ou 7 h 30
  const t = String(s).trim().toLowerCase().replace(/\s/g, ''), m = t.match(/^(\d{1,2})h(\d{1,2})?$/);
  return m ? +m[1] + (+(m[2] || 0)) / 60 : parse(t);
};
function goals(e, pl) {
  const isT = day === today();
  const row = (kind, label, goalTxt, valHtml, v, goal, to) => {
    const st = Calc.goalStatus(kind, v, goal, isT), pct = !Number.isFinite(v) ? 0 : kind === 'z' ? Math.min(100, v / 9 * 100) : Math.min(100, v / goal * 100);
    const tag = `${to ? 'button type="button" data-to="repas"' : 'div'} class="goal" data-st="${st || ''}"`;
    return `<${tag}><span class="gl"><b>${label}</b><small>${goalTxt}${st ? `<span class="tag">${ST[st]}</span>` : ''}</small></span>${valHtml}<span class="meter"><i style="width:${pct}%"></i></span></${to ? 'button' : 'div'}>`;
  };
  const input = (f, val, unit, mode) => `<span class="field"><input id="i-${f}" data-f="${f}" inputmode="${mode}" autocomplete="off" value="${val}" placeholder="–" aria-label="${f === 's' ? 'Pas' : 'Heures de sommeil'}"><span>${unit}</span></span>`;
  const shown = (v, unit) => `<span class="gv">${Number.isFinite(v) && v > 0 ? `<b>${nf(v)}</b> ${unit}` : '<span class="mut">–</span>'}<span class="go" aria-hidden="true">›</span></span>`;
  return row('s', 'Pas', `Objectif ${nf(pl.steps)}${localStorage.getItem(APAS) ? ' · auto' : ''}`, input('s', e.s ?? '', 'pas', 'numeric'), e.s, pl.steps)
    + row('z', 'Sommeil', 'Objectif 7 à 9 h', input('z', e.z === undefined ? '' : hours(e.z).replace(/ /g, ''), '', 'text'), e.z, 8)
    + row('k', 'Calories', `Objectif ${nf(pl.kcal)} kcal`, shown(e.k, 'kcal'), e.k, pl.kcal, true)
    + row('p', 'Protéines', `Objectif ${pl.p} g`, shown(e.p, 'g'), e.p, pl.p, true);
}
function bindGoals() {
  view.querySelectorAll('[data-to]').forEach(b => b.onclick = () => { tab = 'repas'; food = null; render(); });
  view.querySelectorAll('[data-f]').forEach(i => {
    const f = i.dataset.f;
    i.onfocus = () => i.select();
    i.onchange = () => {
      const empty = !i.value.trim();
      const v = f === 'z' ? Math.round(parseHours(i.value) * 4) / 4 : Math.round(parse(i.value));
      const ok = f === 'z' ? v >= 0 && v <= 16 : v >= 0 && v <= 150000;
      if (!empty && !ok) { toast(f === 'z' ? 'Entre tes heures de sommeil, par exemple 7,5 ou 7h30.' : 'Entre un nombre de pas de 0 à 150 000.', 3500); return renderGoals(); }
      if (put(day, f, empty ? null : v)) { toast('Enregistré'); renderGoals(); }
    };
    i.onkeydown = ev => { if (ev.key === 'Enter') i.blur(); };
  });
}
function renderGoals() { const g = $('.goals'); if (!g) return; g.innerHTML = goals(state.entries[day] || {}, state.plan); bindGoals(); }
function jour() {
  const e = state.entries[day] || {}, t = today(), pl = state.plan;
  let val = e.w ?? Calc.lastWeight(state.entries, day) ?? Calc.lastWeight(state.entries, t) ?? 75;
  view.innerHTML = `${dayNav()}
    <section class="weigh"><label for="w" class="mut" id="hint"></label><div class="big"><input id="w" inputmode="decimal" autocomplete="off" maxlength="5"><span>kg</span></div>
    <div class="ruler"><div class="track" tabindex="0" role="slider" aria-label="Régler le poids" aria-valuemin="35" aria-valuemax="300"><div class="ticks"></div></div></div>
    <button class="btn" id="ok"></button></section><p class="trend">${trendText(day)}${projText(day)}</p>
    <h2>Objectifs du jour</h2><section class="card goals">${goals(e, pl)}</section>
    <p class="small mut legend" aria-hidden="true">${['bad', 'ok', 'top'].map(k => `<span data-st="${k}"><i></i>${ST[k]}</span>`).join('')}</p>`;
  if (!state.profile.daily && !localStorage.getItem(ACTASK)) actCard(); else if (pl.cv !== Calc.CALC_VERSION) updateCard(); else if (day === today() && bilanDue()) bilanCard(bilanDue()); else if (day === today() && saveDue()) saveCard(saveDue());
  const inp = $('#w'), track = $('.track'), ticks = $('.ticks'), ok = $('#ok'), PX = 9;
  let base, valid = true;
  const label = () => {
    const saved = state.entries[day]?.w, same = saved !== undefined && valid && saved === val;
    ok.disabled = same || !valid; ok.textContent = same ? 'Poids enregistré' : saved !== undefined ? 'Modifier le poids' : 'Enregistrer le poids';
    $('#hint').textContent = !valid ? 'Entre un poids de 35 à 300 kg' : same ? 'Ton poids' : 'Glisse la règle ou tape ton poids';
    track.setAttribute('aria-valuenow', val); track.setAttribute('aria-valuetext', kg(val) + ' kg');
  };
  const build = () => { // règle de 10 kg de part et d'autre de la valeur
    base = Math.max(350, Math.round(val * 10) - 100); const end = Math.min(3000, base + 200), half = track.clientWidth / 2;
    let h = ''; for (let i = base; i <= end; i++) { const x = half + (i - base) * PX; h += `<i class="${i % 10 ? i % 5 ? '' : 'm' : 'k'}" style="left:${x}px"></i>${i % 10 ? '' : `<b style="left:${x}px">${i / 10}</b>`}`; }
    ticks.style.width = (end - base) * PX + half * 2 + 'px'; ticks.innerHTML = h; place();
  };
  const place = () => { track.scrollLeft = (Math.round(val * 10) - base) * PX; };
  const set = v => { val = Calc.r1(Math.min(300, Math.max(35, v))); valid = true; inp.value = kg(val); label(); };
  set(val); build();
  track.onscroll = () => { if (!track.isConnected || document.activeElement === inp) return; const v = (base + Math.round(track.scrollLeft / PX)) / 10; if (v !== val || !valid) set(v); };
  track.onkeydown = ev => { const d = { ArrowRight: .1, ArrowUp: .1, ArrowLeft: -.1, ArrowDown: -.1 }[ev.key]; if (d) { ev.preventDefault(); set(val + d); build(); } };
  track.onpointerdown = () => inp.blur();
  inp.onfocus = () => inp.select();
  inp.oninput = () => { const v = parse(inp.value); valid = v >= 35 && v <= 300; if (valid) val = Calc.r1(v); label(); };
  inp.onblur = () => { if (!inp.isConnected) return; if (valid) set(val); else set(state.entries[day]?.w ?? Calc.lastWeight(state.entries, today()) ?? 75); build(); };
  inp.onkeydown = ev => { if (ev.key === 'Enter' && valid) { inp.blur(); ok.click(); } };
  ok.onclick = () => { if (put(day, 'w', val)) { label(); $('.trend').innerHTML = trendText(day) + projText(day); toast('Poids enregistré'); } };
  bindGoals();
  bindNav();
}
