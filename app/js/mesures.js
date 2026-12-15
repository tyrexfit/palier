/* ---------- Courbe ---------- */
function mesures() {
  if (!['poids', 'taille'].includes(mview)) mview = 'poids';
  ({ poids: courbe, taille })[mview]();
  view.insertAdjacentHTML('afterbegin', `<div class="seg" style="margin-top:0" role="group" aria-label="${tx('Mesure')}">${[['poids', 'Poids'], ['taille', 'Mensurations']].map(([v, l]) => `<button data-m="${v}" aria-pressed="${mview === v}">${tx(l)}</button>`).join('')}</div>`);
  view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mview = b.dataset.m; render(); });
}
const WAIST = {
  bas: 'Sous 0,4 : c’est bas. Si tu es fatigué ou que tu perds du poids sans le vouloir, parles-en à un médecin.',
  ok: 'Ton tour de taille fait moins de la moitié de ta taille : pas de risque accru pour la santé.',
  plus: 'Ton tour de taille dépasse la moitié de ta taille : le risque pour la santé augmente. Le faire baisser est un bon objectif.',
  haut: 'Le risque pour la santé est nettement plus élevé. Un avis médical est utile, en plus de ton suivi ici.',
  imc: 'À ton poids actuel, ce repère est peu fiable. Suis plutôt l’évolution, et fais le point avec un médecin.'
};
const HOW = {
  h: [['c', 'Tour de cou', 'Juste sous la pomme d’Adam, épaules relâchées.'], ['t', 'Tour de taille', 'À hauteur du nombril, ventre relâché, après avoir soufflé normalement.']],
  f: [['c', 'Tour de cou', 'Juste sous le larynx, épaules relâchées.'], ['t', 'Tour de taille', 'À l’endroit le plus fin, entre les côtes et le nombril, après avoir soufflé normalement.'], ['h', 'Tour de hanches', 'À l’endroit le plus large des fesses, pieds joints.']]
};
const LIM = { c: [20, 70, 'cou'], t: [40, 200, 'taille'], h: [50, 200, 'hanches'] };
// Les tours sont gardés en cm ; v et hint arrivent déjà dans l'unité affichée.
const tourField = (f, label, how, v, hint) => `<div class="tour"><label for="m-${f}">${tx(label)}<small>${tx(how)}</small></label><div class="field"><input id="m-${f}" data-t="${f}" inputmode="decimal" autocomplete="off" value="${v ?? ''}" placeholder="${hint ?? '–'}"><span>${lU()}</span></div></div>`;
const cmIn = v => num1(Calc.r1(toL(v))); // tour en cm -> texte dans l'unité affichée
const BFNOTE = 'Méthode US Navy : compte environ 3 à 4 points d’erreur, parfois plus. Suis surtout la tendance.';
function taille() {
  const t = today(), W = Calc.waist(state, t), en = state.entries, p = state.profile, half = p.height / 2, fs = HOW[p.sex];
  const days = Object.keys(en).filter(d => d <= t && ['t', 'c', 'h'].some(f => en[d][f] !== undefined)).sort(), wd = days.filter(d => en[d].t !== undefined);
  const bfs = wd.map(d => ({ d, v: Calc.navy(state, d) })).filter(x => x.v !== null), bf = bfs.at(-1), shown = bf && W && bf.d === W.last;
  const lastOf = f => { const d = days.filter(x => x < t && en[x][f] !== undefined).at(-1); return d ? cmIn(en[d][f]) : null; };
  const series = { bf: bfs.length > 1, t: wd.length > 1 }, cur = series[tview] ? tview : series.bf ? 'bf' : 't';
  view.innerHTML = `${shown ? `<p class="mut">${tx('Masse grasse estimée, {d}', { d: dt(bf.d) })}</p><div class="hero">${nf(bf.v)} <small>%</small></div><p class="small mut">${tx(BFNOTE)}</p>${p.bf === Math.round(bf.v) ? '' : `<button class="btn ghost" id="usebf" style="margin-top:12px">${tx('Utiliser {n} % dans mon profil', { n: nf(bf.v) })}</button>`}`
    : `<div class="empty">${rex('', true)}<h1>${tx('Estime ta masse grasse')}</h1><p class="mut">${tx('Il te faut un mètre de couture et deux minutes.')}</p></div>`}
    <form novalidate class="card" style="margin-top:20px"><b>${tx('Mesures d’aujourd’hui')}</b>${fs.map(([f, l, h]) => tourField(f, l, h, en[t]?.[f] !== undefined ? cmIn(en[t][f]) : null, lastOf(f))).join('')}<p class="err" id="te" role="alert"></p><button class="btn" style="margin-top:12px">${tx('Enregistrer')}</button><p class="mut small" style="margin-top:12px">${tx('Une fois par semaine suffit, le matin à jeun. Le mètre touche la peau sans serrer.')}</p></form>
    ${W ? `<section class="card" style="margin-top:12px"><dl><dt>${tx('Tour de taille')}</dt><dd>${len(W.cm, 1)}${W.change === null ? '' : `<small>${tx('{c} depuis le {d}', { c: `${signed(toL(W.change))} ${lU()}`, d: dt(W.from) })}</small>`}</dd><dt>${tx('Tour de taille ÷ taille')}</dt><dd>${nf(W.ratio, 2)}</dd></dl><p class="small">${W.recomp ? tx('Ton poids bouge peu et ton tour de taille baisse : bon signe, tu perds sûrement du gras.') + ' ' : ''}${tx(WAIST[W.level])}</p></section>` : ''}
    ${series.bf || series.t ? `${series.bf && series.t ? `<div class="seg" role="group" aria-label="${tx('Courbe affichée')}">${[['bf', 'Masse grasse'], ['t', 'Tour de taille']].map(([v, l]) => `<button data-v="${v}" aria-pressed="${cur === v}">${tx(l)}</button>`).join('')}</div>` : ''}<div class="card plot" style="margin-top:12px"><div class="read" aria-live="polite"></div><div id="svg"></div></div>` : ''}
    ${days.length ? `<details><summary>${tx('Voir les mesures')}</summary><table><thead><tr><th>${tx('Date')}</th>${fs.map(x => `<th>${lang === 'fr' ? x[1].replace('Tour de ', '') : tx(x[1])}</th>`).join('')}<th>${tx('Gras')}</th></tr></thead><tbody>${days.slice().reverse().map(d => { const b = Calc.navy(state, d); return `<tr><td>${dt(d, { day: 'numeric', month: 'short' })}</td>${fs.map(([f]) => `<td>${en[d][f] === undefined ? '–' : cmIn(en[d][f])}</td>`).join('')}<td>${b === null ? '–' : nf(b) + ' %'}</td></tr>`; }).join('')}</tbody></table></details>` : ''}`;
  view.querySelector('form').onsubmit = e => {
    e.preventDefault(); const vals = {};
    for (const [f] of fs) {
      const raw = $(`#m-${f}`).value.trim(), v = fromL(parse(raw)), [a, b, n] = LIM[f];
      if (raw && !(v >= a - .05 && v <= b + .05)) { $('#te').textContent = tx(`Tour de ${n} : entre de {a} à {b}.`, { a: num1(Math.ceil(toL(a))), b: `${num1(Math.floor(toL(b)))} ${lU()}` }); return $(`#m-${f}`).focus(); }
      vals[f] = raw ? Calc.r1(v) : null;
    }
    if (!Object.values(vals).some(v => v !== null) && !fs.some(([f]) => en[t]?.[f] !== undefined)) { $('#te').textContent = tx('Entre au moins une mesure.'); return; }
    if (vals.t && vals.c && vals.t <= vals.c) { $('#te').textContent = tx('Le tour de taille doit être plus grand que le cou. Vérifie tes mesures.'); return; }
    const old = state.entries[t], ne = { ...old };
    for (const f in vals) if (vals[f] === null) delete ne[f]; else ne[f] = vals[f];
    if (Object.keys(ne).length) state.entries[t] = ne; else delete state.entries[t];
    if (save()) { toast(tx('Mesures enregistrées')); render(); } else if (old) state.entries[t] = old; else delete state.entries[t];
  };
  if ($('#usebf')) $('#usebf').onclick = () => { const old = state; state = { ...state, profile: { ...p, bf: Math.round(bf.v) } }; if (save()) { toast(tx('Profil mis à jour. Ton poids conseillé en tiendra compte.'), 3500); render(false); } else state = old; };
  view.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { tview = b.dataset.v; render(false); });
  if (series.bf || series.t) {
    const n = Math.max(30, Calc.diffDays(wd[0], t) + 1), by = new Map(bfs.map(x => [x.d, x.v]));
    // tours convertis dans l'unité affichée avant le tracé
    const pts = Array.from({ length: n }, (_, i) => { const d = Calc.addDays(t, i - n + 1), v = cur === 'bf' ? by.get(d) : en[d]?.t === undefined ? undefined : toL(en[d].t); return { d, w: v, a: v ?? null }; });
    plot(pts, { ref: cur === 't' ? toL(half) : null, refText: tx('Moitié de ta taille {c}', { c: len(half, toL(half) % 1 ? 1 : 0) }), join: true, text: q => q.w === undefined ? tx('Pas de mesure') : cur === 'bf' ? tx('Environ {n} %', { n: nf(q.w) }) : `${nf(q.w, 1)} ${lU()}` });
  }
}
function courbe() {
  const t = today(), en = state.entries, p = state.profile, a = Calc.avg7(en, t), pr = Calc.projection(state, t);
  const days = Object.keys(en).filter(d => d <= t && en[d].w !== undefined).sort();
  const w = { w: wt(p.target) }, say = p.goal === 'recomp' ? tx('Objectif : un poids stable.') : !pr ? tx('Objectif : {w}. La date estimée arrive après trois semaines de pesées.', w) : pr.done ? tx('Objectif de {w} atteint.', w) : pr.away ? tx('Sur deux semaines, ta tendance ne va pas vers {w}.', w) : tx('À ce rythme, {w} vers le {d}.', { ...w, d: dLong(pr.date) });
  const n = range || Math.max(30, days.length ? Calc.diffDays(days[0], t) + 1 : 30);
  // tracé dans l'unité affichée (kg ou lb)
  const cv = v => v == null ? v : toW(v), goal = toW(p.target);
  const pts = Array.from({ length: n }, (_, i) => { const d = Calc.addDays(t, i - n + 1); return { d, w: cv(en[d]?.w), a: cv(Calc.avg7(en, d)) }; });
  // Prévision en pointillés jusqu'à l'objectif, sur au plus la moitié de la largeur du graphique
  const togo = pr?.date && a !== null ? Calc.diffDays(t, pr.date) : 0, fut = Math.min(togo, Math.round(n * .5));
  if (fut) { const A = toW(a); pts.at(-1).f = A; for (let j = 1; j <= fut; j++) pts.push({ d: Calc.addDays(t, j), a: null, f: A + (goal - A) * j / togo }); }
  const ys = pts.flatMap(q => [q.w, q.a]).filter(Number.isFinite);
  const W1 = v => nf(v, 1);
  view.innerHTML = `<p class="mut">${tx('Moyenne sur 7 jours')}</p><div class="hero">${a === null ? '–' : kg(a)} <small>${wU()}</small></div><p>${a === null ? trendText(t) + '.' : say}</p>
    <div class="seg" role="group" aria-label="${tx('Période')}">${[[30, '30 jours'], [90, '90 jours'], [0, 'Tout']].map(([v, l]) => `<button data-r="${v}" aria-pressed="${range === v}">${tx(l)}</button>`).join('')}</div>
    <div class="card plot">${ys.length ? `<div class="read" aria-live="polite"></div><div id="svg"></div><div class="keys"><span><i></i>${tx('Moyenne sur 7 jours')}</span><span><i class="d"></i>${tx('Pesée du jour')}</span>${fut ? `<span><i class="p"></i>${tx('Prévision')}</span>` : ''}</div>` : `<div class="empty">${rex('', true)}</div><p style="padding:0 12px 20px;text-align:center">${tx('Aucune pesée sur cette période. Ajoute ton poids dans l’onglet Jour.')}</p>`}</div>
    ${ys.length ? `<details><summary>${tx('Voir les chiffres')}</summary><table><thead><tr><th>${tx('Date')}</th><th>${tx('Pesée')}</th><th>${tx('Moyenne')}</th></tr></thead><tbody>${pts.filter(q => q.w !== undefined).reverse().map(q => `<tr><td>${dt(q.d, { day: 'numeric', month: 'short' })}</td><td>${W1(q.w)}</td><td>${q.a === null ? '–' : W1(q.a)}</td></tr>`).join('')}</tbody></table></details>` : ''}`;
  view.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { range = +b.dataset.r; render(false); });
  const U = v => `${W1(v)} ${wU()}`;
  if (ys.length) plot(pts, { ref: p.goal === 'recomp' ? null : goal, refText: p.goal === 'recomp' ? '' : tx('Objectif {x}', { x: wt(p.target) }), text: q => q.a === null && q.f !== undefined ? tx(q.d === pr.date ? 'Prévision : {w}, objectif atteint' : 'Prévision : {w}', { w: U(q.f) }) : `${q.w === undefined ? tx('Pas de pesée') : tx('Pesée {w}', { w: U(q.w) })}${q.a === null ? '' : tx(', moyenne {w}', { w: U(q.a) })}` });
}
/* Courbe commune. join : relie les points même s'il manque des jours entre eux. */
function plot(pts, { ref: target, refText, join, text }) {
  const n = pts.length, ys = pts.flatMap(q => [q.w, q.a, q.f]).filter(Number.isFinite);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  const showT = target && target > lo - 3 && target < hi + 3;
  if (showT) { lo = Math.min(lo, target); hi = Math.max(hi, target); }
  const st = [1, 2, 5, 10, 20, 50].find(s => Math.ceil((hi + .2) / s) - Math.floor((lo - .2) / s) <= 5) || 100;
  lo = Math.floor((lo - .2) / st) * st; hi = Math.ceil((hi + .2) / st) * st;
  const W = $('#svg').clientWidth, H = 230, L = 36, R = 12, T = 10, B = 26;
  const x = i => L + i / (n - 1) * (W - L - R), y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let g = ''; for (let v = lo; v <= hi; v += st) g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  [0, (n - 1) >> 1, n - 1].forEach((i, k) => { g += `<text x="${x(i)}" y="${H - 6}" text-anchor="${['start', 'middle', 'end'][k]}">${dt(pts[i].d, { day: 'numeric', month: 'short' })}</text>`; });
  let path = '', pen = false; pts.forEach((q, i) => { if (q.a === null) { if (!join) pen = false; return; } path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(q.a).toFixed(1)}`; pen = true; });
  const fp = pts.map((q, i) => q.f === undefined ? '' : `${x(i).toFixed(1)} ${y(q.f).toFixed(1)}`).filter(Boolean), proj = fp.length > 1 ? `<path d="M${fp.join('L')}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" opacity=".8"/>` : '';
  const dots = pts.map((q, i) => q.w === undefined ? '' : `<circle cx="${x(i)}" cy="${y(q.w)}" r="${join ? 4 : n > 60 ? 2 : 3}" fill="var(${join ? '--acc' : '--dot'})"/>`).join('');
  const ref = showT ? `<line x1="${L}" x2="${W - R}" y1="${y(target)}" y2="${y(target)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 4}" y="${y(target) - 6}" style="paint-order:stroke;stroke:var(--card);stroke-width:4px">${refText}</text>` : '';
  $('#svg').innerHTML = `<svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${tx('Évolution dans le temps')}">${g}${dots}${ref}${proj}<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><g id="cur"></g></svg>`;
  const show = i => {
    const q = pts[i]; $('.read').innerHTML = `<b>${dt(q.d, { weekday: 'long', day: 'numeric', month: 'long' })}</b><br>${text(q)}`;
    $('#cur').innerHTML = `<line x1="${x(i)}" x2="${x(i)}" y1="${T}" y2="${H - B}" stroke="var(--mut)"/>${(v => v == null ? '' : `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="var(--acc)" stroke="var(--card)" stroke-width="2"/>`)(q.a ?? q.f)}`;
  };
  const svg = $('#svg svg'), move = ev => { const r = svg.getBoundingClientRect(); show(Math.max(0, Math.min(n - 1, Math.round((ev.clientX - r.left - L) / (W - L - R) * (n - 1))))); };
  svg.onpointerdown = move; svg.onpointermove = move;
  show(pts.findLastIndex(q => q.w !== undefined));
}
