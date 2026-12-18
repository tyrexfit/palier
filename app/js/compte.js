/* ---------- Compte et sauvegarde en ligne ---------- */
const sync = { st: 'busy', at: null }; let syncing = null, again = false, syncT;
const SYNC_TXT = {
  ok: () => sync.at ? tx('À jour, à {h}', { h: sync.at.toLocaleTimeString(LOC(), { hour: '2-digit', minute: '2-digit' }) }) : tx('À jour'),
  busy: () => tx('Envoi en cours…'), off: () => tx('Pas de réseau : tes données attendent sur ce téléphone.'),
  out: () => tx('Session expirée : reconnecte-toi.'), err: () => tx('Problème passager, nouvel essai bientôt.')
};
function syncShow(st) { sync.st = st; if (st === 'ok') sync.at = new Date(); const el = $('#syncst'); if (el) el.textContent = SYNC_TXT[st](); return st; }
function queueSync(ms = 1500) { clearTimeout(syncT); syncT = setTimeout(runSync, ms); }
function adopt(s) { // données venues du compte : pas de nouvel envoi
  state = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* plein */ }
  if (!draft && !login && !food && document.activeElement?.tagName !== 'INPUT') render(false);
}
function runSync() {
  if (syncing) { again = true; return syncing; }
  return syncing = doSync().then(() => pullSteps().catch(() => {})).then(() => pushStats().catch(() => {})).finally(() => { syncing = null; if (again) { again = false; queueSync(300); } });
}
async function doSync() {
  const s = Cloud.session(); if (!s) return;
  const done = (rev, mark) => { const cur = Cloud.meta().dirty; Cloud.setMeta({ uid: s.uid, rev, dirty: cur && cur !== mark ? cur : 0 }); return syncShow('ok'); };
  syncShow('busy');
  try {
    for (let i = 0; i < 3; i++) {
      const m = Cloud.meta(), r = await Cloud.pull();
      if (!state) { const rem = r && Calc.sanitize(r.data); if (rem) { adopt(rem); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: 0 }); } return syncShow('ok'); }
      if (!r) { if (await Cloud.insert(state)) return done(1, m.dirty); continue; }
      if (m.uid === s.uid && r.rev === m.rev) {
        if (!m.dirty) return syncShow('ok');
        if (await Cloud.update(state, r.rev)) return done(r.rev + 1, m.dirty); continue;
      }
      const rem = Calc.sanitize(r.data); // la copie en ligne a changé sur un autre appareil
      if (!rem || m.dirty) {
        const next = rem ? Calc.merge(state, rem) : state; if (rem) adopt(next);
        if (await Cloud.update(next, r.rev)) return done(r.rev + 1, m.dirty); continue;
      }
      adopt(rem); Cloud.setMeta({ uid: s.uid, rev: r.rev, dirty: 0 }); return syncShow('ok');
    }
    syncShow('err'); queueSync(30000);
  } catch (e) {
    syncShow(e.kind === 'offline' ? 'off' : e.kind === 'signedout' ? 'out' : 'err');
    if (e.kind === 'signedout' && tab === 'profil' && state && !draft && !login && !food) render(false);
    else if (e.kind !== 'offline' && e.kind !== 'signedout') queueSync(30000);
  }
}
function account() {
  const s = Cloud.session();
  if (s) return `<h2>${tx('Ton compte')}</h2><section class="card"><dl><dt>${tx('E-mail')}</dt><dd class="small mail">${esc(s.email || '')}</dd><dt>${tx('Sauvegarde')}</dt><dd id="syncst" class="small">${SYNC_TXT[sync.st]()}</dd></dl></section>
    <button class="btn ghost" id="lout" style="margin-top:12px">${tx('Me déconnecter')}</button><button class="btn link danger" id="ldel" style="background:none">${tx('Supprimer mon compte')}</button>`;
  const was = Cloud.meta().uid;
  return `<h2>${tx('Sauvegarde automatique')}</h2><section class="card"><p>${was ? tx('Ta session a expiré. Reconnecte-toi pour reprendre la sauvegarde : rien n’est perdu.') : tx('Crée un compte avec ton e-mail : tes données seront copiées en ligne, et tu les retrouveras si tu changes de téléphone.')}</p><button class="btn" id="lin" style="margin-top:12px">${was ? tx('Me reconnecter') : tx('Activer avec mon e-mail')}</button></section>`;
}
function bindAccount() {
  if ($('#lin')) $('#lin').onclick = () => { login = { step: 'email' }; render(); };
  if ($('#lout')) $('#lout').onclick = () => ask(tx('Te déconnecter ? Tes données restent sur ce téléphone, mais elles ne seront plus sauvegardées en ligne.'), tx('Me déconnecter'), async () => { await runSync(); Cloud.signOut(); render(false); toast(tx('Déconnecté')); });
  if ($('#ldel')) $('#ldel').onclick = () => ask(tx('Supprimer ton compte et ta copie en ligne ? Tes données restent sur ce téléphone. C’est définitif.'), tx('Supprimer'), async () => {
    try { await Cloud.deleteAccount(); toast(tx('Compte supprimé. Tes données restent sur ce téléphone.'), 3500); }
    catch (e) { toast(e.kind === 'offline' ? tx('Pas de connexion internet.') : tx('Suppression impossible pour l’instant. Réessaie plus tard.'), 3500); }
    render(false);
  });
  if (Cloud.session() && sync.st !== 'busy') queueSync(0);
}
function loginView() {
  const L = login, code = L.step === 'code';
  const err = m => { $('#lerr').textContent = m; };
  const why = e => e.kind === 'offline' ? tx('Pas de connexion internet. Réessaie quand tu as du réseau.') : e.kind === 'rate' ? tx('Trop de demandes d’affilée. Attends une minute et réessaie.') : null;
  view.innerHTML = `<div class="row day" style="margin-bottom:16px"><button id="lb" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${code ? tx('Entre ton code') : L.first || L.ask ? tx('Sauvegarde tes progrès') : tx('Sauvegarde automatique')}</h1></div>
    ${code ? `<p>${tx('Un code à 6 chiffres a été envoyé à {m}. Il peut mettre une minute à arriver : regarde aussi dans les spams.', { m: `<b>${esc(L.email)}</b>` })}</p>`
      : L.first ? `${rex('hi')}<p><b>${tx('Ton plan est prêt !')}</b> ${tx('Entre ton e-mail pour sauvegarder tes progrès en ligne : tu les retrouveras même si tu changes de téléphone. Pas de mot de passe, juste un code.')}</p>`
      : `<p>${tx('Entre ton e-mail : tu recevras un code pour te connecter, sans mot de passe. Tes données seront copiées en ligne, et tu les retrouveras sur un autre téléphone.')}</p>`}
    <form novalidate class="card" style="margin-top:16px"><label for="li" class="small mut">${code ? tx('Code reçu par e-mail') : tx('Ton e-mail')}</label>
      <div class="field mail${code ? ' code' : ''}">${code ? '<input id="li" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="123456">'
        : `<input id="li" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="${tx('toi@exemple.fr')}" value="${esc(L.email || '')}">`}</div>
      ${code || localStorage.getItem(CONSENT) ? '' : `<label class="check" style="margin-top:12px"><input type="checkbox" id="lok"><span>${tx('J’accepte que mes données, dont mon poids, mes mesures et mes repas, soient gardées en ligne pour ma sauvegarde.')} ${infoLink(tx('En savoir plus'))}</span></label>`}
      <p class="err" id="lerr" role="alert"></p><button class="btn" style="margin-top:12px">${code ? tx('Valider') : tx('Recevoir un code')}</button></form>
    ${!code && (L.first || L.ask) ? `<button class="btn ghost" id="llater" style="margin-top:12px">${tx('Plus tard')}</button>` : ''}
    ${code ? `<button class="btn link" id="lr" style="background:none">${tx('Renvoyer le code')}</button><button class="btn link" id="lm" style="background:none">${tx('Changer d’e-mail')}</button>`
      : `<p class="mut small" style="margin-top:16px">${tx('Tes données sont stockées dans l’Union européenne, chez Supabase. Les autres personnes qui utilisent Dinokal ne peuvent pas les voir, mais l’administrateur de l’app pourrait techniquement y accéder. Tu peux supprimer ton compte à tout moment, dans Profil.')}</p>`}`;
  const inp = $('#li'), btn = view.querySelector('form .btn');
  inp.focus(); inp.oninput = () => err(''); bindInfo(); if ($('#lok')) $('#lok').onchange = () => err('');
  $('#lb').onclick = () => { login = code ? { ...L, step: 'email' } : null; render(); };
  if ($('#llater')) $('#llater').onclick = () => { login = null; render(); toast(tx('Tu pourras le faire dans Profil → Compte et sauvegarde.'), 3500); };
  const send = async email => {
    btn.disabled = true;
    try { await Cloud.sendCode(email, lang); login = { step: 'code', email, sent: Date.now() }; render(); toast(tx('Code envoyé')); }
    catch (e) { btn.disabled = false; err(why(e) || tx('L’envoi a échoué. Vérifie ton adresse et réessaie.')); }
  };
  view.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (!code) {
      const email = inp.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return err(tx('Cette adresse e-mail n’a pas l’air valide.'));
      if ($('#lok') && !$('#lok').checked) return err(tx('Coche la case pour accepter la sauvegarde en ligne.'));
      if ($('#lok')) try { localStorage.setItem(CONSENT, today()); } catch { /* stockage plein */ }
      return send(email);
    }
    const c = inp.value.replace(/\D/g, '');
    if (c.length < 6) return err(tx('Entre les chiffres reçus par e-mail.'));
    btn.disabled = true;
    try { await Cloud.verify(L.email, c); }
    catch (x) { btn.disabled = false; return err(why(x) || tx('Code incorrect ou expiré. Vérifie-le, ou demande un nouveau code.')); }
    login = null;
    Cloud.setMeta({ uid: Cloud.session().uid, dirty: state ? Date.now() : 0 }); // tout est fusionné, rien n'est écrasé
    const had = !!state;
    await runSync();
    if (!had && state) { draft = null; step = 0; tab = 'jour'; day = today(); }
    render(); toast(!had && state ? tx('Données récupérées') : had ? tx('Sauvegarde automatique activée') : tx('Connecté. Remplis ton profil, il sera sauvegardé.'), 3500);
  };
  if (code) {
    $('#lm').onclick = () => { login = { step: 'email', email: L.email }; render(); };
    $('#lr').onclick = () => { const w = Math.ceil((L.sent + 60e3 - Date.now()) / 1000); if (w > 0) return err(tx('Attends encore {w} s avant de redemander un code.', { w })); send(L.email); };
  }
}

