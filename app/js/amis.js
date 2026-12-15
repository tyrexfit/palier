/* ---------- Amis : défi de pas ----------
   Mes amis ne voient que mon prénom et des scores (pas, séances, badges), jamais mon poids ni mes repas. */
const FON = 'palier.amis', FSENT = 'palier.amis.envoi', INV = 'palier.invite';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ALPHA[b % 32]).join('');
const inviteUrl = code => `${location.origin}${location.pathname}#ami=${code}`;
async function pushStats(force) { // envoyé seulement quand ça change
  if (!localStorage.getItem(FON) || !Cloud.session() || !state) return;
  const st = Calc.friendStats(state, today()), j = JSON.stringify(st);
  if (!force && localStorage.getItem(FSENT) === j) return;
  await Cloud.friendStats(st); localStorage.setItem(FSENT, j);
}
async function amis() {
  const head = `<div class="row day" style="margin-bottom:12px"><button id="fb" aria-label="Retour">‹</button><h1 style="text-align:left">${noel ? 'Défi des fêtes' : 'Défi de pas'}</h1></div>`;
  const back = () => { fview = false; render(); };
  const s = Cloud.session();
  if (!s) {
    view.innerHTML = `${head}<div class="empty">${rex('hi')}<p>Pour défier tes amis, il te faut un compte. Il sauvegarde aussi tes données automatiquement.</p><button class="btn" id="lin" style="margin-top:20px">Créer mon compte</button></div>`;
    $('#fb').onclick = back; $('#lin').onclick = () => { login = { step: 'email' }; render(); }; return;
  }
  view.innerHTML = `${head}<p class="mut" role="status" style="text-align:center;padding:40px 0">Chargement…</p>`; $('#fb').onclick = back;
  let all;
  try { await pushStats(); all = await Cloud.friends(); }
  catch (e) {
    if (!fview || tab !== 'profil') return;
    view.innerHTML = `${head}<p style="text-align:center;padding:32px 0 16px">${e.kind === 'offline' ? 'Pas de connexion : le classement a besoin d’internet.' : e.kind === 'signedout' ? 'Ta session a expiré. Reconnecte-toi depuis le Profil.' : 'Le serveur ne répond pas. Réessaie dans un instant.'}</p><button class="btn ghost" id="fr">Réessayer</button>`;
    $('#fb').onclick = back; $('#fr').onclick = () => render(false); return;
  }
  if (!fview || tab !== 'profil') return;
  const me = all.find(r => r.user_id === s.uid);
  if (!me) return amisStart(head, back);
  localStorage.setItem(FON, '1');
  if (localStorage.getItem(FSENT) === null) await pushStats(true).catch(() => {});
  const inv = localStorage.getItem(INV);
  if (inv && inv !== me.code) { localStorage.removeItem(INV); return addCode(inv); }
  localStorage.removeItem(INV);
  const t = today(), wk = Calc.monday(t), mine = Calc.friendStats(state, t);
  const val = r => { const st = r.user_id === s.uid ? mine : r.stats || {}; return fwhen === 'jour' ? (st.day === t ? st.today || 0 : 0) : (st.wk === wk ? st.steps || 0 : 0); };
  const rows = all.map(r => ({ r, v: val(r), you: r.user_id === s.uid })).sort((a, b) => b.v - a.v || a.r.name.localeCompare(b.r.name)), max = Math.max(1, ...rows.map(x => x.v));
  const medal = i => ['🥇', '🥈', '🥉'][i] || `<span class="mut">${i + 1}</span>`;
  const left = 6 - ((new Date().getDay() + 6) % 7);
  view.innerHTML = `${head}<div class="seg" style="margin-top:0" role="group" aria-label="Période">${[['semaine', 'Cette semaine'], ['jour', 'Aujourd’hui']].map(([v, l]) => `<button data-fw="${v}" aria-pressed="${fwhen === v}">${l}</button>`).join('')}</div>
    <p class="mut small" style="margin-bottom:12px">${fwhen === 'jour' ? 'Les pas notés aujourd’hui.' : `Du lundi au dimanche. ${left ? `Fin du défi dans ${left} jour${left > 1 ? 's' : ''}.` : 'Dernier jour du défi !'}`}</p>
    <section class="card list rank">${rows.map((x, i) => `<${x.you ? 'div' : `button data-fr="${x.r.user_id}"`} class="frow${x.you ? ' you' : ''}"><span class="pos" aria-hidden="true">${medal(i)}</span><span class="who">${esc(x.r.name)}${x.you ? ' <small>toi</small>' : ''}<i class="meter"><i style="width:${x.v / max * 100}%"></i></i></span><b>${nf(x.v)}<small> pas</small></b></${x.you ? 'div' : 'button'}>`).join('')}</section>
    ${rows.length < 2 ? '<p class="mut small" style="margin-top:12px">Pour l’instant tu es seul : invite tes potes avec ton lien ci-dessous.</p>' : '<p class="mut small" style="margin-top:8px">Touche un ami pour le retirer. Tes pas se notent sur l’écran Jour.</p>'}
    <h2>Inviter un ami</h2><section class="card"><p class="small mut">Ton code d’ami</p><p class="code">${me.code}</p><button class="btn" id="fshare" style="margin-top:12px">Envoyer mon lien</button></section>
    <form novalidate id="fadd"><div class="q"><label for="fc">Ajouter avec le code d’un ami</label><div class="field"><input id="fc" autocomplete="off" autocapitalize="characters" maxlength="8" placeholder="ABCD2345" spellcheck="false"></div></div><p class="err" id="fe" role="alert"></p><button class="btn ghost">Ajouter</button></form>
    <h2>Ce que voient tes amis</h2><p class="small mut">Ton prénom, tes pas, ton nombre de séances de la semaine et de badges. Jamais ton poids ni tes repas.</p>
    <button class="btn link" id="fname" style="background:none;margin-top:8px">Changer mon prénom (${esc(me.name)})</button><button class="btn link danger" id="fleave" style="background:none">Ne plus partager</button>`;
  $('#fb').onclick = back;
  view.querySelectorAll('[data-fw]').forEach(b => b.onclick = () => { fwhen = b.dataset.fw; render(false); });
  view.querySelectorAll('[data-fr]').forEach(b => b.onclick = () => { const r = all.find(x => x.user_id === b.dataset.fr); ask(`Retirer ${r.name} de tes amis ? Vous ne verrez plus vos pas l’un et l’autre.`, 'Retirer', async () => { try { await Cloud.removeFriend(r.user_id); toast(`${r.name} retiré`); } catch { toast('Impossible pour l’instant. Réessaie.'); } render(false); }); });
  $('#fshare').onclick = async () => {
    const url = inviteUrl(me.code), text = `Défi de pas sur TyFit ! Ouvre ce lien pour qu’on soit amis (code ${me.code}) :`;
    try { if (navigator.share) await navigator.share({ title: 'TyFit', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); toast('Lien copié : colle-le dans un message.'); } }
    catch (e) { if (e?.name !== 'AbortError') toast(`Ton code : ${me.code}`, 4000); }
  };
  $('#fadd').onsubmit = e => { e.preventDefault(); const c = $('#fc').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!/^[A-HJ-NP-Z2-9]{8}$/.test(c)) { $('#fe').textContent = 'Un code d’ami a 8 caractères, par exemple ABCD2345.'; return $('#fc').focus(); } addCode(c); };
  $('#fname').onclick = () => { const n = prompt('Ton prénom pour tes amis', me.name)?.trim(); if (!n || n === me.name) return; if (n.length < 2 || n.length > 24) return toast('Entre de 2 à 24 caractères.'); Cloud.friendName(n).then(() => { toast('Prénom changé'); render(false); }, () => toast('Impossible pour l’instant. Réessaie.')); };
  $('#fleave').onclick = () => ask('Ne plus partager ? Tu quittes le défi : tes amis ne verront plus tes pas, et tu devras les réinviter pour revenir.', 'Ne plus partager', async () => {
    try { await Cloud.leaveFriends(); localStorage.removeItem(FON); localStorage.removeItem(FSENT); toast('Tu ne partages plus rien'); fview = false; } catch { toast('Impossible pour l’instant. Réessaie.'); }
    render(false);
  });
}
async function addCode(c) {
  const WHY = { inconnu: 'Aucun ami avec ce code. Vérifie les 8 caractères.', soi: 'C’est ton propre code.', max: 'Tu as déjà 50 amis, le maximum.', profil: 'Active d’abord les amis.' };
  try { const r = await Cloud.addFriend(c); if (r?.ok) toast('Ami ajouté ! Que le meilleur gagne.', 3000); else toast(WHY[r?.why] || 'Ajout impossible.', 3500); }
  catch (e) { toast(e.kind === 'offline' ? 'Pas de connexion.' : 'Ajout impossible pour l’instant. Réessaie.', 3500); }
  render(false);
}
function amisStart(head, back) {
  view.innerHTML = `${head}${rex('hi')}<p>Lance un défi de pas avec tes potes : un classement de la semaine, du lundi au dimanche, et un du jour.</p>
    <form novalidate><div class="q"><label for="fn">Ton prénom, tel que tes amis le verront</label><div class="field"><input id="fn" autocomplete="given-name" maxlength="24" placeholder="Prénom ou surnom"></div></div><p class="err" id="fe" role="alert"></p>
    <p class="small mut" style="margin-top:12px">Tes amis verront ton prénom, tes pas, ton nombre de séances de la semaine et de badges. Jamais ton poids ni tes repas. Tu peux arrêter quand tu veux.</p>
    <div class="foot"><button class="btn">Activer le défi</button></div></form>`;
  $('#fb').onclick = back;
  view.querySelector('form').onsubmit = async e => {
    e.preventDefault(); const n = $('#fn').value.trim();
    if (n.length < 2) { $('#fe').textContent = 'Entre au moins 2 caractères.'; return $('#fn').focus(); }
    const btn = view.querySelector('form .btn'); btn.disabled = true;
    try {
      for (let i = 0; i < 4; i++) if (await Cloud.friendCreate(n, newCode(), Calc.friendStats(state, today()))) { localStorage.setItem(FON, '1'); localStorage.removeItem(FSENT); toast('Défi activé'); return render(false); }
      throw new Error('code');
    } catch (er) { btn.disabled = false; $('#fe').textContent = er.kind === 'offline' ? 'Pas de connexion internet.' : 'Activation impossible pour l’instant. Réessaie.'; }
  };
}
