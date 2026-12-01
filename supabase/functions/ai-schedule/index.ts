// Belles Creators · ai-schedule
// Writes a wedding-day schedule (draaiboek) for the wedding coordinator.
// POST { couple, date, venue, guests, service, start, end, wishes, existing? }
//   -> { items: [{ time: "HH:MM", title, owner, notes }] }
// Only the wedding coordinator ('planner'), the owner and the admin may call it.
// Secrets: OPENAI_API_KEY (required, the same key as ai-maquette), AI_TEXT_MODEL (optional, default "gpt-4.1-mini").
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const OWNERS = ["Planning", "Styling", "Decoratie", "Service", "Office", "Koppel", "Partner"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const clean = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["time", "title", "owner", "notes"],
        properties: {
          time: { type: "string", description: "HH:MM, 24 uur" },
          title: { type: "string" },
          owner: { type: "string", enum: OWNERS },
          notes: { type: "string" },
        },
      },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } });
  const { data: role, error: roleErr } = await asCaller.rpc("my_role");
  if (roleErr || !["owner", "admin", "planner"].includes(String(role))) {
    return json({ error: "Alleen de wedding coordinator kan het AI draaiboek gebruiken" }, 403);
  }

  const key = Deno.env.get("OPENAI_API_KEY");
  if (!key) return json({ error: "OPENAI_API_KEY ontbreekt op de server", code: "no_key" }, 503);
  const model = Deno.env.get("AI_TEXT_MODEL") || "gpt-4.1-mini";

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "Ongeldige aanvraag" }, 400); }
  const start = TIME.test(String(b.start)) ? String(b.start) : "14:00";
  const end = TIME.test(String(b.end)) ? String(b.end) : "02:00";
  const existing = Array.isArray(b.existing)
    ? (b.existing as Record<string, unknown>[]).slice(0, 40).map((x) => `${clean(x.time, 5)} ${clean(x.title, 80)}`).join("\n")
    : "";

  const facts = [
    `Koppel: ${clean(b.couple, 80)}`,
    `Datum: ${clean(b.date, 10)}`,
    `Locatie: ${clean(b.venue, 80)}`,
    `Gasten: ${Math.max(0, Math.min(2000, Number(b.guests) || 0))}`,
    `Soort diner: ${clean(b.service, 40)}`,
    `Start ceremonie: ${start}`,
    `Einde feest: ${end}`,
    `Wensen en afspraken van de coordinator: ${clean(b.wishes, 2000) || "geen"}`,
    existing ? `Huidig draaiboek (mag je verbeteren of aanvullen):\n${existing}` : "",
  ].filter(Boolean).join("\n");

  const system =
    "Je bent een ervaren wedding coordinator bij het Belgische luxe huwelijksbureau Belles Creators. " +
    "Schrijf een realistisch, chronologisch draaiboek voor de trouwdag in het Nederlands (Vlaams), van de opbouw tot de afbouw. " +
    "Neem alle wensen van de coordinator op. Gebruik 24-uursnotatie HH:MM, en tijden na middernacht gewoon als 00:30, 01:00. " +
    "Kies per onderdeel wie verantwoordelijk is: Planning (coordinator), Styling (styliste: haar, make-up, kledij), " +
    "Decoratie (opbouw en afbouw), Service (bediening, eten en drank), Office (leveranciers en administratie), " +
    "Koppel (momenten van het koppel zelf) of Partner (een externe leverancier zoals fotograaf of DJ, noem die in de notities). " +
    "Titels zijn kort (max. 8 woorden), notities praktisch en kort. Tussen 14 en 28 onderdelen. Verzin geen namen van personen.";

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.6,
      messages: [{ role: "system", content: system }, { role: "user", content: facts }],
      response_format: { type: "json_schema", json_schema: { name: "draaiboek", strict: true, schema: SCHEMA } },
    }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = out?.error?.message ?? `AI-dienst gaf fout ${res.status}`;
    return json({ error: String(msg).slice(0, 300) }, 502);
  }
  let parsed: { items?: Record<string, unknown>[] } = {};
  try { parsed = JSON.parse(out?.choices?.[0]?.message?.content ?? "{}"); } catch { /* handled below */ }
  const items = (parsed.items ?? [])
    .filter((x) => TIME.test(String(x.time)) && clean(x.title, 80))
    .slice(0, 40)
    .map((x) => ({
      time: String(x.time),
      title: clean(x.title, 80),
      owner: OWNERS.includes(String(x.owner)) ? String(x.owner) : "Planning",
      notes: clean(x.notes, 160),
    }));
  if (!items.length) return json({ error: "De AI gaf geen bruikbaar draaiboek terug. Probeer opnieuw." }, 502);
  return json({ items });
});
