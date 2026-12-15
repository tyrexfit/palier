/* ---------- Séances (onglet à part) ----------
   Une séance par jour : entries[d].x = exercices, entries[d].xt = type (Push, Jambes…).
   Ouvrir un type reprend les exercices de la dernière séance de ce type, avec ses séries « avant ». */
// Charges gardées en kg, montrées en kg ou en lb ; 0 = poids du corps.
const loadNum = k => num1(Calc.r1(toW(k)));
const kgTxt = k => k ? `${loadNum(k)} ${wU()}` : tx('PDC');
const EXOS_EN = ['Bench press', 'Incline dumbbell press', 'Squat', 'Deadlift', 'Romanian deadlift', 'Overhead press', 'Pull-ups', 'Barbell row', 'Dumbbell row', 'Lat pulldown', 'Dips', 'Leg press', 'Lunges', 'Hip thrust', 'Leg curl', 'Leg extension', 'Biceps curl', 'Triceps pushdown', 'Lateral raises', 'Standing calf raises', 'Push-ups', 'Plank'];
const TYPES_EN = ['Push', 'Pull', 'Legs', 'Upper body', 'Lower body', 'Full body', 'Chest and back', 'Arms and shoulders'];
const EXOS = ['Développé couché', 'Développé incliné haltères', 'Squat', 'Soulevé de terre', 'Soulevé de terre roumain', 'Développé militaire', 'Tractions', 'Rowing barre', 'Rowing haltère', 'Tirage vertical', 'Dips', 'Presse à cuisses', 'Fentes', 'Hip thrust', 'Leg curl', 'Leg extension', 'Curl biceps', 'Extension triceps poulie', 'Élévations latérales', 'Mollets debout', 'Pompes', 'Gainage'];
const TYPES = ['Push', 'Pull', 'Jambes', 'Haut du corps', 'Bas du corps', 'Full body', 'Pecs-dos', 'Bras-épaules'];
const sessions = () => Object.keys(state.entries).filter(d => state.entries[d].x?.length).sort().reverse();
const typeOf = d => state.entries[d].xt || tx('Séance');
function seances() {
  if (gym) return gymView();
  const t = today(), L = sessions(), types = [...new Set(L.map(typeOf))];
  view.innerHTML = !L.length ? `<div class="empty">${rex('hi')}<h1>${tx('Note ta première séance')}</h1><p class="mut">${tx('Tes exercices, tes séries et tes charges. La prochaine fois, l’app te remontre ce que tu as fait pour que tu saches quoi battre.')}</p><button class="btn" id="gnew" style="margin-top:20px">${tx('Commencer une séance')}</button></div>`
    : `${state.entries[t]?.x ? `<button class="btn" id="gtoday">${tx('Reprendre la séance du jour')}</button>` : `<h2 style="margin-top:4px">${tx('Commencer une séance')}</h2><div class="chips">${types.map((x, i) => `<button data-ty="${i}">${esc(x)}</button>`).join('')}<button id="gnew">${tx('+ Nouveau type')}</button></div>`}
      <h2>${tx('Historique')}</h2><section class="card list">${L.slice(0, 60).map(d => { const x = state.entries[d].x; return `<button class="frow" data-d="${d}"><span>${esc(typeOf(d))}<small>${esc(x.map(o => o.n).join(', '))}</small></span><b>${d === t ? tx('Aujourd’hui') : dt(d, { day: 'numeric', month: 'short' })}</b></button>`; }).join('')}</section>`;
  const open = (d, type) => { // d : séance existante à modifier ; sinon nouvelle séance aujourd'hui du type donné
    const base = d || (type ? L.find(x => typeOf(x) === type) : null), on = d || t;
    gym = { d: on, edit: !!d, t: type ?? (d ? state.entries[d].xt || '' : ''), ex: (base ? state.entries[base].x : []).map(o => {
      const old = d ? Calc.lastEx(state.entries, o.n, d)?.s || null : o.s;
      return { n: o.n, old, s: (d ? o.s : o.s).map(z => [...z]) }; }) };
    if (!gym.ex.length) gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] });
    render();
  };
  view.querySelectorAll('[data-ty]').forEach(b => b.onclick = () => open(null, types[b.dataset.ty]));
  view.querySelectorAll('[data-d]').forEach(b => b.onclick = () => open(b.dataset.d));
  if ($('#gnew')) $('#gnew').onclick = () => open(null, null);
  if ($('#gtoday')) $('#gtoday').onclick = () => open(t);
}
function gymView() {
  const names = [...new Set([...sessions().flatMap(d => state.entries[d].x.map(o => o.n)), ...(lang === 'en' ? EXOS_EN : EXOS)])];
  const val = v => Number.isFinite(v) ? String(v).replace('.', lang === 'fr' ? ',' : '.') : '';
  const load = v => Number.isFinite(v) ? val(Calc.r1(toW(v))) : ''; // charge en kg -> champ dans l'unité affichée
  const better = (n, o) => !o || !Number.isFinite(n[0]) || !Number.isFinite(n[1]) ? '' : n[1] > o[1] || (n[1] === o[1] && n[0] > o[0]) ? 'up' : n[1] < o[1] || (n[1] === o[1] && n[0] < o[0]) ? 'down' : '';
  const exo = (o, j) => `<section class="card exo" data-j="${j}"><div class="row between"><div class="field exn"><input data-n="${j}" list="gnl" autocomplete="off" maxlength="60" placeholder="${tx('Nom de l’exercice')}" value="${esc(o.n)}" aria-label="${tx('Exercice {n}', { n: j + 1 })}"></div><button type="button" class="del" data-dx="${j}" aria-label="${tx('Retirer cet exercice')}">×</button></div>
    <div class="set2 sh small mut" aria-hidden="true"><span></span><span>${tx('Avant')}</span><span>${tx('Rép.')}</span><span>${imperial ? 'Lb' : 'Kg'}</span><span></span></div>
    ${o.s.map((z, i) => { const p = o.old?.[i], b = better(z, p); return `<div class="set2"><span class="mut">${i + 1}</span><span class="old">${p ? `${p[0]} × ${kgTxt(p[1])}` : '–'}</span><div class="field"><input data-r="${j}.${i}" inputmode="numeric" autocomplete="off" value="${val(z[0])}" placeholder="0" aria-label="${tx('Répétitions, série {n}', { n: i + 1 })}${p ? tx(', avant {v}', { v: p[0] }) : ''}"></div><div class="field"><input data-k="${j}.${i}" inputmode="decimal" autocomplete="off" value="${load(z[1])}" placeholder="0" aria-label="${tx(imperial ? 'Livres, série {n}' : 'Kilos, série {n}', { n: i + 1 })}${p ? tx(', avant {v}', { v: loadNum(p[1]) }) : ''}"></div><span class="ar ${b}" aria-hidden="true">${b === 'up' ? '▲' : b === 'down' ? '▼' : ''}</span></div>`; }).join('')}
    <div class="row between"><button type="button" class="link small" data-as="${j}">${tx('+ Série')}</button>${o.s.length > 1 ? `<button type="button" class="link small mut" data-rs="${j}">${tx('Retirer la dernière')}</button>` : ''}</div></section>`;
  const isT = gym.d === today();
  view.innerHTML = `<div class="row day" style="margin-bottom:8px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${isT ? tx('Séance du jour') : tx('Séance du {d}', { d: dt(gym.d) })}</h1></div><form novalidate>
    <div class="q" style="margin-top:0"><label for="gt">${tx('Type de séance')}</label><div class="field"><input id="gt" list="gtl" autocomplete="off" maxlength="40" placeholder="${tx('Push, jambes, haut du corps…')}" value="${esc(gym.t)}"></div><datalist id="gtl">${[...new Set([...sessions().map(typeOf).filter(x => x !== tx('Séance')), ...(lang === 'en' ? TYPES_EN : TYPES)])].map(n => `<option value="${esc(n)}">`).join('')}</datalist></div>
    <datalist id="gnl">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <p class="small mut" style="margin:16px 0 8px">${tx('« Avant » : ta dernière fois sur cet exercice. ▲ tu fais mieux. 0 {u} pour le poids du corps.', { u: wU() })}</p>
    <div id="gex">${gym.ex.map(exo).join('')}</div>
    <button type="button" class="btn ghost" id="gadd">${tx('Ajouter un exercice')}</button>
    <p class="err" id="xe" role="alert"></p><div class="foot"><button class="btn">${tx('Enregistrer la séance')}</button>${gym.edit ? `<button type="button" class="btn link danger" id="gdel" style="background:none">${tx('Supprimer cette séance')}</button>` : ''}</div></form>`;
  const read = () => { gym.t = $('#gt').value; view.querySelectorAll('[data-n]').forEach(i => { gym.ex[i.dataset.n].n = i.value; });
    view.querySelectorAll('[data-r]').forEach(i => { const [j, k] = i.dataset.r.split('.'); gym.ex[j].s[k][0] = parse(i.value); });
    view.querySelectorAll('[data-k]').forEach(i => { const [j, k] = i.dataset.k.split('.'); gym.ex[j].s[k][1] = i.value.trim() ? fromW(parse(i.value)) : NaN; }); };
  const redraw = (focus, fresh) => { if (!fresh) read(); const y = scrollY; render(false); scrollTo(0, y); if (focus) view.querySelector(focus)?.focus(); };
  view.querySelectorAll('[data-as]').forEach(b => b.onclick = () => { read(); const o = gym.ex[b.dataset.as]; if (o.s.length >= 20) return toast(tx('20 séries au maximum.')); o.s.push([...o.s.at(-1)]); redraw(`[data-r="${b.dataset.as}.${o.s.length - 1}"]`); });
  view.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { read(); gym.ex[b.dataset.rs].s.pop(); redraw(); });
  view.querySelectorAll('[data-dx]').forEach(b => b.onclick = () => { read(); gym.ex.splice(+b.dataset.dx, 1); if (!gym.ex.length) gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(); });
  $('#gadd').onclick = () => { read(); if (gym.ex.length >= 30) return toast(tx('30 exercices au maximum.')); gym.ex.push({ n: '', old: null, s: [[NaN, NaN]] }); redraw(`[data-n="${gym.ex.length - 1}"]`); };
  view.querySelectorAll('[data-n]').forEach(i => i.onchange = () => { // exercice reconnu : on remet sa dernière fois
    read(); const o = gym.ex[i.dataset.n], L = Calc.lastEx(state.entries, o.n, gym.d);
    const known = names.find(x => Calc.norm(x) === Calc.norm(o.n.trim())); if (known) o.n = known;
    o.old = L?.s || null; if (L && o.s.every(z => !Number.isFinite(z[0]))) o.s = L.s.map(z => [...z]);
    redraw(null, true);
  });
  view.querySelectorAll('[data-r],[data-k]').forEach(i => { i.onfocus = () => i.select(); i.oninput = () => { // flèche en direct
    const [j, k] = (i.dataset.r || i.dataset.k).split('.'), o = gym.ex[j], row = i.closest('.set2'), n = [parse(row.querySelector('[data-r]').value), row.querySelector('[data-k]').value.trim() ? fromW(parse(row.querySelector('[data-k]').value)) : NaN], b = better(n, o.old?.[k]);
    const a = row.querySelector('.ar'); a.className = `ar ${b}`; a.textContent = b === 'up' ? '▲' : b === 'down' ? '▼' : ''; }; });
  const back = () => { gym = null; render(); };
  $('#fb').onclick = back;
  const store = (x, xt) => { const d = gym.d, before = state.entries[d], e = { ...before }; delete e.x; delete e.xt; if (x.length) Object.assign(e, { x }, xt ? { xt } : {}); if (Object.keys(e).length) state.entries[d] = e; else delete state.entries[d]; if (save()) return true; if (before) state.entries[d] = before; else delete state.entries[d]; return false; };
  view.querySelector('form').onsubmit = ev => {
    ev.preventDefault(); read();
    const L = gym.ex.filter(o => o.n.trim() || o.s.some(z => Number.isFinite(z[0])));
    const noName = L.findIndex(o => !o.n.trim()), badEx = L.findIndex(o => o.s.some(([r, k]) => !(r >= 1 && r <= 100 && Number.isInteger(r)) || !(k >= 0 && k <= 500.5)));
    const err = !L.length ? ['[data-n="0"]', tx('Ajoute au moins un exercice.')] : noName >= 0 ? [`[data-n="${gym.ex.indexOf(L[noName])}"]`, tx('Donne un nom à chaque exercice.')] : badEx >= 0 ? [`[data-n="${gym.ex.indexOf(L[badEx])}"]`, tx('{n} : chaque série doit avoir de 1 à 100 répétitions et une charge de 0 à {max}.', { n: L[badEx].n, max: imperial ? '1100 lb' : '500 kg' })] : null;
    if (err) { $('#xe').textContent = err[1]; return view.querySelector(err[0])?.focus(); }
    if (store(Calc.cleanEx(L.map(o => ({ n: o.n, s: o.s }))), gym.t.trim().replace(/\s+/g, ' ').slice(0, 40))) { toast(tx('Séance enregistrée')); back(); }
  };
  if ($('#gdel')) $('#gdel').onclick = () => ask(tx('Supprimer cette séance ?'), tx('Supprimer'), () => { if (store([], '')) { toast(tx('Séance supprimée')); back(); } });
}
