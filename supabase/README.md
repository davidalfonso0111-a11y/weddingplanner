# Belles Creators · Atelier server (Supabase)

The atelier (`/atelier.html`) runs as a local demo until `assets/config.js` holds a Supabase URL and anon key. Then it switches to real accounts.

## Setup

1. Auth → Providers → Email: turn **off** "Allow new users to sign up". Accounts are created by the owner only.
2. Auth → URL Configuration: Site URL `https://bellescreator.be`; redirect URLs `https://bellescreator.be/atelier.html`, `https://www.bellescreator.be/atelier.html` and `https://*.vercel.app/atelier.html` (for "Wachtwoord vergeten"). GitHub Pages only forwards old links to bellescreator.be.
3. Run `migrations/20261126000000_atelier.sql` (SQL editor or `supabase db push`).
4. Deploy the edge function: `supabase functions deploy invite-staff`.
5. Create the owner: Auth → Users → Add user (auto-confirm). The **first** user always becomes owner.
6. Fill `url` and `anonKey` in `assets/config.js` (the anon key is public; security comes from Row Level Security).

## Team invitations (registratiepagina)

1. Auth → URL Configuration: Site URL `https://bellescreator.be`; add redirect URLs `https://bellescreator.be/registreren.html` and `https://*.vercel.app/registreren.html`.
2. Auth → Emails → Templates → Invite user: subject `Je uitnodiging voor het atelier van Belles Creators`, body = `templates/invite.html`. Its link goes to `{{ .SiteURL }}/registreren.html?token_hash=…&type=invite`.
3. Auth → Emails → SMTP Settings: set up your own SMTP (e.g. Resend or the mailbox of bellescreator.be). The built-in Supabase mailer only delivers to members of the Supabase organisation and only a few mails per hour.
4. Deploy the edge function again: `supabase functions deploy invite-staff` (before merging the frontend that uses it).

## How it works

- Login: e-mail + wachtwoord, then the person chooses a 4-digit PIN. Next time on that device the atelier opens with the PIN (stored only as a bcrypt hash on the server). 5 wrong PINs remove the PIN; then e-mail + wachtwoord again. "Afmelden" locks the atelier (PIN next time); "Inloggen met e-mail en wachtwoord" signs out fully.
- The "Gouden glans" intro plays after every successful login and PIN unlock.
- Owner/admin invites team members (name, e-mail, department) in Team & toegang. Supabase sends the invitation mail; the link opens `/registreren.html`, where the person chooses a password and a PIN, then lands in the atelier with the Gouden glans. Inviting the same address again (before they registered) resends the mail. Owner/admin can deactivate accounts and reset PINs.
- Shared atelier data (weddings, tasks, planning, catering, …) lives in one row `atelier_state`, readable and writable by every active team member, with a version check against overwrites.
- Atelier (maquette-studio): table `maquettes` (pages as JSON) and private bucket `maquettes` (photos and painted layers), owner only (not admin). Run `migrations/20261127010000_maquettes_owner_only.sql` (it also covers the earlier maquettes file).
- AI Studio (in the Atelier): edge function `ai-maquette` makes and edits the images with Google Gemini (`gemini-2.5-flash-image`), owner only via `is_real_owner()`. Setup: `supabase secrets set GEMINI_API_KEY=...` (key from https://aistudio.google.com/apikey; optional `GEMINI_IMAGE_MODEL` to pick another Gemini image model), then `supabase functions deploy ai-maquette`. Without it the AI Studio shows simulated previews. Each image is billed by Google. The AI draaiboek (`ai-schedule`) stays on OpenAI (`OPENAI_API_KEY`).
- Documents (contracts, NDA's, agreements, policies) are in the private storage bucket `documents`, readable only by the owner; files open through 60-second signed links.

## Known limits

- Department access toggles hide pages in the app but all staff can read the shared data through the API. Finance and client data are not yet split per department on the server.
