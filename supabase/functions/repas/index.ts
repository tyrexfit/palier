// TyFit : saisie rapide d'un repas. « 3 œufs, un muffin anglais, 200 g de skyr » → [{ q, g, t }].
// L'IA découpe seulement le texte (nom générique + quantité) ; les calories viennent
// ensuite de la base d'aliments de l'app, pas de l'IA.
// POST /functions/v1/repas  { text, lang }   (« Vérifier le JWT » activé : comptes connectés seulement)
// Secrets : ANTHROPIC_API_KEY (obligatoire), MODEL et LIMIT (facultatifs).
import Anthropic from "npm:@anthropic-ai/sdk@1.21.0";

const env = Deno.env.toObject();
const MODEL = env.MODEL || "claude-haiku-5-5"; // ≈ 0,03 centime par analyse ; "claude-opus-5-5" pour plus de précision
const LIMIT = Number(env.LIMIT) || 30; // analyses par compte et par jour
const client = new Anthropic(); // lit ANTHROPIC_API_KEY

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

const SCHEMA = {
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties: {
          q: { type: "string", description: "Nom court et générique de l'aliment, à chercher dans la table nutritionnelle" },
          g: { type: "number", description: "Quantité totale mangée, en grammes (en millilitres pour une boisson)" },
          t: { type: "string", description: "Le morceau du texte de l'utilisateur qui correspond" },
        },
        required: ["q", "g", "t"],
        additionalProperties: false,
      },
    },
  },
  required: ["items"],
  additionalProperties: false,
};

const SYSTEM = {
  fr: `Tu découpes la description d'un repas en aliments, pour une app de suivi nutritionnel française dont la base d'aliments est la table Ciqual.
Pour chaque aliment mangé, donne :
- q : un nom court et générique, comme dans une table nutritionnelle (« oeuf dur », « muffin anglais », « skyr nature », « riz blanc cuit », « blanc de poulet grillé », « huile d'olive »). Pas de marque. Précise cuit ou cru quand ça change les valeurs : cuit par défaut pour les féculents, viandes et poissons, sauf si le texte dit cru.
- g : la quantité totale mangée en grammes (millilitres pour une boisson). Si elle n'est pas donnée, estime une portion standard : 1 oeuf ≈ 50 g, 1 tranche de pain ≈ 35 g, 1 c. à soupe d'huile ≈ 14 g, 1 c. à café ≈ 5 g, 1 pot de yaourt ≈ 125 g, 1 verre ≈ 200 ml, 1 canette ≈ 330 ml. Multiplie par le nombre (3 oeufs = 150 g).
- t : le morceau du texte qui correspond.
Un plat composé connu (lasagnes, pizza, tacos, burger) reste un seul aliment. N'ajoute rien que le texte ne dit pas. Si le texte ne décrit pas de nourriture, renvoie une liste vide.`,
  en: `You split a meal description into foods, for a nutrition tracking app whose food database is USDA FoodData Central.
For each food eaten, give:
- q: a short, generic name as it would appear in a nutrition table ("egg, hard-boiled", "english muffin", "skyr plain", "white rice cooked", "chicken breast grilled", "olive oil"). No brands. Say cooked or raw when it changes the values: cooked by default for grains, meat and fish unless the text says raw.
- g: the total amount eaten in grams (milliliters for a drink). If not given, estimate a standard serving: 1 egg ≈ 50 g, 1 slice of bread ≈ 30 g, 1 tbsp oil ≈ 14 g, 1 tsp ≈ 5 g, 1 cup yogurt ≈ 170 g, 1 glass ≈ 240 ml, 1 can ≈ 355 ml. Multiply by the count (3 eggs = 150 g).
- t: the part of the text it comes from.
A known mixed dish (lasagna, pizza, taco, burger) stays one food. Add nothing the text doesn't say. If the text doesn't describe food, return an empty list.`,
};

type Item = { q: string; g: number; t: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: { text?: unknown; lang?: unknown };
  try { body = await req.json(); } catch { return json({ error: "body" }, 400); }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const lang = body.lang === "en" ? "en" : "fr";
  if (!text || text.length > 500) return json({ error: "text" }, 400);

  // Compteur du jour, avec le jeton de l'utilisateur (la fonction SQL lit auth.uid()).
  const tick = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/ia_tick`, {
    method: "POST",
    headers: {
      apikey: req.headers.get("apikey") ?? "",
      authorization: req.headers.get("authorization") ?? "",
      "content-type": "application/json",
    },
    body: "{}",
  });
  if (!tick.ok) return json({ error: "auth" }, 401);
  if (Number(await tick.json()) > LIMIT) return json({ error: "limit", limit: LIMIT }, 429);

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Si le modèle refuse par erreur, l'API relance sur un autre modèle (pas proposé sur Haiku)
      ...(MODEL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM[lang],
      messages: [{ role: "user", content: text }],
    });
    if (msg.stop_reason === "refusal") return json({ items: [] });
    const out = msg.content.find((b) => b.type === "text");
    const parsed = JSON.parse(out && out.type === "text" ? out.text : "{}") as { items?: Item[] };
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .filter((x) => typeof x?.q === "string" && x.q.trim() && Number.isFinite(x.g) && x.g > 0)
      .slice(0, 20)
      .map((x) => ({ q: x.q.trim().slice(0, 80), g: Math.min(3000, Math.round(x.g)), t: String(x.t ?? x.q).slice(0, 80) }));
    return json({ items });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 503);
    if (e instanceof Anthropic.APIError) { console.error("API", e.status, e.message); return json({ error: "ai" }, 502); }
    console.error(e);
    return json({ error: "ai" }, 502);
  }
});
