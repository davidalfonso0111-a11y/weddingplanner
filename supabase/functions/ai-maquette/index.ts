// Belles Creators · ai-maquette
// Image generation for the Atelier AI Studio (Architect, admin, styliste and Decoration), powered by Google Gemini.
// POST { prompt, image?, refs?, region?, size?, forceRatio?, quality?, n? }  ->  { images: ["data:image/png;base64,..."] }
//  - with `image` (data URL): edits that photo (add / remove / change things).
//    Gemini has no mask input, so for an area edit the client sends `region` ({x,y,w,h} as 0..1
//    fractions); the prompt then names that area, and the editor only pastes back that area anyway.
//  - without `image`: creates a new image from the prompt.
//  - `refs`: up to 3 extra photos (data URLs) the user uploaded as inspiration for the AI.
// Secrets: GEMINI_API_KEY (required), GEMINI_IMAGE_MODEL (optional, default "gemini-2.5-flash-image").
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Sizes the frontend asks for  ->  Gemini aspect ratios. "auto" keeps the photo's own ratio.
const RATIO: Record<string, string> = { "1536x1024": "3:2", "1024x1536": "2:3", "1024x1024": "1:1" };
const MAX_IMAGE = 12 * 1024 * 1024; // decoded bytes
const MAX_REFS = 3;

function parseDataURL(d: unknown): { mime: string; data: string } | null {
  if (typeof d !== "string") return null;
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(d);
  if (!m || m[2].length * 0.75 > MAX_IMAGE) return null;
  return { mime: m[1], data: m[2] };
}

const pct = (v: unknown) => Math.round(Math.max(0, Math.min(1, Number(v) || 0)) * 100);
function regionText(r: unknown): string {
  if (!r || typeof r !== "object") return "";
  const { x, y, w, h } = r as Record<string, unknown>;
  const l = pct(x), t = pct(y), rr = Math.min(100, l + pct(w)), b = Math.min(100, t + pct(h));
  if (rr - l < 1 || b - t < 1) return "";
  return `Only change the rectangular area that spans from ${l}% to ${rr}% of the image width (measured from the left) and from ${t}% to ${b}% of the image height (measured from the top). Leave every pixel outside that area unchanged and keep the same framing and image size.`;
}

type Part = { text?: string; inline_data?: { mime_type: string; data: string } };

async function callGemini(key: string, model: string, parts: Part[], aspect: string | null, quality: string) {
  const imageConfig: Record<string, string> = {};
  if (aspect) imageConfig.aspectRatio = aspect;
  // Only the Gemini 3 image models accept a resolution; 2.5 Flash always gives ~1K.
  if (model.startsWith("gemini-3") && quality === "high") imageConfig.imageSize = "2K";
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], ...(Object.keys(imageConfig).length ? { imageConfig } : {}) },
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = out?.error?.message ?? `AI-dienst gaf fout ${res.status}`;
    throw Object.assign(new Error(String(msg).slice(0, 300)), { status: res.status });
  }
  const cand = out?.candidates?.[0];
  for (const p of cand?.content?.parts ?? []) {
    const d = p.inlineData ?? p.inline_data;
    if (d?.data) return `data:${d.mimeType ?? d.mime_type ?? "image/png"};base64,${d.data}`;
  }
  const blocked = out?.promptFeedback?.blockReason || (cand?.finishReason && cand.finishReason !== "STOP" ? cand.finishReason : "");
  throw Object.assign(new Error(blocked ? `De AI weigerde dit beeld (${blocked}). Probeer een andere omschrijving.` : "Geen beeld ontvangen van de AI"), { status: 502 });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Only the Architect (owner), the admin, the styliste (Showroom) and Decoration may use the AI: it costs money per image.
  // can_use_studio() comes from 20261201010000_showroom_docs_names.sql; until that SQL ran, fall back to the old owner/admin check.
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  let { data: allowed, error: roleErr } = await asCaller.rpc("can_use_studio");
  if (roleErr) ({ data: allowed, error: roleErr } = await asCaller.rpc("is_real_owner"));
  if (roleErr || allowed !== true) return json({ error: "Alleen de Architect, de admin, de styliste en Decoration kunnen de AI Studio gebruiken" }, 403);

  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return json({ error: "GEMINI_API_KEY ontbreekt op de server", code: "no_key" }, 503);
  const model = Deno.env.get("GEMINI_IMAGE_MODEL") || "gemini-2.5-flash-image";

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Ongeldige aanvraag" }, 400); }
  let prompt = String(body.prompt ?? "").trim().slice(0, 4000);
  if (!prompt) return json({ error: "De AI-opdracht is leeg" }, 400);
  const quality = String(body.quality ?? "medium");
  const n = Math.max(1, Math.min(4, Number(body.n) || 1));

  const image = body.image ? parseDataURL(body.image) : null;
  if (body.image && !image) return json({ error: "De foto is ongeldig of te groot" }, 400);

  // Gemini edits keep the photo's own shape; only force a ratio for new images or an explicit choice.
  const aspect = !image || body.forceRatio === true ? RATIO[String(body.size)] ?? null : null;
  if (image) {
    const area = regionText(body.region);
    if (area) prompt += " " + area;
  }

  const refsIn = Array.isArray(body.refs) ? body.refs.slice(0, MAX_REFS) : [];
  const refs = refsIn.map(parseDataURL);
  if (refs.some((r) => !r)) return json({ error: "Een voorbeeldfoto is ongeldig of te groot" }, 400);

  const parts: Part[] = [{ text: prompt }];
  if (image) {
    if (refs.length) parts.push({ text: "This is the photo to edit:" });
    parts.push({ inline_data: { mime_type: image.mime, data: image.data } });
  }
  refs.forEach((r, i) => {
    parts.push({ text: `Reference photo ${i + 1} from the client: use it as inspiration (style, objects, flowers, colours) for the ${image ? "edit" : "new image"}, do not copy it as a whole.` });
    parts.push({ inline_data: { mime_type: r!.mime, data: r!.data } });
  });

  // Gemini returns one image per call, so variants are separate calls in parallel.
  const results = await Promise.allSettled(Array.from({ length: n }, () => callGemini(key, model, parts, aspect, quality)));
  const images = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  if (!images.length) {
    const err = (results[0] as PromiseRejectedResult).reason as Error & { status?: number };
    return json({ error: err.message }, err.status === 400 ? 400 : 502);
  }
  return json({ images });
});
