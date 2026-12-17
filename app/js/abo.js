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
let abo = false, aboOffre = null, aboPick = 'ANNUAL', aboBusy = false, rcUser;
if (ABO) premium = localStorage.getItem(PREM) === '1'; // dernier état connu, en attendant RevenueCat (marche hors ligne)

function aboSet(info) {
  const on = !!info?.entitlements?.active?.[RC_ENT];
  localStorage.setItem(PREM, on ? '1' : '0');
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

/* ---------- Écran d'abonnement ---------- */
function aboOpen() { if (!ABO) return; abo = true; aboOffre = null; render(); aboLoad(); }
async function aboLoad() {
  try { aboOffre = (await nat('Purchases', 'getOfferings')).current?.availablePackages?.filter(p => ['ANNUAL', 'MONTHLY'].includes(p.packageType)) || []; }
  catch { aboOffre = []; }
  if (abo) render(false);
}
const money = (v, cur) => { try { return v.toLocaleString(LOC(), { style: 'currency', currency: cur }); } catch { return ''; } };
function aboView() {
  const list = aboOffre, store = OS === 'ios' ? 'Apple' : 'Google Play';
  const plan = p => { const y = p.packageType === 'ANNUAL', pr = p.product;
    return `<button type="button" class="card aplan" data-pk="${p.packageType}" aria-pressed="${aboPick === p.packageType}"><span><b>${tx(y ? '{p} par an' : '{p} par mois', { p: pr.priceString })}</b>${y ? `<small>${tx('soit {p} par mois', { p: money(pr.price / 12, pr.currencyCode) })}</small>` : ''}</span>${y ? `<i class="pbadge">${tx('Le meilleur prix')}</i>` : ''}</button>`; };
  view.innerHTML = `<div class="row day" style="margin-bottom:4px"><button id="fb" aria-label="${tx('Retour')}">‹</button></div>
    <div class="aboh">${dinoSvg(dinoOf({ ...state?.dino, h: 'couronne' }, true), { xmas: false, cls: 'mini' })}<h1>Dinokal Premium</h1></div>
    <ul class="alist">${['Tes stats mois par mois et ta dépense réelle', 'Les programmes tout prêts, qui te disent quand monter la charge', 'Toutes les couleurs et accessoires de ton dino'].map(t => `<li>${tx(t)}</li>`).join('')}</ul>
    ${list === null ? `<p class="mut" style="text-align:center;margin:24px 0">${tx('Chargement…')}</p>`
      : !list.length ? `<p class="mut" style="margin:16px 0">${tx('Les offres ne se chargent pas. Vérifie ta connexion et réessaie.')}</p><button class="btn ghost" id="aretry">${tx('Réessayer')}</button>`
      : `${list.sort((a, b) => a.packageType === 'ANNUAL' ? -1 : b.packageType === 'ANNUAL' ? 1 : 0).map(plan).join('')}<button class="btn" id="abuy" style="margin-top:14px" ${aboBusy ? 'disabled' : ''}>${tx('S’abonner')}</button>`}
    <p class="mut small" style="margin-top:14px">${tx('L’abonnement se renouvelle tout seul. Tu peux l’arrêter quand tu veux dans les réglages de ton compte {s}, au plus tard 24 h avant la fin de la période en cours.', { s: store })}</p>
    <div class="row" style="justify-content:center;flex-wrap:wrap;gap:4px 14px;margin-top:8px"><button class="link" id="arest">${tx('Restaurer mes achats')}</button><button class="link" data-url="cgu">${tx('Conditions d’utilisation')}</button><button class="link" data-url="vie">${tx('Confidentialité')}</button></div>`;
  $('#fb').onclick = () => { abo = false; render(); };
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
    if (aboSet(r.customerInfo)) { abo = false; render(); toast(tx('Bienvenue dans Premium ! 👑'), 4000); dinoReact('dance'); }
  } catch (e) {
    if (!(e?.data?.userCancelled || e?.code === '1')) toast(tx('L’achat n’a pas abouti. Réessaie dans un instant.'), 4000); // 1 : annulé par toi, rien à dire
  } finally { aboBusy = false; if (abo) aboView(); }
}
async function aboRestore() {
  try {
    const r = await nat('Purchases', 'restorePurchases');
    if (aboSet(r.customerInfo)) { abo = false; render(); toast(tx('Achats restaurés')); }
    else toast(tx('Aucun abonnement à restaurer avec ce compte {s}.', { s: OS === 'ios' ? 'Apple' : 'Google Play' }), 4000);
  } catch { toast(tx('L’achat n’a pas abouti. Réessaie dans un instant.'), 4000); }
}
/* Ligne du Profil : où en est l'abonnement. */
function aboRow() {
  return ABO ? `<section class="card list" style="margin-top:12px"><button class="frow" id="pabo"><span>Dinokal Premium<small>${premium ? tx('Actif. Gérer mon abonnement') : tx('Stats, programmes et tout le dino')}</small></span><b aria-hidden="true">›</b></button></section>` : '';
}
function aboRowBind() { const b = $('#pabo'); if (b) b.onclick = () => premium ? window.open(LEGAL.gerer, '_blank') : aboOpen(); }

if (ABO) document.addEventListener('visibilitychange', () => { if (!document.hidden) aboRefresh().catch(() => {}); });
