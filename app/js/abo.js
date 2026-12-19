/* Dinokal Premium dans l'appli iPhone / Android : abonnement Apple / Google Play, géré par RevenueCat.
   - Tant que les clés RevenueCat sont vides (ou sur le web), ABO est faux : rien ne change, Premium reste ouvert à tous (test).
   - Le droit « premium » de RevenueCat décide de Premium. Les offres (mensuel, annuel) et leurs prix viennent du store,
     dans la monnaie du pays : rien n'est écrit en dur ici.
   - Avec un compte Dinokal, l'abonné RevenueCat porte l'identifiant du compte : l'abonnement suit sur un nouveau téléphone. */
const RC_KEYS = { ios: '', android: '' }; // clés publiques « SDK » de RevenueCat (appl_… / goog_…), à coller ici
const RC_ENT = 'premium', PREM = 'palier.premium';
const LEGAL = { // obligatoires sur l'écran d'abonnement (Apple 3.1.2). Pages légales à publier sur dinokal.com avant l'envoi aux stores.
  cgu: OS === 'ios' ? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' : 'https://dinokal.com/conditions.html',
  vie: 'https://dinokal.com/confidentialite.html',
  gerer: OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions',
};
const ABO = NATIF && !!RC_KEYS[OS];
let abo = false, aboOffre = null, aboPick = 'ANNUAL', aboBusy = false, aboFirst = false, rcUser;
const ABO_ASK = 'palier.aboask', ESSAI_ID = 50; // offre montrée une fois après le tour ; id du rappel de fin d'essai
const STORE = () => OS === 'ios' ? 'Apple' : 'Google Play';
if (ABO) premium = localStorage.getItem(PREM) === '1'; // dernier état connu, en attendant RevenueCat (marche hors ligne)

function aboSet(info) {
  const ent = info?.entitlements?.active?.[RC_ENT], on = !!ent;
  localStorage.setItem(PREM, on ? '1' : '0');
  aboEssai(ent).catch(() => {});
  if (on === premium) return on;
  premium = on;
  if (state) { pushStats().catch(() => {}); render(false); } // la couronne et le look suivent chez les amis
  return on;
}
async function aboRefresh() { // au lancement et à chaque retour dans l'appli
  if (!ABO) return;
  const uid = Cloud.session()?.uid || null;
  if (rcUser === undefined) { await nat('Purchases', 'configure', { apiKey: RC_KEYS[OS], ...(uid ? { appUserID: uid } : {}) }); rcUser = uid; }
  else if (uid !== rcUser) { // connexion / déconnexion du compte Dinokal depuis le dernier passage
    const r = uid ? await nat('Purchases', 'logIn', { appUserID: uid }) : await nat('Purchases', 'logOut').catch(() => null);
    rcUser = uid; if (r?.customerInfo) return aboSet(r.customerInfo);
  }
  aboSet((await nat('Purchases', 'getCustomerInfo')).customerInfo);
}

/* Rappel 2 jours avant la fin de l'essai gratuit, pour ne pas être prélevé par surprise. */
async function aboEssai(ent) {
  if (!NATIF) return;
  await nat('LocalNotifications', 'cancel', { notifications: [{ id: ESSAI_ID }] }).catch(() => {});
  if (!ent || ent.periodType !== 'TRIAL' || ent.willRenew === false || !ent.expirationDate) return;
  const at = new Date(new Date(ent.expirationDate).getTime() - 2 * 864e5);
  if (!(at > new Date())) return;
  const p = await nat('LocalNotifications', 'checkPermissions').catch(() => ({}));
  if (p.display !== 'granted') return;
  await nat('LocalNotifications', 'schedule', { notifications: [{ id: ESSAI_ID, title: 'Dinokal Premium', body: tx('Ton essai gratuit se termine dans 2 jours. Pour ne rien payer, arrête-le dans les réglages de ton compte {s}.', { s: STORE() }), schedule: { at, allowWhileIdle: true } }] });
}
/* Jours d'essai gratuit proposés par le store pour ce produit (0 s'il n'y en a pas). */
const DAYS = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
function essai(pr) {
  const ip = pr?.introPrice; // Apple (et Google, que RevenueCat ramène au même format)
  if (ip && ip.price === 0) return (ip.periodNumberOfUnits || 0) * (DAYS[ip.periodUnit] || 0);
  const fp = pr?.defaultOption?.freePhase?.billingPeriod; // Google : phase gratuite de l'offre par défaut
  return fp ? (fp.value || 0) * (DAYS[fp.unit] || 0) : 0;
}

/* ---------- Écran d'abonnement ---------- */
function aboOpen(first) { if (!ABO) return; abo = true; aboFirst = first === true; aboOffre = null; render(); aboLoad(); }
/* Une seule fois, juste après le tour guidé : on présente Premium, avec un « Plus tard » bien visible. */
function aboOffer() {
  if (!ABO || premium || localStorage.getItem(ABO_ASK)) return false;
  localStorage.setItem(ABO_ASK, '1'); aboOpen(true); return true;
}
const CMP = [['Analyse des repas par l’IA', '10 offertes', '30 par jour'], ['Objectif ajusté chaque semaine, sur ta dépense réelle', '–', '✓'], ['Programmes tout prêts', '–', '✓'],
  ['Stats mois par mois et records', '–', '✓'], ['Toutes les couleurs et accessoires du dino', '–', '✓'], ['Export en tableur', '–', '✓'], ['Bilan de la semaine', '✓', '✓'], ['Poids, repas, séances et pas', '✓', '✓']];
