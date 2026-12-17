/* ---------- Profil ---------- */
/* Modifier l'objectif : le questionnaire, prérempli. at = 2 ouvre directement « Ton activité ». */
function startEdit(at = 0) {
  const p = state.profile;
  draft = { ...p, sports: p.sports?.map(x => ({ ...x })), mlevel: p.level, weight: Calc.r1(Calc.avg7(state.entries, today()) ?? Calc.lastWeight(state.entries, today()) ?? 75) };
  draft.sig = p.goal === 'recomp' ? '' : sig(draft); step = at; render();
}
/* Jours de la semaine, lundi d'abord : [lettre, nom complet] dans la langue de l'app. */
const WDAYS = () => [0, 1, 2, 3, 4, 5, 6].map(i => { const d = new Date(2024, 0, 1 + i, 12); return [d.toLocaleDateString(LOC(), { weekday: 'narrow' }), d.toLocaleDateString(LOC(), { weekday: 'long' })]; });
/* Profil : objectif, plan et défi ; Réglages et Compte et sauvegarde sont des pages à part (pview). */
const subHead = (t, id = 'pb') => `<div class="row day" style="margin-bottom:12px"><button id="${id}" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${t}</h1></div>`;
const asSub = t => { view.insertAdjacentHTML('afterbegin', subHead(t)); $('#pb').onclick = () => { pview = null; cgoal = null; render(); }; };
function profil() {
  if (fview) return amis();
  if (aview) return autoPas();
  if (pview === 'reglages') return reglages();
  if (pview === 'compte') return compte();
  if (pview === 'trophees') return trophees();
  if (pview === 'bilan') { bilan(); return asSub(tx('Bilan de la semaine')); }
  if (pview === 'conseils') { conseils(); return asSub(tx('Conseils')); }
  if (pview === 'stats') { stats(); return asSub(tx('Mes stats')); }
  if (pview === 'dino') return dinoView();
  const p = state.profile, pl = state.plan, s = Cloud.session();
  // Jours d'entraînement : objectifs du jour de séance et du jour de repos (un lundi prévu, ou un jour non prévu)
  const td = state.tdays?.length > 0 && state.tdays.length < 7, ex = i => Calc.dayPlan({ ...state, entries: {} }, Calc.addDays(Calc.monday(today()), i));
  const split = (k, u) => { const T = ex(state.tdays[0]), R = ex([0, 1, 2, 3, 4, 5, 6].find(i => !state.tdays.includes(i))); return `${nf(T[k])} / ${nf(R[k])}${u}`; }, sr = td ? `<small class="sr">${tx('séance')} / ${tx('repos')}</small>` : '';
  const B = Calc.badges(state, today()), won = B.filter(b => b.ok), wk = Calc.weekly(state, today());
  const saveTxt = s ? tx('Sauvegarde en ligne activée') : state.backupAt ? tx('Pas de sauvegarde en ligne, dernière copie le {d}', { d: dt(state.backupAt) }) : tx('Pas de sauvegarde en ligne');
  view.innerHTML = `<h1>${tx(GOALS[p.goal][0])}</h1><p class="mut">${p.goal === 'recomp' ? tx('Poids stable') : tx('{w}, à {r} par semaine', { w: wt(p.target), r: `${nf(toW(p.pace), 2)} ${wU()}` })}</p>
    <h2>${tx('Ton plan par jour')}</h2><section class="card"><dl><dt>${tx('Calories')}${sr}</dt><dd>${td ? split('kcal', ' kcal') : `${nf(pl.kcal)} kcal`}</dd><dt>${tx('Protéines')}</dt><dd>${pl.p} g</dd><dt>${tx('Glucides')}${sr}</dt><dd>${td ? split('c', ' g') : `${pl.c} g`}</dd><dt>${tx('Lipides')}</dt><dd>${pl.f} g</dd><dt>${tx('Pas')}</dt><dd>${nf(pl.steps)}</dd></dl>
      <div class="tdays"><b>${tx('Jours d’entraînement')}</b><div class="seg days" role="group" aria-label="${tx('Jours d’entraînement')}">${WDAYS().map((l, i) => `<button data-td="${i}" aria-pressed="${!!state.tdays?.includes(i)}" aria-label="${l[1]}">${l[0]}</button>`).join('')}</div>
      <p class="small mut">${td ? tx('Plus de glucides les jours de séance, moins les jours de repos. Un jour où tu notes une séance compte aussi. Ta moyenne de la semaine ne change pas.') : tx('Choisis tes jours de séance : tu auras plus de glucides ces jours-là, et moins les jours de repos.')}</p></div></section>
    ${aboRow()}
    <section class="card list" style="margin-top:12px"><button class="frow dinorow" id="pdin">${dinoSvg(myDino(), { xmas: false, cls: 'mini' })}<span>${tx('Mon dino')}<small>${tx('Couleurs et accessoires, vu par tes amis')}</small></span><b aria-hidden="true">›</b></button><button class="frow" id="pbil"><span>${tx('Bilan de la semaine')}<small>${verdictOf(wk)[0]}</small></span><b aria-hidden="true">›</b></button><button class="frow" id="pst"><span>${tx('Mes stats')}${premium ? '' : ` <span class="pbadge">${tx('Bientôt')}</span>`}<small>${tx('Mois par mois, dépense réelle, records, export')}</small></span><b aria-hidden="true">›</b></button></section>
    <button class="btn ghost" id="edit" style="margin-top:12px">${tx('Modifier mon objectif')}</button>
    <h2>${noel ? tx('Défi des fêtes') : tx('Défi de pas entre potes')}</h2><section class="card"><p>${localStorage.getItem(FON) ? tx('Ton classement de la semaine contre tes amis.') : tx('Invite tes amis et comparez vos pas de la semaine et du jour.')}</p><button class="btn" id="fopen" style="margin-top:12px">${localStorage.getItem(FON) ? tx('Voir le classement') : tx('Mes amis')}</button></section>
    <h2>${tx('Trophées')}</h2><section class="card list"><button class="frow" id="ptro"><span>${tx('{a} sur {b} débloqués', { a: won.length, b: B.length })}<small class="medals">${won.length ? won.slice(-8).map(b => b.icon).join(' ') : tx('Pèse-toi, note tes repas, marche : ils arrivent vite.')}</small></span><b aria-hidden="true">›</b></button></section>
    <section class="card list" id="prow" style="margin-top:24px">
      <button class="frow" id="preg"><span>${tx('Réglages')}<small>${[pasAuto() ? tx('Pas automatiques activés') : tx('Pas automatiques'), tx('langue'), tx('unités'), tx('thème de Noël'), ...(APP ? [tx('tour guidé')] : [])].join(', ')}</small></span><b aria-hidden="true">›</b></button>
      <button class="frow" id="pacc"><span>${tx('Compte et sauvegarde')}<small>${saveTxt}</small></span><b aria-hidden="true">›</b></button>
      <button class="frow" id="pinf"><span>${tx('Vie privée et infos')}<small>${tx('Tes données, tes droits, les sources')}</small></span><b aria-hidden="true">›</b></button>
      <button class="frow" id="pcon"><span>${tx('Conseils')}<small>${tx('Calories, protéines, rythme : avec les sources')}</small></span><b aria-hidden="true">›</b></button>
    </section>`;
  $('#edit').onclick = () => startEdit();
  $('#fopen').onclick = () => { fview = true; render(); };
  $('#preg').onclick = () => { pview = 'reglages'; render(); };
  $('#pacc').onclick = () => { pview = 'compte'; render(); };
  $('#ptro').onclick = () => { pview = 'trophees'; render(); };
  $('#pbil').onclick = () => { pview = 'bilan'; render(); };
  $('#pdin').onclick = () => { pview = 'dino'; render(); };
  aboRowBind();
  $('#pst').onclick = () => { pview = 'stats'; render(); };
  $('#pcon').onclick = () => { pview = 'conseils'; render(); };
  view.querySelectorAll('[data-td]').forEach(b => b.onclick = () => {
    const i = +b.dataset.td, cur = state.tdays || [], o = state;
    state = { ...state, tdays: (cur.includes(i) ? cur.filter(x => x !== i) : [...cur, i]).sort() };
    if (save()) render(false); else state = o;
  });
  $('#pinf').onclick = () => { info = true; render(); };
}
function reglages() {
  const seg = (k, cur, list, label) => `<div class="setrow"><b>${label}</b><div class="seg" style="margin:8px 0 0" role="group" aria-label="${label}">${list.map(([v, l]) => `<button data-${k}="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div></div>`;
  view.innerHTML = `${subHead(tx('Réglages'))}<section class="card"><div class="setrow"><b>${tx('Langue')}</b><button class="langrow" id="langb" aria-haspopup="dialog">${LANGS[lang]}<svg aria-hidden="true" width="14" height="9" viewBox="0 0 14 9"><path d="M1.5 1.5l5.5 5.5 5.5-5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>${seg('units', imperial ? 'imperial' : 'metric', [['metric', 'kg · cm'], ['imperial', 'lb · ft']], tx('Unités'))}</section>
    <section class="card" style="margin-top:12px"><label class="switch"><span><b>${tx('Pas automatiques')}</b><small>${NATIF ? tx(OS === 'ios' ? 'Lus dans l’app Santé de ton iPhone.' : 'Lus dans Health Connect.') : tx('Sur iPhone : un Raccourci envoie tes pas de l’app Santé.')}</small></span><input type="checkbox" role="switch" id="apas" ${pasAuto() ? 'checked' : ''}></label>${NATIF ? natifReglages() : ''}${!NATIF && localStorage.getItem(APAS) ? `<button class="link small" id="aset" style="padding:0">${tx('Revoir le mode d’emploi')}</button>` : ''}<div class="noelset"><b>${tx('Thème de Noël')}</b><div class="seg" style="margin:8px 0 0" role="group" aria-label="${tx('Thème de Noël')}">${[['auto', 'Auto'], ['oui', 'Toujours'], ['non', 'Jamais']].map(([v, l]) => `<button data-noel="${v}" aria-pressed="${(localStorage.getItem(NOEL) || 'auto') === v}">${tx(l)}</button>`).join('')}</div></div><p class="small mut" style="margin-top:6px">${tx('Auto : du 1er décembre au 6 janvier.')}</p></section>${APP ? `<button class="btn ghost" id="tourb" style="margin-top:12px">${tx('Revoir le tour guidé')}</button>` : ''}`;
  // Langue : un menu qui monte du bas (tient avec autant de langues qu'on veut). Le petit nom en dessous est écrit par le téléphone dans la langue de l'app.
  $('#langb').onclick = () => {
    let dn = null; try { dn = new Intl.DisplayNames([LOCS[lang] || lang], { type: 'language' }); } catch { /* vieux navigateur */ }
    const d = document.createElement('dialog'); d.className = 'sheet'; d.setAttribute('aria-label', tx('Langue'));
    d.innerHTML = `<div class="grab" aria-hidden="true"></div><b>${tx('Langue')}</b><div role="listbox">${Object.entries(LANGS).map(([v, l]) => { const sub = dn?.of(v); return `<button role="option" data-lang="${v}" aria-selected="${v === lang}"><span lang="${v}">${l}${sub && sub.toLowerCase() !== l.toLowerCase() ? `<small>${sub}</small>` : ''}</span>${v === lang ? '<i aria-hidden="true">✓</i>' : ''}</button>`; }).join('')}</div>`;
    document.body.append(d); d.showModal();
    const close = () => { d.classList.add('out'); setTimeout(() => d.remove(), 200); };
    d.onclick = e => { if (e.target === d) return close(); const b = e.target.closest('[data-lang]'); if (!b) return; if (b.dataset.lang === lang) return close();
      // la page se recharge pour charger la langue : on revient ensuite ici, dans Réglages
      try { sessionStorage.setItem('palier.retour', 'reglages'); } catch { /* navigation privée */ } setLang(b.dataset.lang); };
    d.oncancel = e => { e.preventDefault(); close(); };
  };
  view.querySelectorAll('[data-units]').forEach(b => b.onclick = () => { setUnits(b.dataset.units); render(false); });
  $('#pb').onclick = () => { pview = null; render(); };
  view.querySelectorAll('[data-noel]').forEach(b => b.onclick = () => { try { b.dataset.noel === 'auto' ? localStorage.removeItem(NOEL) : localStorage.setItem(NOEL, b.dataset.noel); } catch { /* stockage plein */ } noelApply(); render(false); });
  if ($('#tourb')) $('#tourb').onclick = () => { localStorage.removeItem(TOUR); pview = null; tourStart(); };
  natifBind();
  $('#apas').onchange = async e => {
    if (NATIF) { // Santé / Health Connect : rien à installer, juste l'autorisation
      if (!e.target.checked) { localStorage.removeItem(SANTE); toast(tx('Pas automatiques arrêtés')); return render(false); }
      if (await santeOn()) { toast(tx('Pas automatiques activés')); return render(false); }
      e.target.checked = false; return toast(tx(OS === 'ios' ? 'Santé n’est pas disponible sur cet appareil.' : 'Installe Health Connect pour lire tes pas.'), 5000);
    }
    if (e.target.checked) { aview = true; return render(); }
    e.target.checked = true;
    ask(tx('Arrêter les pas automatiques ? Ton lien ne marchera plus. Les pas déjà notés restent.'), tx('Arrêter'), async () => {
      try { if (Cloud.session()) await Cloud.stepStop(); } catch { /* hors ligne : le lien restera actif côté serveur */ }
      localStorage.removeItem(APAS); toast(tx('Pas automatiques arrêtés')); render(false);
    });
  };
  if ($('#aset')) $('#aset').onclick = () => { aview = true; render(); };
}
function compte() {
  view.innerHTML = `${subHead(tx('Compte et sauvegarde'))}${account().replace(/^<h2>/, '<h2 style="margin-top:8px">')}
    <h2>${tx('Copie de secours')}</h2><p class="mut small" style="margin-bottom:12px">${tx('Un fichier à garder où tu veux, par exemple dans iCloud ou Google Drive.')}<br>${tx('Dernière copie : {d}.', { d: state.backupAt ? dLong(state.backupAt) : tx('aucune') })}</p>
    <button class="btn" id="exp">${tx('Sauvegarder mes données')}</button><button class="btn ghost" id="imp">${tx('Restaurer une sauvegarde')}</button><button class="btn link danger" id="del" style="background:none">${tx('Tout effacer')}</button>`;
  $('#pb').onclick = () => { pview = null; render(); };
  $('#imp').onclick = restore;
  $('#exp').onclick = backup;
  bindAccount();
  const on = !!Cloud.session();
  $('#del').onclick = () => ask(on ? tx('Effacer tout ce qui est sur ce téléphone : profil, pesées, repas, séances et mesures ? Ta copie en ligne reste sur ton compte, et tu seras déconnecté.') : tx('Effacer tout : profil, pesées, repas, séances et mesures ? C’est définitif. Pense à « Sauvegarder mes données » avant si tu veux les garder.'), tx('Tout effacer'), () => { try { localStorage.removeItem(KEY); } catch { return toast(tx('Effacement impossible')); } if (on) Cloud.signOut(); state = null; draft = null; step = 0; pview = null; render(); });
}
/* ---------- Pas automatiques (Raccourci iPhone) ----------
   Le Raccourci lit les pas du jour dans Santé et appelle /functions/v1/pas avec un jeton secret ;
   l'app récupère ces pas à chaque synchro et garde la plus grande valeur du jour. */
