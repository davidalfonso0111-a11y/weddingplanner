// Belles Creators · invite-staff
// Lets the OWNER (or admin) invite a team member: Supabase sends the invitation e-mail,
// the person opens /registreren.html, chooses a password and a PIN, and lands in the atelier.
// Runs with the service role on the server; the caller must be an active owner/admin.
// Inviting an e-mail address that was invited before but never registered sends the mail again.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const ROLES = ["planner", "stylist", "decoration", "service", "partners"];
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Only send people to a registration page on a site we know. Supabase also checks this
// against Auth → URL Configuration → Redirect URLs and falls back to the Site URL.
function safeRedirect(raw: unknown): string | undefined {
  try {
    const u = new URL(String(raw ?? ""));
    const okHost = /(^|\.)bellescreator\.be$/.test(u.hostname) || /\.vercel\.app$/.test(u.hostname) ||
      /\.github\.io$/.test(u.hostname) || u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (!okHost || !u.pathname.endsWith("/registreren.html")) return undefined;
    if (u.protocol !== "https:" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") return undefined;
    return u.origin + u.pathname;
  } catch { return undefined; }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth = req.headers.get("Authorization") ?? "";

  // Who is calling? Use their own JWT so RLS / is_owner() apply.
  const asCaller = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: isOwner, error: ownerErr } = await asCaller.rpc("is_owner");
  if (ownerErr || isOwner !== true) return json({ error: "Alleen de Architect of een admin kan teamleden uitnodigen" }, 403);

  let body: { email?: string; name?: string; role?: string; redirectTo?: string };
  try { body = await req.json(); } catch { return json({ error: "Ongeldige aanvraag" }, 400); }
  const email = String(body.email ?? "").trim().toLowerCase();
  const name = String(body.name ?? "").trim().slice(0, 80);
  const role = String(body.role ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) return json({ error: "Ongeldig e-mailadres" }, 400);
  if (!name) return json({ error: "Naam ontbreekt" }, 400);
  if (!ROLES.includes(role)) return json({ error: "Ongeldige afdeling" }, 400);

  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { name, bc_department: role },
    redirectTo: safeRedirect(body.redirectTo),
  });
  if (error) {
    const msg = /already been registered|already registered|email_exists/i.test(error.message)
      ? "Dit e-mailadres heeft al een account. Gebruik \"PIN resetten\" of \"Wachtwoord vergeten?\"."
      : /rate limit/i.test(error.message)
      ? "Er werden net te veel e-mails verstuurd. Probeer het over een uur opnieuw."
      : error.message;
    return json({ error: msg }, 400);
  }
  const id = data.user?.id;
  if (!id) return json({ error: "Uitnodiging verstuurd, maar geen account ontvangen" }, 500);

  // The invite cannot carry app_metadata, so the new profile starts with the default role.
  // Set the department here (service role, not editable by the person themself).
  const { error: metaErr } = await admin.auth.admin.updateUserById(id, { app_metadata: { bc_role: role } });
  if (metaErr) return json({ error: metaErr.message }, 500);
  const { data: prof } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
  // Never touch an existing owner/admin (e.g. the very first account becomes owner).
  if (!prof || !["owner", "admin"].includes(prof.role)) {
    const { error: profErr } = await admin.from("profiles")
      .upsert({ id, email, name, role, active: true }, { onConflict: "id" });
    if (profErr) return json({ error: profErr.message }, 500);
  }
  return json({ id, email, name, role, invited: true });
});
