// Dinokal : reçoit les pas envoyés par le Raccourci iPhone.
// GET /functions/v1/pas?t=JETON&n=PAS   (« Vérifier le JWT » désactivé : le jeton secret sert de clé)
const env = Deno.env.toObject();
let KEY = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
try { const m = JSON.parse(env.SUPABASE_SECRET_KEYS ?? "{}"); KEY = m.default ?? Object.values(m)[0] ?? KEY; } catch { /* anciennes clés */ }

const reply = (s: string, status = 200) =>
  new Response(s, { status, headers: { "content-type": "text/plain; charset=utf-8", "access-control-allow-origin": "*" } });

Deno.serve(async (req) => {
  const u = new URL(req.url);
  const t = u.searchParams.get("t") ?? "";
  const raw = (u.searchParams.get("n") ?? "").replace(/[\s  ]/g, "").replace(",", ".");
  const n = Math.round(Number(raw));
  if (!/^[A-Za-z0-9]{32}$/.test(t)) return reply("Lien Dinokal invalide : recopie-le depuis l'app.", 400);
  if (!raw || !Number.isFinite(n) || n < 0 || n > 150000) return reply("Nombre de pas invalide.", 400);
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/record_steps`, {
    method: "POST",
    headers: { apikey: KEY, "content-type": "application/json", ...(KEY.startsWith("eyJ") ? { authorization: `Bearer ${KEY}` } : {}) },
    body: JSON.stringify({ tok: t, n }),
  });
  if (!r.ok) return reply("Serveur Dinokal indisponible, réessaie plus tard.", 502);
  return (await r.json()) === true ? reply(`✓ ${n} pas envoyés à Dinokal`) : reply("Lien Dinokal expiré : recopie-le depuis l'app.", 404);
});