const APAS = 'palier.autopas';
async function pullSteps() {
  if (!localStorage.getItem(APAS) || !Cloud.session() || !state) return;
  const rows = await Cloud.stepsSince(Calc.addDays(today(), -14)); let n = 0;
  for (const { day: d, steps } of rows) {
    const cur = state.entries[d]?.s || 0;
    if (Number.isInteger(steps) && steps > cur) { state.entries[d] = { ...state.entries[d], s: steps }; n++; }
  }
  if (n && save() && tab === 'jour' && !document.activeElement?.matches('input')) renderGoals();
  return rows;
}
async function autoPas() {
  const head = `<div class="row day" style="margin-bottom:12px"><button id="fb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Pas automatiques')}</h1></div>`;
  const back = () => { aview = false; render(); };
  if (!Cloud.session()) {
    view.innerHTML = `${head}<div class="empty">${rex('hi')}<p>${tx('Il te faut un compte : c’est lui qui reçoit tes pas envoyés par l’iPhone.')}</p><button class="btn" id="lin" style="margin-top:20px">${tx('Créer mon compte')}</button></div>`;
    $('#fb').onclick = back; $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return;
  }
  view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:40px 0">${tx('Préparation de ton lien…')}</p>`; $('#fb').onclick = back;
  let tok;
  try { tok = await Cloud.stepToken(); } catch (e) {
    if (!aview || tab !== 'profil') return;
    view.innerHTML = `${head}<p style="text-align:center;padding:32px 0 16px">${e.kind === 'offline' ? tx('Pas de connexion internet.') : tx('Le serveur ne répond pas. Réessaie dans un instant.')}</p><button class="btn ghost" id="fr">${tx('Réessayer')}</button>`;
    $('#fb').onclick = back; $('#fr').onclick = () => render(false); return;
  }
  if (!aview || tab !== 'profil') return;
  localStorage.setItem(APAS, '1');
  const url = Cloud.stepUrl(tok);
  view.innerHTML = `${head}<p>${tx('Un Raccourci iPhone lit tes pas dans l’app Santé et les envoie à Dinokal, plusieurs fois par jour, sans rien toucher. À faire une seule fois, environ 3 minutes.')}</p>
    <h2>${tx('1. Copie ton lien')}</h2><section class="card"><p class="small mut">${tx('Ton lien personnel. Ne le partage pas : il permet d’envoyer des pas sur ton compte.')}</p><p class="link-box">${esc(url)}</p><button class="btn" id="acopy" style="margin-top:12px">${tx('Copier le lien')}</button></section>
    <h2>${tx('2. Crée le Raccourci')}</h2><ol class="how">
      <li>${tx('Ouvre l’app <b>Raccourcis</b>, onglet <b>Raccourcis</b>, puis touche <b>+</b>. Renomme-le « Pas Dinokal ».')}</li>
      <li>${tx('Ajoute l’action <b>Rechercher des échantillons de santé</b>. Choisis le type <b>Pas</b>, ajoute le filtre <b>Date de début</b> <b>est aujourd’hui</b>.')}</li>
      <li>${tx('Ajoute l’action <b>Calculer des statistiques</b> et choisis <b>Somme</b>.')}</li>
      <li>${tx('Ajoute l’action <b>Obtenir le contenu de l’URL</b>. Dans l’URL, colle ton lien, puis juste à la fin, sans espace, insère la variable <b>Statistiques</b> (la somme).')}</li>
      <li>${tx('Touche ▶︎ pour l’essayer. La première fois, autorise l’accès à Santé. Tu dois voir « ✓ … pas envoyés ».')}</li></ol>
    <h2>${tx('3. Rends-le automatique')}</h2><ol class="how">
      <li>${tx('Dans Raccourcis, onglet <b>Automatisation</b>, touche <b>+</b>, puis <b>Heure de la journée</b>.')}</li>
      <li>${tx('Choisis par exemple <b>22:00</b>, <b>Quotidiennement</b>, et coche <b>Exécuter immédiatement</b>.')}</li>
      <li>${tx('Choisis le raccourci <b>Pas Dinokal</b>. Refais-le pour 13:00 et 18:00 si tu veux un classement à jour dans la journée.')}</li></ol>
    <button class="btn ghost" id="acheck" style="margin-top:20px">${tx('Vérifier les pas reçus')}</button><p class="small" id="ares" role="status" style="margin-top:8px;text-align:center"></p>
    <p class="small mut" style="margin-top:16px">${tx('Les pas reçus remplacent ceux que tu as tapés seulement s’ils sont plus élevés. Tu peux toujours corriger à la main sur l’écran Jour.')}</p>
    <button class="btn link" id="anew" style="background:none;margin-top:8px">${tx('Créer un nouveau lien (l’ancien ne marchera plus)')}</button>`;
  $('#fb').onclick = back;
  $('#acopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast(tx('Lien copié')); } catch { toast(tx('Copie impossible : sélectionne le lien à la main.'), 3500); } };
  $('#acheck').onclick = async () => {
    $('#ares').textContent = tx('Vérification…');
    try { const L = await pullSteps(), last = (L || []).sort((a, b) => a.day < b.day ? 1 : -1)[0];
      $('#ares').textContent = last ? (last.day === today() ? tx('Reçu : {n} pas aujourd’hui. Ça marche !', { n: nf(last.steps) }) : tx('Reçu : {n} pas le {d}. Ça marche !', { n: nf(last.steps), d: dt(last.day) })) : tx('Rien reçu pour l’instant. Lance le Raccourci une fois avec ▶︎.'); }
    catch { $('#ares').textContent = tx('Vérification impossible : regarde ta connexion.'); }
  };
  $('#anew').onclick = () => ask(tx('Créer un nouveau lien ? L’ancien ne marchera plus : il faudra le remplacer dans ton Raccourci.'), tx('Nouveau lien'), async () => { try { await Cloud.stepToken(true); toast(tx('Nouveau lien créé')); } catch { toast(tx('Impossible pour l’instant. Réessaie.')); } render(false); });
}
