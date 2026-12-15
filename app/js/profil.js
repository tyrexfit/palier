/* ---------- Profil ---------- */
/* Modifier l'objectif : le questionnaire, prérempli. at = 2 ouvre directement « Ton activité ». */
function startEdit(at = 0) {
  const p = state.profile;
  draft = { ...p, sports: p.sports?.map(x => ({ ...x })), mlevel: p.level, weight: Calc.r1(Calc.avg7(state.entries, today()) ?? Calc.lastWeight(state.entries, today()) ?? 75) };
  draft.sig = p.goal === 'recomp' ? '' : sig(draft); step = at; render();
}
/* Profil : objectif, plan et défi ; Réglages et Compte et sauvegarde sont des pages à part (pview). */
const subHead = (t, id = 'pb') => `<div class="row day" style="margin-bottom:12px"><button id="${id}" aria-label="Retour">‹</button><h1 style="text-align:left">${t}</h1></div>`;
const asSub = t => { view.insertAdjacentHTML('afterbegin', subHead(t)); $('#pb').onclick = () => { pview = null; cgoal = null; render(); }; };
function profil() {
  if (fview) return amis();
  if (aview) return autoPas();
  if (pview === 'reglages') return reglages();
  if (pview === 'compte') return compte();
  if (pview === 'trophees') return trophees();
  if (pview === 'bilan') { bilan(); return asSub('Bilan de la semaine'); }
  if (pview === 'conseils') { conseils(); return asSub('Conseils'); }
  const p = state.profile, pl = state.plan, s = Cloud.session();
  const B = Calc.badges(state, today()), won = B.filter(b => b.ok), wk = Calc.weekly(state, today());
  const saveTxt = s ? 'Sauvegarde en ligne activée' : `Pas de sauvegarde en ligne${state.backupAt ? `, dernière copie le ${dt(state.backupAt)}` : ''}`;
  view.innerHTML = `<h1>${GOALS[p.goal][0]}</h1><p class="mut">${p.goal === 'recomp' ? 'Poids stable' : `${kg(p.target)} kg, à ${nf(p.pace, 2)} kg par semaine`}</p>
    <h2>Ton plan par jour</h2><section class="card"><dl><dt>Calories</dt><dd>${nf(pl.kcal)} kcal</dd><dt>Protéines</dt><dd>${pl.p} g</dd><dt>Glucides</dt><dd>${pl.c} g</dd><dt>Lipides</dt><dd>${pl.f} g</dd><dt>Pas</dt><dd>${nf(pl.steps)}</dd></dl></section>
    <section class="card list" style="margin-top:12px"><button class="frow" id="pbil"><span>Bilan de la semaine<small>${verdictOf(wk)[0]}</small></span><b aria-hidden="true">›</b></button></section>
    <button class="btn ghost" id="edit" style="margin-top:12px">Modifier mon objectif</button>
    <h2>${noel ? 'Défi des fêtes' : 'Défi de pas entre potes'}</h2><section class="card"><p>${localStorage.getItem(FON) ? 'Ton classement de la semaine contre tes amis.' : 'Invite tes amis et comparez vos pas de la semaine et du jour.'}</p><button class="btn" id="fopen" style="margin-top:12px">${localStorage.getItem(FON) ? 'Voir le classement' : 'Mes amis'}</button></section>
    <h2>Trophées</h2><section class="card list"><button class="frow" id="ptro"><span>${won.length} sur ${B.length} débloqués<small class="medals">${won.length ? won.slice(-8).map(b => b.icon).join(' ') : 'Pèse-toi, note tes repas, marche : ils arrivent vite.'}</small></span><b aria-hidden="true">›</b></button></section>
    <section class="card list" id="prow" style="margin-top:24px">
      <button class="frow" id="preg"><span>Réglages<small>Pas automatiques${localStorage.getItem(APAS) ? ' activés' : ''}, thème de Noël${APP ? ', tour guidé' : ''}</small></span><b aria-hidden="true">›</b></button>
      <button class="frow" id="pacc"><span>Compte et sauvegarde<small>${saveTxt}</small></span><b aria-hidden="true">›</b></button>
      <button class="frow" id="pinf"><span>Vie privée et infos<small>Tes données, tes droits, les sources</small></span><b aria-hidden="true">›</b></button>
      <button class="frow" id="pcon"><span>Conseils<small>Calories, protéines, rythme : avec les sources</small></span><b aria-hidden="true">›</b></button>
    </section>`;
  $('#edit').onclick = () => startEdit();
  $('#fopen').onclick = () => { fview = true; render(); };
  $('#preg').onclick = () => { pview = 'reglages'; render(); };
  $('#pacc').onclick = () => { pview = 'compte'; render(); };
  $('#ptro').onclick = () => { pview = 'trophees'; render(); };
  $('#pbil').onclick = () => { pview = 'bilan'; render(); };
  $('#pcon').onclick = () => { pview = 'conseils'; render(); };
  $('#pinf').onclick = () => { info = true; render(); };
}
function reglages() {
  view.innerHTML = `${subHead('Réglages')}<section class="card"><label class="switch"><span><b>Pas automatiques</b><small>Sur iPhone : un Raccourci envoie tes pas de l’app Santé.</small></span><input type="checkbox" role="switch" id="apas" ${localStorage.getItem(APAS) ? 'checked' : ''}></label>${localStorage.getItem(APAS) ? '<button class="link small" id="aset" style="padding:0">Revoir le mode d’emploi</button>' : ''}<div class="noelset"><b>Thème de Noël</b><div class="seg" style="margin:8px 0 0" role="group" aria-label="Thème de Noël">${[['auto', 'Auto'], ['oui', 'Toujours'], ['non', 'Jamais']].map(([v, l]) => `<button data-noel="${v}" aria-pressed="${(localStorage.getItem(NOEL) || 'auto') === v}">${l}</button>`).join('')}</div></div><p class="small mut" style="margin-top:6px">Auto : du 1er décembre au 6 janvier.</p></section>${APP ? '<button class="btn ghost" id="tourb" style="margin-top:12px">Revoir le tour guidé</button>' : ''}`;
  $('#pb').onclick = () => { pview = null; render(); };
  view.querySelectorAll('[data-noel]').forEach(b => b.onclick = () => { try { b.dataset.noel === 'auto' ? localStorage.removeItem(NOEL) : localStorage.setItem(NOEL, b.dataset.noel); } catch { /* stockage plein */ } noelApply(); render(false); });
  if ($('#tourb')) $('#tourb').onclick = () => { localStorage.removeItem(TOUR); pview = null; tourStart(); };
  $('#apas').onchange = e => {
    if (e.target.checked) { aview = true; return render(); }
    e.target.checked = true;
    ask('Arrêter les pas automatiques ? Ton lien ne marchera plus. Les pas déjà notés restent.', 'Arrêter', async () => {
      try { if (Cloud.session()) await Cloud.stepStop(); } catch { /* hors ligne : le lien restera actif côté serveur */ }
      localStorage.removeItem(APAS); toast('Pas automatiques arrêtés'); render(false);
    });
  };
  if ($('#aset')) $('#aset').onclick = () => { aview = true; render(); };
}
function compte() {
  view.innerHTML = `${subHead('Compte et sauvegarde')}${account().replace(/^<h2>/, '<h2 style="margin-top:8px">')}
    <h2>Copie de secours</h2><p class="mut small" style="margin-bottom:12px">Un fichier à garder où tu veux, par exemple dans iCloud ou Google Drive.<br>Dernière copie : ${state.backupAt ? dLong(state.backupAt) : 'aucune'}.</p>
    <button class="btn" id="exp">Sauvegarder mes données</button><button class="btn ghost" id="imp">Restaurer une sauvegarde</button><button class="btn link danger" id="del" style="background:none">Tout effacer</button>`;
  $('#pb').onclick = () => { pview = null; render(); };
  $('#imp').onclick = restore;
  $('#exp').onclick = backup;
  bindAccount();
  const on = !!Cloud.session();
  $('#del').onclick = () => ask(on ? 'Effacer ton profil et toutes tes données de ce téléphone ? Ta copie en ligne reste sur ton compte, et tu seras déconnecté.' : 'Effacer ton profil et toutes tes pesées ? C’est définitif.', 'Tout effacer', () => { try { localStorage.removeItem(KEY); } catch { return toast('Effacement impossible'); } if (on) Cloud.signOut(); state = null; draft = null; step = 0; pview = null; render(); });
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
  const head = `<div class="row day" style="margin-bottom:12px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">Pas automatiques</h1></div>`;
  const back = () => { aview = false; render(); };
  if (!Cloud.session()) {
    view.innerHTML = `${head}<div class="empty">${rex('hi')}<p>Il te faut un compte : c’est lui qui reçoit tes pas envoyés par l’iPhone.</p><button class="btn" id="lin" style="margin-top:20px">Créer mon compte</button></div>`;
    $('#fb').onclick = back; $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return;
  }
  view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:40px 0">Préparation de ton lien…</p>`; $('#fb').onclick = back;
  let tok;
  try { tok = await Cloud.stepToken(); } catch (e) {
    if (!aview || tab !== 'profil') return;
    view.innerHTML = `${head}<p style="text-align:center;padding:32px 0 16px">${e.kind === 'offline' ? 'Pas de connexion internet.' : 'Le serveur ne répond pas. Réessaie dans un instant.'}</p><button class="btn ghost" id="fr">Réessayer</button>`;
    $('#fb').onclick = back; $('#fr').onclick = () => render(false); return;
  }
  if (!aview || tab !== 'profil') return;
  localStorage.setItem(APAS, '1');
  const url = Cloud.stepUrl(tok);
  view.innerHTML = `${head}<p>Un Raccourci iPhone lit tes pas dans l’app Santé et les envoie à TyFit, plusieurs fois par jour, sans rien toucher. À faire une seule fois, environ 3 minutes.</p>
    <h2>1. Copie ton lien</h2><section class="card"><p class="small mut">Ton lien personnel. Ne le partage pas : il permet d’envoyer des pas sur ton compte.</p><p class="link-box">${esc(url)}</p><button class="btn" id="acopy" style="margin-top:12px">Copier le lien</button></section>
    <h2>2. Crée le Raccourci</h2><ol class="how">
      <li>Ouvre l’app <b>Raccourcis</b>, onglet <b>Raccourcis</b>, puis touche <b>+</b>. Renomme-le « Pas TyFit ».</li>
      <li>Ajoute l’action <b>Rechercher des échantillons de santé</b>. Choisis le type <b>Pas</b>, ajoute le filtre <b>Date de début</b> <b>est aujourd’hui</b>.</li>
      <li>Ajoute l’action <b>Calculer des statistiques</b> et choisis <b>Somme</b>.</li>
      <li>Ajoute l’action <b>Obtenir le contenu de l’URL</b>. Dans l’URL, colle ton lien, puis juste à la fin, sans espace, insère la variable <b>Statistiques</b> (la somme).</li>
      <li>Touche ▶︎ pour l’essayer. La première fois, autorise l’accès à Santé. Tu dois voir « ✓ … pas envoyés à TyFit ».</li></ol>
    <h2>3. Rends-le automatique</h2><ol class="how">
      <li>Dans Raccourcis, onglet <b>Automatisation</b>, touche <b>+</b>, puis <b>Heure de la journée</b>.</li>
      <li>Choisis par exemple <b>22:00</b>, <b>Quotidiennement</b>, et coche <b>Exécuter immédiatement</b>.</li>
      <li>Choisis le raccourci <b>Pas TyFit</b>. Refais-le pour 13:00 et 18:00 si tu veux un classement à jour dans la journée.</li></ol>
    <button class="btn ghost" id="acheck" style="margin-top:20px">Vérifier les pas reçus</button><p class="small" id="ares" role="status" style="margin-top:8px;text-align:center"></p>
    <p class="small mut" style="margin-top:16px">Les pas reçus remplacent ceux que tu as tapés seulement s’ils sont plus élevés. Tu peux toujours corriger à la main sur l’écran Jour.</p>
    <button class="btn link" id="anew" style="background:none;margin-top:8px">Créer un nouveau lien (l’ancien ne marchera plus)</button>`;
  $('#fb').onclick = back;
  $('#acopy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('Lien copié'); } catch { toast('Copie impossible : sélectionne le lien à la main.', 3500); } };
  $('#acheck').onclick = async () => {
    $('#ares').textContent = 'Vérification…';
    try { const L = await pullSteps(), last = (L || []).sort((a, b) => a.day < b.day ? 1 : -1)[0];
      $('#ares').textContent = last ? `Reçu : ${nf(last.steps)} pas ${last.day === today() ? 'aujourd’hui' : `le ${dt(last.day)}`}. Ça marche !` : 'Rien reçu pour l’instant. Lance le Raccourci une fois avec ▶︎.'; }
    catch { $('#ares').textContent = 'Vérification impossible : regarde ta connexion.'; }
  };
  $('#anew').onclick = () => ask('Créer un nouveau lien ? L’ancien ne marchera plus : il faudra le remplacer dans ton Raccourci.', 'Nouveau lien', async () => { try { await Cloud.stepToken(true); toast('Nouveau lien créé'); } catch { toast('Impossible pour l’instant. Réessaie.'); } render(false); });
}
