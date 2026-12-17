// Dinokal : saisie rapide d'un repas, par texte ou par photo. « 3 œufs, un muffin anglais, 200 g de skyr » → [{ q, g, t, k, p, c, f }].
// L'IA donne le nom générique et la quantité ; l'app retrouve ensuite l'aliment dans sa table,
// et l'estimation de l'IA (pour 100 g) ne sert que de contrôle et de secours.
// POST /functions/v1/repas  { text, lang, image? }   image = JPEG en base64, déjà réduit par l'app
// (« Vérifier le JWT » activé : comptes connectés seulement). La photo n'est gardée nulle part.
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
          q: { type: "string", description: "Nom générique de l'aliment, sans quantité, à chercher dans la table nutritionnelle" },
          g: { type: "number", description: "Quantité totale mangée, en grammes (en millilitres pour une boisson)" },
          t: { type: "string", description: "Le morceau du texte qui correspond, ou ce qui est vu sur la photo" },
          k: { type: "number", description: "Estimation des kcal pour 100 g (ou 100 ml)" },
          p: { type: "number", description: "Estimation des protéines en g pour 100 g" },
          c: { type: "number", description: "Estimation des glucides en g pour 100 g" },
          f: { type: "number", description: "Estimation des lipides en g pour 100 g" },
        },
        required: ["q", "g", "t", "k", "p", "c", "f"],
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
- q : le nom générique, avec les mots de la table Ciqual, sans quantité ni marque : l'aliment principal d'abord, puis le morceau et la cuisson (« poulet filet grillé », « boeuf steak haché 5% cuit », « riz blanc cuit », « pâtes cuites », « oeuf brouillé », « pain complet », « fromage blanc 0% », « huile d'olive », « café au lait », « pomme de terre cuite »). Précise cuit ou cru quand ça change les valeurs : cuit par défaut pour les féculents, viandes et poissons, sauf si le texte dit cru.
- g : la quantité totale mangée en grammes (millilitres pour une boisson). Si elle n'est pas donnée, estime une portion standard : 1 oeuf ≈ 50 g, 1 tranche de pain ≈ 35 g, 1 c. à soupe d'huile ≈ 14 g, 1 c. à café ≈ 5 g, 1 pot de yaourt ≈ 125 g, 1 verre ≈ 200 ml, 1 canette ≈ 330 ml. Multiplie par le nombre (3 oeufs = 150 g).
- t : le morceau du texte qui correspond.
- k, p, c, f : ton estimation pour 100 g de cet aliment tel que mangé (kcal, protéines, glucides, lipides). Sers-t'en de valeurs moyennes réalistes.
Un plat composé connu (lasagnes, pizza, tacos, burger, poke bowl) reste un seul aliment. N'ajoute rien que le texte ne dit pas. Si le texte ne décrit pas de nourriture, renvoie une liste vide.
Avec une photo : liste chaque aliment visible et estime son poids d'après la taille de l'assiette, des couverts et des portions habituelles (une assiette plate fait environ 26 cm). Pense à la sauce et à l'huile visibles. t décrit en quelques mots ce que tu vois (« riz à gauche de l'assiette »). Si un texte accompagne la photo, il prime pour les aliments et les quantités. Si la photo ne montre pas de nourriture, renvoie une liste vide.`,
  en: `You split a meal description into foods, for a nutrition tracking app whose food database is USDA FoodData Central.
For each food eaten, give:
- q: the generic name in USDA wording, no amount, no brand: main food first, then the cut and cooking ("chicken breast roasted", "beef ground 95% lean cooked", "rice white cooked", "pasta cooked", "egg scrambled", "bread whole wheat", "olive oil"). Say cooked or raw when it changes the values: cooked by default for grains, meat and fish unless the text says raw.
- g: the total amount eaten in grams (milliliters for a drink). If not given, estimate a standard serving: 1 egg ≈ 50 g, 1 slice of bread ≈ 30 g, 1 tbsp oil ≈ 14 g, 1 tsp ≈ 5 g, 1 cup yogurt ≈ 170 g, 1 glass ≈ 240 ml, 1 can ≈ 355 ml. Multiply by the count (3 eggs = 150 g).
- t: the part of the text it comes from.
- k, p, c, f: your estimate per 100 g of this food as eaten (kcal, protein, carbs, fat). Use realistic average values.
A known mixed dish (lasagna, pizza, taco, burger, poke bowl) stays one food. Add nothing the text doesn't say. If the text doesn't describe food, return an empty list.
With a photo: list each visible food and estimate its weight from the size of the plate, the cutlery and usual servings (a dinner plate is about 26 cm). Remember visible sauce and oil. t describes in a few words what you see ("rice on the left of the plate"). If text comes with the photo, it wins for foods and amounts. If the photo shows no food, return an empty list.`,
};

type Item = { q: string; g: number; t: string; k: number; p: number; c: number; f: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > 3_000_000) return json({ error: "size" }, 413);
  let body: { text?: unknown; lang?: unknown; image?: unknown };
  try { body = await req.json(); } catch { return json({ error: "body" }, 400); }
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const lang = body.lang === "en" ? "en" : "fr";
  // Photo : JPEG en base64 (l'app la réduit à ~1 Mpx, soit 100 à 300 Ko)
  const image = typeof body.image === "string" && body.image ? body.image : null;
  if (image && (image.length > 2_500_000 || !/^[A-Za-z0-9+/]+=*$/.test(image) || !image.startsWith("/9j/"))) return json({ error: "image" }, 400);
  if ((!text && !image) || text.length > 500) return json({ error: "text" }, 400);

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
  // 401/403 : vraie connexion refusée. Autre chose (compteur absent…) : problème de réglage, pas de l'utilisateur.
  if (tick.status === 401 || tick.status === 403) return json({ error: "auth" }, 401);
  if (!tick.ok) { console.error("ia_tick", tick.status, await tick.text()); return json({ error: "setup" }, 500); }
  if (Number(await tick.json()) > LIMIT) return json({ error: "limit", limit: LIMIT }, 429);

  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      // Si le modèle refuse par erreur, l'API relance sur un autre modèle (pas proposé sur Haiku)
      ...(MODEL.includes("haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM[lang],
      messages: [{
        role: "user",
        content: image
          ? [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
             { type: "text", text: text || (lang === "en" ? "Here is my meal." : "Voici mon repas.") }]
          : text,
      }],
    });
    if (msg.stop_reason === "refusal") return json({ items: [] });
    const out = msg.content.find((b) => b.type === "text");
    const parsed = JSON.parse(out && out.type === "text" ? out.text : "{}") as { items?: Item[] };
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .filter((x) => typeof x?.q === "string" && x.q.trim() && Number.isFinite(x.g) && x.g > 0)
      .slice(0, 20)
      .map((x) => {
        const n = (v: unknown, max: number) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 10) / 10 : null;
        const k = n(x.k, 900), p = n(x.p, 100), c = n(x.c, 100), f = n(x.f, 100);
        return { q: x.q.trim().slice(0, 80), g: Math.min(3000, Math.round(x.g)), t: String(x.t ?? x.q).slice(0, 80), ...(k !== null && p !== null ? { k, p, c, f } : {}) };
      });
    return json({ items });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: "busy" }, 503);
    if (e instanceof Anthropic.APIError) { console.error("API", e.status, e.message); return json({ error: "ai" }, 502); }
    console.error(e);
    return json({ error: "ai" }, 502);
  }
});
