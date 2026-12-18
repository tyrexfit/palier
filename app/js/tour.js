/* ---------- Tour guidé : Rex, le petit T-rex, présente l'app ----------
   Un voile sombre avec un trou autour de l'élément montré, et Rex qui parle dans une bulle. */
const TOUR = 'palier.tour', HINT = 'palier.installhint';
// Le tour ne se lance que dans l'app installée ; dans le navigateur, Rex propose de l'installer.
const APP = NATIF || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const HINT_STEPS = [{ tab: 'jour', end: true, btn: 'Compris', say: IOS
  ? 'Installe-moi sur ton écran d’accueil, c’est bien mieux ! Dans Safari, touche Partager ⬆︎ puis « Sur l’écran d’accueil ». Je te ferai visiter là-bas 🦖'
  : 'Installe-moi sur ton écran d’accueil, c’est bien mieux ! Ouvre le menu ⋮ du navigateur puis « Installer l’application » ou « Ajouter à l’écran d’accueil ». Je te ferai visiter là-bas 🦖' }];
const TOUR_STEPS = [
  { tab: 'jour', say: 'Salut, moi c’est Rex ! Je vais te faire visiter Dinokal. Ça prend une minute.' },
  { tab: 'jour', t: '.weigh', say: 'Chaque matin, à jeun, glisse la règle ou tape ton poids. Je fais la moyenne pour lisser les variations d’un jour à l’autre.' },
  { tab: 'jour', t: '.goals', say: 'Tes objectifs du jour : pas, sommeil, calories et protéines. La couleur te dit où tu en es. Touche une ligne pour la remplir.' },
  { tab: 'repas', t: '.sum', say: 'Ici, tu notes ce que tu manges. Je te montre tes calories, glucides, lipides et protéines. Touche ⇄ pour voir ce qu’il te reste.' },
  { tab: 'repas', t: '.slot', say: 'Touche + pour ajouter un aliment : cherche-le ou scanne son code-barres. Un repas que tu manges souvent ? Garde-le en favori.' },
  { tab: 'seances', say: 'Tes séances de sport : exercices, séries et charges. La fois suivante, je te remontre ce que tu as fait pour que tu saches quoi battre.' },
  { tab: 'mesures', t: '.seg', say: 'Ta courbe de poids et tes mensurations, pour voir le chemin parcouru.' },
  { tab: 'profil', t: '#pbil', up: true, say: 'Chaque semaine, je fais ton bilan et j’ajuste tes calories si besoin. Le lundi, il s’affiche aussi sur Jour.' },
  { tab: 'profil', t: '#ptro', up: true, say: 'Tes trophées ! Pèse-toi, note tes repas, marche, et tu les débloques un par un.' },
  { tab: 'profil', t: '#fopen', up: true, say: 'Défie tes potes : qui fait le plus de pas cette semaine ?' },
  { tab: 'profil', t: '#prow', say: 'Dans Réglages, active les pas automatiques sur iPhone : tes pas arrivent tout seuls depuis l’app Santé. Ton compte, ta sauvegarde et mes conseils sont juste en dessous.' },
  { tab: 'jour', say: 'C’est parti ! Tu pourras revoir ce tour dans Profil. On se retrouve demain matin sur la balance 😉', end: true }
];
let touring = false;
function tourStart(STEPS = TOUR_STEPS, FLAG = TOUR) {
  if (touring || !state || draft || login) return;
  touring = true; let i = 0;
  const box = document.createElement('div');
  box.id = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', tx('Visite guidée'));
  box.innerHTML = `<div class="hole"></div><div class="talk"><div class="say">${rex()}<p class="bubble" aria-live="polite"></p></div>
    <div class="row between"><button class="link" id="tskip">${tx('Passer')}</button><span class="dots" aria-hidden="true">${STEPS.length < 2 ? '' : STEPS.map(() => '<i></i>').join('')}</span><button class="btn" id="tnext">${tx('Suivant')}</button></div></div>`;
  document.body.append(box); document.body.classList.add('touring');
  const hole = box.querySelector('.hole'), talk = box.querySelector('.talk'), bubble = box.querySelector('.bubble'), next = box.querySelector('#tnext');
  let el = null;
  const place = () => {
    if (!el) { hole.className = 'hole none'; talk.classList.remove('top'); return; }
    const r = el.getBoundingClientRect(), p = 8, tall = r.height > innerHeight * .45;
    // élément très haut (grille de badges) : on éclaire seulement la partie visible au-dessus de la bulle
    const bottom = tall ? Math.min(r.bottom + p, innerHeight - talk.offsetHeight - 28) : r.bottom + p;
    hole.className = 'hole';
    Object.assign(hole.style, { left: r.left - p + 'px', top: r.top - p + 'px', width: r.width + 2 * p + 'px', height: Math.max(0, bottom - r.top + p) + 'px' });
    talk.classList.toggle('top', !tall && r.top + r.height / 2 > innerHeight * .55);
  };
  const show = () => {
    const s = STEPS[i];
    if (tab !== s.tab || food || gym || fview || aview || pview || cgoal) { tab = s.tab; day = today(); food = gym = xh = gtpl = sview = pick = mk = cgoal = pview = null; fview = aview = false; scanStop?.(); }
    if (s.tab === 'mesures') mview = 'poids';
    render(false);
    el = s.t ? document.querySelector(s.t) : null; if (el && s.up) el = el.closest('section') || el;
    if (el && el.offsetHeight > innerHeight * .45) scrollTo({ top: 0, behavior: 'instant' }); // haut de page : on voit aussi le titre
    else if (el) el.scrollIntoView({ block: 'center', behavior: 'instant' }); else scrollTo(0, 0);
    place();
    bubble.textContent = noel && STEPS === TOUR_STEPS && i === 0 ? `${tx('Ho ho ho !')} ${tx(s.say)}` : tx(s.say); // textes traduits à l'affichage
    box.querySelectorAll('.dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    next.textContent = tx(s.btn || (s.end ? 'C’est parti' : i ? 'Suivant' : 'On y va'));
    box.querySelector('#tskip').hidden = !!s.end;
    talk.classList.remove('pop'); void talk.offsetWidth; talk.classList.add('pop');
    next.focus({ preventScroll: true });
  };
  const done = () => {
    try { localStorage.setItem(FLAG, '1'); } catch { /* stockage plein */ }
    removeEventListener('resize', place); removeEventListener('scroll', place);
    box.remove(); document.body.classList.remove('touring'); touring = false;
    tab = 'jour'; day = today();
    if (!(FLAG === TOUR && aboOffer())) render(); // juste après le tour : Premium présenté une fois
  };
  next.onclick = () => { if (++i >= STEPS.length) done(); else show(); };
  box.querySelector('#tskip').onclick = done;
  box.addEventListener('keydown', e => { if (e.key === 'Escape') done(); else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next ? box.querySelector('#tskip:not([hidden])') || next : next).focus(); } });
  addEventListener('resize', place); addEventListener('scroll', place, { passive: true });
  show();
}
