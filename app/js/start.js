/* Démarrage : écouteurs globaux, mise à jour de l'app, puis premier affichage. Chargé en dernier. */
document.addEventListener('visibilitychange', () => { // passage à minuit, app restée ouverte
  if (document.hidden || seen === today()) return;
  if (food) return; // ne pas perdre une saisie en cours
  if (day === seen) day = today(); seen = today(); if (state && !draft && !login) render();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && Cloud.session()) queueSync(0); });
addEventListener('online', () => { if (Cloud.session()) queueSync(0); });
let lastW = innerWidth; addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; if (state && !draft && !login && !food && document.activeElement.tagName !== 'INPUT') render(false); } });
if (!NATIF && 'serviceWorker' in navigator) { // l'appli embarque ses fichiers : pas de service worker // nouvelle version : vérifiée à chaque retour dans l'app, appliquée dès qu'on n'est pas en train d'écrire
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); })).catch(() => {});
  let fresh = false;
  const reload = () => { if (!fresh) return; const a = document.activeElement; if (a?.matches('input,textarea') || $('#dlg').open) return setTimeout(reload, 3000); location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { fresh = true; reload(); } });
}
{ // lien d'invitation : …#ami=CODE
  const m = location.hash.match(/^#ami=([A-HJ-NP-Z2-9]{8})$/i);
  if (m) { try { localStorage.setItem(INV, m[1].toUpperCase()); } catch {} history.replaceState(null, '', location.pathname + location.search); }
}
noelApply();
langLoad().then(() => { // la langue d'abord, pour que le premier écran soit dans la bonne langue
  tStatic();
  load(); gymRestore(); let retour = null; try { retour = sessionStorage.getItem('palier.retour'); sessionStorage.removeItem('palier.retour'); } catch { /* navigation privée */ }
  if (state && retour === 'reglages') { tab = 'profil'; pview = 'reglages'; } // on vient de changer de langue : on reste dans Réglages
  else if (state && localStorage.getItem(INV)) { tab = 'profil'; fview = true; }
  render(); if (Cloud.session()) queueSync(0);
  if (state && !retour && localStorage.getItem(TOUR) && !draft && !login) setTimeout(() => { if (!$('#tour') && !document.hidden) dinoReact('wave'); }, 900); // coucou à l'arrivée
  if (NATIF) { santePull().catch(() => {}); rappelPlan().catch(() => {}); aboRefresh().catch(() => {}); }
  setTimeout(() => loadFoods().catch(() => { /* hors ligne sans copie : réessayé à la recherche */ }), 1500);
});
