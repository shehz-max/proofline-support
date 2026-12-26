-- Proofline paid-client database (Supabase). Run once in Supabase SQL editor.
create table if not exists public.proofline_kv (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.proofline_kv enable row level security;
-- No public policies: only the server service key (Vercel env) can read/write.
-- Vercel env to set: ADMIN_TOKEN, SUPABASE_URL, SUPABASE_SERVICE_KEY,
-- RESEND_API_KEY (ticket auto-email), optional GROQ_API_KEY or GEMINI_API_KEY.
