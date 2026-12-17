/* Déménagement vers dinokal.com. Le navigateur range les données par adresse : celles notées sur l'ancienne
   (tyrexfit.github.io/palier) ne se voient pas depuis dinokal.com. Ce fichier, chargé avant tous les autres :
   - sur l'ancienne adresse, affiche « Dinokal déménage » et emporte toutes les clés palier.* (connexion comprise)
     dans le fragment d'URL (#transfert=…), qui ne part jamais vers un serveur ;
   - sur la nouvelle, les range dans le navigateur, efface le fragment et relance l'app. */
(() => {
  const CFG = Object.assign({ from: ['tyrexfit.github.io'], to: 'https://dinokal.com/' }, window.DEMENAGE || {});
  const TAG = '#transfert=', b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const pipe = async (u8, S) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
  const zip = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
  const fr = (localStorage.getItem('palier.lang') || navigator.language || 'fr').startsWith('fr');

  async function pack() {
    const o = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('palier.')) o[k] = localStorage.getItem(k); }
    const raw = new TextEncoder().encode(JSON.stringify(o));
    try { if (zip) return 'z' + b64(await pipe(raw, CompressionStream)); } catch { /* sans compression */ }
    return 'j' + b64(raw);
  }
  async function unpack(s) {
    const u8 = unb64(s.slice(1));
    return JSON.parse(new TextDecoder().decode(s[0] === 'z' ? await pipe(u8, DecompressionStream) : u8));
  }

  // Ancienne adresse : écran de déménagement par-dessus l'app (l'app reste dessous, intacte, au cas où).
  if (CFG.from.includes(location.host)) {
    const has = !!localStorage.getItem('palier.v1') || !!localStorage.getItem('palier.auth');
    if (!has) { location.replace(CFG.to); return; } // rien à emporter : on y va directement
    const T = fr
      ? ['Dinokal déménage', 'L’app a maintenant sa propre adresse : dinokal.com. Tes données viennent avec toi, en un clic.', 'Continuer sur dinokal.com', 'Ensuite, ajoute Dinokal sur ton écran d’accueil depuis la nouvelle adresse, et supprime l’ancienne icône.', 'Transfert…']
      : ['Dinokal is moving', 'The app now has its own address: dinokal.com. Your data comes with you, in one tap.', 'Continue on dinokal.com', 'Then add Dinokal to your home screen from the new address, and remove the old icon.', 'Moving…'];
    const show = () => {
      const d = document.createElement('div'); d.id = 'demenage';
      d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--bg,#f2f4f3);display:flex;align-items:center;justify-content:center;padding:24px;text-align:center';
      d.innerHTML = `<div style="max-width:360px"><img src="rex.svg" alt="" width="120" height="120" style="margin-bottom:12px"><h1 style="margin:0 0 12px">${T[0]}</h1><p style="margin:0 0 24px">${T[1]}</p><button class="btn" id="demGo" style="width:100%">${T[2]}</button><p class="small mut" style="margin:16px 0 0">${T[3]}</p></div>`;
      document.body.append(d);
      d.querySelector('#demGo').onclick = async e => { e.target.disabled = true; e.target.textContent = T[4]; location.href = CFG.to + TAG + await pack(); };
    };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', show) : show();
    return;
  }

  // Nouvelle adresse : on range ce qui arrive, puis on relance l'app proprement.
  if (location.hash.startsWith(TAG)) {
    const data = location.hash.slice(TAG.length);
    history.replaceState(null, '', location.pathname + location.search); // le fragment ne reste pas dans l'historique
    document.documentElement.style.visibility = 'hidden'; // évite d'afficher l'app vide une fraction de seconde
    unpack(data).then(o => {
      const here = localStorage.getItem('palier.v1');
      if (here && o['palier.v1'] && here !== o['palier.v1'] &&
        !confirm(fr ? 'Dinokal a déjà des données sur cette adresse. Les remplacer par celles de l’ancienne adresse ?' : 'Dinokal already has data at this address. Replace it with the data from the old address?')) return;
      for (const k of Object.keys(localStorage)) if (k.startsWith('palier.')) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(o)) if (k.startsWith('palier.') && typeof v === 'string') localStorage.setItem(k, v);
      localStorage.removeItem('palier.installhint'); // pour reproposer l'ajout à l'écran d'accueil
    }).catch(() => alert(fr ? 'Le transfert n’a pas marché. Rouvre l’ancienne app et réessaie.' : 'The transfer failed. Open the old app and try again.'))
      .finally(() => location.reload());
  }
})();