/* Partage le fichier sur téléphone, le télécharge sinon. Faux si annulé ou en échec. */
async function giveFile(file) {
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') toast(tx('Le partage a échoué, réessaie.')); return false; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }
  return true;
}
async function backup() {
  const data = { ...state, backupAt: today() }, name = `palier-${today()}.json`;
  if (!await giveFile(new File([JSON.stringify(data, null, 1)], name, { type: 'application/json' }))) return;
  state.backupAt = today(); if (save()) { toast(tx('Sauvegarde créée')); if (tab === 'profil') render(false); }
}
function restore() {
  const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
  i.onchange = async () => {
    let s = null; try { s = Calc.sanitize(JSON.parse(await i.files[0].text())); } catch { /* fichier illisible */ }
    if (!s) return toast(tx('Ce fichier n’est pas une sauvegarde Dinokal.'), 4000);
    const go = () => { const old = state; state = s; if (save()) { draft = null; step = 0; tab = 'jour'; day = today(); render(); toast(tx('Données restaurées')); } else state = old; };
    state ? ask(tx('Remplacer les données de ce téléphone par celles de la sauvegarde ?'), tx('Remplacer'), go) : go();
  };
  i.click();
}

/* ---------- Vie privée et infos ---------- */
const CONTACT = 'contact@dinokal.com', CONSENT = 'palier.consent';
const infoLink = (t = tx('Vie privée et infos')) => `<button type="button" class="link small infol" style="padding:0">${t}</button>`;
const bindInfo = () => view.querySelectorAll('.infol').forEach(b => b.onclick = e => { e.preventDefault(); info = true; render(); });
function infoView() {
  // Chaque paragraphe passe par tx() ; {c} = lien de contact. En anglais, la base citée est USDA FoodData Central.
  const sec = (t, ps) => `<h2>${tx(t)}</h2><section class="card info">${ps.map(x => `<p>${tx(x, { c: `<a href="mailto:${CONTACT}">${CONTACT}</a>` })}</p>`).join('')}</section>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:12px"><button id="ib" aria-label="${tx('Retour')}">‹</button><h1 style="text-align:left">${tx('Vie privée et infos')}</h1></div>
    ${sec('Ce que Dinokal garde', ['<b>Sans compte, tout reste sur ton téléphone</b> : profil, pesées, mesures, repas, séances. Rien n’est envoyé.',
      '<b>Avec un compte</b>, une copie de tes données est gardée en ligne chez Supabase, sur des serveurs en Suède (Union européenne), pour la sauvegarde et pour les retrouver sur un autre téléphone. Ton e-mail sert seulement à t’envoyer le code de connexion.',
      'Ton poids, tes mesures et tes repas sont des <b>données de santé</b> : elles ne partent en ligne qu’avec ton accord, donné en créant ton compte.',
      'Les autres utilisateurs ne voient pas tes données. L’administrateur de l’app pourrait techniquement y accéder, mais ne les consulte pas.',
      ...(NATIF ? [OS === 'ios' ? '<b>Santé</b> : avec ton accord, Dinokal lit seulement tes pas et, si tu l’actives, ton poids et tes séances de cardio dans l’app Santé. Rien n’y est écrit. Ces données sont rangées avec les autres, comme si tu les avais notées.' : '<b>Health Connect</b> : avec ton accord, Dinokal lit seulement tes pas et, si tu l’actives, ton poids et tes séances de cardio dans Health Connect. Rien n’y est écrit. Ces données sont rangées avec les autres, comme si tu les avais notées.'] : [])])}
    ${sec('Ce qui est partagé', ['<b>Défi entre potes</b> : seulement avec les amis que tu as ajoutés, ton prénom, ton dino, tes pas et des totaux de la semaine (séances, pesées, badges, série). Jamais ton poids, tes repas ni tes mesures.',
      '<b>Recherche et scan d’aliments</b> : le mot cherché ou le code-barres est envoyé à Open Food Facts, rien d’autre.',
      '<b>Décrire ou prendre en photo un repas</b> : ton texte ou ta photo passe par le serveur Dinokal jusqu’à l’IA Claude d’Anthropic, qui renvoie la liste des aliments. Dinokal ne garde ni le texte ni la photo, et Anthropic ne s’en sert pas pour entraîner son IA.',
      ...(ABO ? [OS === 'ios' ? '<b>Abonnement Premium</b> : le paiement passe par Apple. RevenueCat, qui gère les abonnements pour Dinokal, reçoit un identifiant de compte et l’état de ton abonnement, jamais ta carte bancaire.' : '<b>Abonnement Premium</b> : le paiement passe par Google Play. RevenueCat, qui gère les abonnements pour Dinokal, reçoit un identifiant de compte et l’état de ton abonnement, jamais ta carte bancaire.'] : []),
      'Pas de publicité, pas de pisteur, rien n’est revendu.'])}
    ${sec('Tes droits', ['<b>Récupérer tes données</b> : Profil, Compte et sauvegarde, « Sauvegarder mes données ».',
      '<b>Tout effacer</b> : au même endroit, « Supprimer mon compte » efface ta copie en ligne, et « Tout effacer » vide ce téléphone. Ta copie en ligne est gardée tant que ton compte existe.',
      'Un compte qui ne sert plus pendant 3 ans est supprimé automatiquement, avec sa copie en ligne. Tes données restent sur ton téléphone.',
      'Une question ou une demande : {c}. Tu peux aussi saisir la CNIL.'])}
    ${sec('Ta santé', ['Dinokal donne des <b>estimations</b>, pas un avis médical. Elle est réservée aux 18 ans et plus.',
      'Enceinte, maladie, traitement ou antécédent de trouble alimentaire : vois d’abord un médecin ou un diététicien.'])}
    ${sec('Sources', [isFr() ? 'Valeurs nutritionnelles : table <b>Ciqual</b> de l’Anses (Licence Ouverte) et <b>Open Food Facts</b> (licence ODbL), la base collaborative des produits alimentaires.'
      : 'Valeurs nutritionnelles : <b>USDA FoodData Central</b> (domaine public) et <b>Open Food Facts</b> (licence ODbL), la base collaborative des produits alimentaires.',
      'Lecture des codes-barres : ZXing (licence Apache 2.0).'])}
    ${sec('Qui publie Dinokal', ['Dinokal est édité par une micro-entreprise française. Contact : {c}.',
      'Hébergement : l’app chez GitHub Pages (GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, États-Unis) ; les comptes et sauvegardes chez Supabase (serveurs dans l’Union européenne).'])}
    ${ABO ? `<section class="card list" style="margin-top:12px">${[['mentions-legales', 'Mentions légales'], ['conditions', 'Conditions générales'], ['confidentialite', 'Politique de confidentialité']].map(([f, l]) => `<a class="frow" href="https://dinokal.com/${f}.html" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><span>${tx(l)}</span><b aria-hidden="true">›</b></a>`).join('')}</section>` : ''}`;
  $('#ib').onclick = () => { info = false; render(); };
}
