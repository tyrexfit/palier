/* Compte et sauvegarde en ligne (Supabase), sans bibliothèque.
   La clé ci-dessous est la clé publique du projet : elle est faite pour être dans une app.
   Chaque compte ne peut lire et modifier que sa propre ligne (règle RLS côté serveur). */
const Cloud = (() => {
  const BASE = 'https://cgvmlcwdcbvrrddnomoz.supabase.co', KEY = 'sb_publishable_tle-5zWO7dmFc348XVK5Eg_rSVdJaLs';
  const AUTH = 'palier.auth', META = 'palier.sync';
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage plein */ } };

  class CloudError extends Error { constructor(kind, status) { super(kind); this.kind = kind; this.status = status; } }

  async function call(path, { method = 'GET', body, token, prefer } = {}) {
    let r;
    try {
      r = await fetch(BASE + path, {
        method, body: body === undefined ? undefined : JSON.stringify(body),
        headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(prefer ? { Prefer: prefer } : {}) }
      });
    } catch { throw new CloudError('offline'); }
    const text = await r.text(); let data = null; try { data = text ? JSON.parse(text) : null; } catch { /* réponse vide */ }
    if (!r.ok) throw new CloudError(r.status === 429 ? 'rate' : r.status === 401 || r.status === 403 ? 'auth' : 'http', r.status);
    return data;
  }

  const session = () => { const s = read(AUTH); return s?.rt && s.uid ? s : null; };
  function keep(d) {
    const s = { at: d.access_token, rt: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, uid: d.user?.id, email: d.user?.email };
    write(AUTH, s); return s;
  }
  async function token() {
    const s = session(); if (!s) throw new CloudError('signedout');
    if (s.exp - Date.now() > 60e3) return s.at;
    try { return keep(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.rt } })).at; }
    catch (e) { if (e.kind !== 'offline') { write(AUTH, null); throw new CloudError('signedout'); } throw e; }
  }

  return {
    CloudError, session,
    meta: () => read(META) || {},
    setMeta: m => write(META, m),
    sendCode: (email, lang = 'fr') => call('/auth/v1/otp', { method: 'POST', body: { email, create_user: true, data: { lang } } }), // lang : langue de l'e-mail (gardée à la création du compte)
    async verify(email, code) {
      let d;
      try { d = await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: code } }); }
      catch (e) { if (e.kind === 'offline' || e.kind === 'rate') throw e; d = await call('/auth/v1/verify', { method: 'POST', body: { type: 'signup', email, token: code } }); }
      if (!d?.refresh_token) throw new CloudError('http');
      return keep(d);
    },
    async signOut() { const s = session(); write(AUTH, null); write(META, null); if (s) call('/auth/v1/logout', { method: 'POST', token: s.at }).catch(() => {}); },
    /* Données du compte : { data, rev } ou null s'il n'y a encore rien. */
    async pull() { const rows = await call('/rest/v1/palier_data?select=data,rev', { token: await token() }); return rows?.[0] || null; },
    /* Première copie. Faux si une copie existe déjà (créée ailleurs entre-temps). */
    async insert(data) {
      try { await call('/rest/v1/palier_data', { method: 'POST', token: await token(), body: { data, rev: 1 }, prefer: 'return=minimal' }); return true; }
      catch (e) { if (e.status === 409) return false; throw e; }
    },
    /* Remplace la copie seulement si personne ne l'a changée depuis la version rev. */
    async update(data, rev) {
      const rows = await call(`/rest/v1/palier_data?rev=eq.${rev}`, { method: 'PATCH', token: await token(), body: { data, rev: rev + 1, updated_at: new Date().toISOString() }, prefer: 'return=representation' });
      return Array.isArray(rows) && rows.length > 0;
    },
    /* Amis : mon profil et ceux de mes amis (la règle du serveur ne renvoie rien d'autre). */
    async friends() { return await call('/rest/v1/palier_friend_profile?select=user_id,name,code,stats', { token: await token() }) || []; },
    async friendCreate(name, code, stats) {
      try { await call('/rest/v1/palier_friend_profile', { method: 'POST', token: await token(), body: { name, code, stats }, prefer: 'return=minimal' }); return true; }
      catch (e) { if (e.status === 409) return false; throw e; }
    },
    async friendStats(stats) { const s = session(); await call(`/rest/v1/palier_friend_profile?user_id=eq.${s.uid}`, { method: 'PATCH', token: await token(), body: { stats, updated_at: new Date().toISOString() }, prefer: 'return=minimal' }); },
    async friendName(name) { const s = session(); await call(`/rest/v1/palier_friend_profile?user_id=eq.${s.uid}`, { method: 'PATCH', token: await token(), body: { name }, prefer: 'return=minimal' }); },
    addFriend: async code => call('/rest/v1/rpc/add_friend', { method: 'POST', token: await token(), body: { friend_code: code } }),
    removeFriend: async uid => call('/rest/v1/rpc/remove_friend', { method: 'POST', token: await token(), body: { friend: uid } }),
    leaveFriends: async () => call('/rest/v1/rpc/leave_friends', { method: 'POST', token: await token(), body: {} }),
    /* Pas automatiques (Raccourci iPhone) : mon jeton, l'arrêt, et les pas reçus depuis une date. */
    stepToken: async (fresh = false) => call('/rest/v1/rpc/step_token', { method: 'POST', token: await token(), body: { fresh } }),
    stepStop: async () => call('/rest/v1/rpc/step_stop', { method: 'POST', token: await token(), body: {} }),
    stepsSince: async day => await call(`/rest/v1/palier_steps?select=day,steps&day=gte.${day}`, { token: await token() }) || [],
    /* Saisie rapide : la fonction « repas » découpe le texte en aliments + grammes (voir supabase/functions/repas). */
    mealText: async (text, lang, image) => (await call('/functions/v1/repas', { method: 'POST', token: await token(), body: { text, lang, ...(image ? { image } : {}) } }))?.items || [],
    stepUrl: tok => `${BASE}/functions/v1/pas?t=${tok}&n=`,
    async deleteAccount() { await call('/rest/v1/rpc/delete_me', { method: 'POST', token: await token(), body: {} }); write(AUTH, null); write(META, null); }
  };
})();
