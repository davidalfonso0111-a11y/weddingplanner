// Belles Creators · ai-maquette
// Image generation for the Atelier AI Studio (owner only).
// POST { prompt, image?, mask?, size?, quality?, n?, fidelity? }  ->  { images: ["data:image/jpeg;base64,..."] }
//  - with `image` (data URL): edits that photo (OpenAI images/edits); `mask` (PNG, same size,
//    transparent where the AI may change things) limits the change to one area.
//  - without `image`: creates a new image from the prompt (OpenAI images/generations).
// Secrets: OPENAI_API_KEY (required), AI_IMAGE_MODEL (optional, default "gpt-image-1").
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SIZES = ["1024x1024", "1536x1024", "1024x1536", "auto"];
const QUALITY = ["low", "medium", "high", "auto"];
const MAX_IMAGE = 12 * 1024 * 1024; // decoded bytes

function fromDataURL(d: unknown): Blob | null {
  if (typeof d !== "string") return null;
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(d);
  if (!m) return null;
  const bin = atob(m[2]);
  if (bin.length > MAX_IMAGE) return null;
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Only the Architect (owner) and the admin may use the AI: it costs money per image.
  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: isOwner, error: ownerErr } = await asCaller.rpc("is_real_owner");
  if (ownerErr || isOwner !== true) return json({ error: "Alleen de Architect of een admin kan de AI Studio gebruiken" }, 403);

  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return json({ error: "OPENAI_API_KEY ontbreekt op de server", code: "no_key" }, 503);
  const model = Deno.env.get("AI_IMAGE_MODEL") || "gpt-image-1";

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Ongeldige aanvraag" }, 400); }
  const prompt = String(body.prompt ?? "").trim().slice(0, 4000);
  if (!prompt) return json({ error: "De AI-opdracht is leeg" }, 400);
  const size = SIZES.includes(String(body.size)) ? String(body.size) : "auto";
  const quality = QUALITY.includes(String(body.quality)) ? String(body.quality) : "medium";
  const n = Math.max(1, Math.min(4, Number(body.n) || 1));

  const image = body.image ? fromDataURL(body.image) : null;
  if (body.image && !image) return json({ error: "De foto is ongeldig of te groot" }, 400);
  const mask = body.mask ? fromDataURL(body.mask) : null;
  if (body.mask && (!mask || mask.type !== "image/png")) return json({ error: "Het masker is ongeldig" }, 400);

  let res: Response;
  if (image) {
    const fd = new FormData();
    fd.append("model", model);
    fd.append("prompt", prompt);
    fd.append("n", String(n));
    fd.append("size", size);
    fd.append("quality", quality);
    fd.append("output_format", "jpeg");
    fd.append("output_compression", "90");
    if (body.fidelity === "high" && model.startsWith("gpt-image-1")) fd.append("input_fidelity", "high");
    fd.append("image", image, "image." + image.type.split("/")[1]);
    if (mask) fd.append("mask", mask, "mask.png");
    res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: fd });
  } else {
    res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, n, size, quality, output_format: "jpeg", output_compression: 90 }),
    });
  }

  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = out?.error?.message ?? `AI-dienst gaf fout ${res.status}`;
    return json({ error: String(msg).slice(0, 300) }, res.status === 400 ? 400 : 502);
  }
  const images = (out.data ?? [])
    .map((d: { b64_json?: string }) => (d.b64_json ? `data:image/jpeg;base64,${d.b64_json}` : null))
    .filter(Boolean);
  if (!images.length) return json({ error: "Geen beeld ontvangen van de AI" }, 502);
  return json({ images });
});