async function aboLoad() {
  try { aboOffre = (await nat('Purchases', 'getOfferings')).current?.availablePackages?.filter(p => ['ANNUAL', 'MONTHLY'].includes(p.packageType)) || []; }
  catch { aboOffre = []; }
  if (abo) render(false);
}
/* Le plan de la personne, en tête de l'écran : où elle en sera, et quand, au rythme choisi dans le questionnaire.
   Une estimation, dite comme telle. Rien si l'objectif est déjà atteint, trop loin (plus de 2 ans) ou sans plan. */
function aboPlan() {
  const p = state?.profile, pl = state?.plan, t = today();
  if (!p || !pl) return '';
  if (p.goal === 'recomp' || !pl.weeks) return `<section class="card aproj"><b>${tx('Ton plan : {k} kcal et {p} g de protéines par jour', { k: nf(pl.kcal), p: nf(pl.p) })}</b><p class="small mut">${tx('Premium suit ce que ton corps dépense vraiment et recale ton plan chaque semaine.')}</p></section>`;
  const w0 = Calc.avg7(state.entries, t) ?? Calc.lastWeight(state.entries, t), end = Calc.addDays(state.planDate, pl.weeks * 7), left = Calc.diffDays(t, end);
  if (!w0 || left < 7 || left > 730 || (p.goal === 'perte' ? w0 <= p.target : w0 >= p.target)) return '';
  // Courbe qui ralentit vers la fin (comme le poids réel), de w0 aujourd'hui à la cible à la date prévue
  const W = 300, H = 96, y = v => // plus lourd = plus haut : la courbe descend pour une perte, monte pour une prise
    14 + (v - Math.min(w0, p.target)) / Math.abs(w0 - p.target) * (H - 28);
  const pts = Array.from({ length: 21 }, (_, i) => { const f = i / 20, v = w0 + (p.target - w0) * (1 - (1 - f) ** 1.6); return `${(10 + f * (W - 20)).toFixed(1)},${(H - y(v)).toFixed(1)}`; });
  return `<section class="card aproj"><b>${tx('Ton objectif : {w} vers le {d}', { w: wt(p.target), d: dt(end) })}</b>
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${tx('De {a} aujourd’hui à {b} le {d}', { a: wt(w0), b: wt(p.target), d: dt(end) })}"><polyline points="${pts.join(' ')}" fill="none" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${pts[0].split(',')[0]}" cy="${pts[0].split(',')[1]}" r="5" fill="var(--card)" stroke="var(--acc)" stroke-width="3"/><circle cx="${pts[20].split(',')[0]}" cy="${pts[20].split(',')[1]}" r="6" fill="var(--acc)"/></svg>
    <div class="row aprojl"><span>${wt(w0)}<small>${tx('Aujourd’hui')}</small></span><span>${wt(p.target)}<small>${dt(end)}</small></span></div>
    <p class="small mut">${tx('Estimation au rythme que tu as choisi.')}</p></section>`;
}
const money = (v, cur) => { try { return v.toLocaleString(LOC(), { style: 'currency', currency: cur }); } catch { return ''; } };
function aboView() {
  const list = aboOffre, store = STORE();
  const plan = p => { const y = p.packageType === 'ANNUAL', pr = p.product, e = essai(pr);
    return `<button type="button" class="card aplan" data-pk="${p.packageType}" aria-pressed="${aboPick === p.packageType}"><span><b>${tx(y ? '{p} par an' : '{p} par mois', { p: pr.priceString })}</b>${e ? `<small class="aess">${tx('{n} jours gratuits pour essayer', { n: e })}</small>` : ''}${y ? `<small>${tx('soit {p} par mois', { p: money(pr.price / 12, pr.currencyCode) })}</small>` : ''}</span>${y ? `<i class="pbadge">${tx('Le meilleur prix')}</i>` : ''}</button>`; };
  const pick = list?.find(p => p.packageType === aboPick) || list?.[0], e = essai(pick?.product);
  const cmp = `<table class="acmp"><thead><tr><th></th><th>${tx('Gratuit')}</th><th>Premium</th></tr></thead><tbody>${CMP.map(([t, a, b]) => `<tr><td>${tx(t)}</td><td>${a.length > 1 ? tx(a) : a}</td><td>${b.length > 1 ? tx(b) : b}</td></tr>`).join('')}</tbody></table>`;
  view.innerHTML = `<div class="row day" style="margin-bottom:4px"><button id="fb" aria-label="${tx('Retour')}">‹</button></div>
    <div class="aboh">${dinoSvg(dinoOf({ ...state?.dino, h: 'couronne' }, true), { xmas: false, cls: 'mini' })}<h1>Dinokal Premium</h1></div>
    ${aboFirst ? `<p class="mut" style="text-align:center;margin:0 0 4px">${tx('Ton plan est prêt ! Pour aller plus loin, il y a Premium.')}</p>` : ''}
    ${aboPlan()}
    <p style="text-align:center;margin:4px 0 10px"><b>${tx('Dinokal calcule ce que ton corps dépense vraiment, à partir de ton poids et de tes repas, et recale ton plan dessus.')}</b></p>
    ${cmp}
    ${list === null ? `<p class="mut" style="text-align:center;margin:24px 0">${tx('Chargement…')}</p>`
      : !list.length ? `<p class="mut" style="margin:16px 0">${tx('Les offres ne se chargent pas. Vérifie ta connexion et réessaie.')}</p><button class="btn ghost" id="aretry">${tx('Réessayer')}</button>`
      : `${list.sort((a, b) => a.packageType === 'ANNUAL' ? -1 : b.packageType === 'ANNUAL' ? 1 : 0).map(plan).join('')}<button class="btn" id="abuy" style="margin-top:14px" ${aboBusy ? 'disabled' : ''}>${e ? tx('Essayer {n} jours gratuits', { n: e }) : tx('S’abonner')}</button>
        ${e ? `<p class="small" style="margin-top:10px;text-align:center">${tx('Gratuit pendant {n} jours, puis {p}. Arrête avant la fin de l’essai et tu ne paies rien. Rex te prévient 2 jours avant, si tu autorises les notifications.', { n: e, p: tx(pick.packageType === 'ANNUAL' ? '{p} par an' : '{p} par mois', { p: pick.product.priceString }) })}</p>` : ''}`}
    ${aboFirst ? `<button class="btn ghost" id="alater" style="margin-top:10px">${tx('Plus tard')}</button>` : ''}
    <p class="mut small" style="margin-top:14px">${tx('L’abonnement se renouvelle tout seul. Tu peux l’arrêter quand tu veux dans les réglages de ton compte {s}, au plus tard 24 h avant la fin de la période en cours.', { s: store })}</p>
    <div class="row" style="justify-content:center;flex-wrap:wrap;gap:4px 14px;margin-top:8px"><button class="link" id="arest">${tx('Restaurer mes achats')}</button><button class="link" data-url="cgu">${tx('Conditions d’utilisation')}</button><button class="link" data-url="vie">${tx('Confidentialité')}</button></div>`;
  $('#fb').onclick = () => { abo = false; render(); };
  if ($('#alater')) $('#alater').onclick = $('#fb').onclick;
  view.querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { aboPick = b.dataset.pk; aboView(); });
  view.querySelectorAll('[data-url]').forEach(b => b.onclick = () => window.open(LEGAL[b.dataset.url], '_blank'));
  if ($('#aretry')) $('#aretry').onclick = () => { aboOffre = null; aboView(); aboLoad(); };
  if ($('#abuy')) $('#abuy').onclick = () => aboBuy(list.find(p => p.packageType === aboPick) || list[0]);
  $('#arest').onclick = aboRestore;
}
async function aboBuy(pk) {
  if (aboBusy) return; aboBusy = true; aboView();
  try {
    const r = await nat('Purchases', 'purchasePackage', { aPackage: pk });
    if (essai(pk.product)) await nat('LocalNotifications', 'requestPermissions').catch(() => {}); // pour le rappel de fin d'essai, programmé par aboSet
    if (aboSet(r.customerInfo)) { abo = false; render(); toast(tx('Bienvenue dans Premium ! 👑'), 4000); dinoReact('dance'); }
  } catch (e) {
    if (!(e?.data?.userCancelled || e?.code === '1')) toast(tx('L’achat n’a pas abouti. Réessaie dans un instant.'), 4000); // 1 : annulé par toi, rien à dire
  } finally { aboBusy = false; if (abo) aboView(); }
}
async function aboRestore() {
  try {
    const r = await nat('Purchases', 'restorePurchases');
    if (aboSet(r.customerInfo)) { abo = false; render(); toast(tx('Achats restaurés')); }
    else toast(tx('Aucun abonnement à restaurer avec ce compte {s}.', { s: STORE() }), 4000);
  } catch { toast(tx('L’achat n’a pas abouti. Réessaie dans un instant.'), 4000); }
}
/* Ligne du Profil : où en est l'abonnement. */
function aboRow() {
  return ABO ? `<section class="card list" style="margin-top:12px"><button class="frow" id="pabo"><span>Dinokal Premium<small>${premium ? tx('Actif. Gérer mon abonnement') : tx('Stats, programmes et tout le dino')}</small></span><b aria-hidden="true">›</b></button></section>` : '';
}
function aboRowBind() { const b = $('#pabo'); if (b) b.onclick = () => premium ? window.open(LEGAL.gerer, '_blank') : aboOpen(); }

if (ABO) document.addEventListener('visibilitychange', () => { if (!document.hidden) aboRefresh().catch(() => {}); });
