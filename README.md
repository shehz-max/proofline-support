# Proofline Support

The support agent that cannot promise your money. RAG support demo with a
Promise Firewall, Knowledge Decay Radar and Honest Resolution Ledger.

No promise without proof. No resolution without confirmation.
No knowledge without expiry.

## Screens
1. Owner truth — last night ledger, honest counts
2. Live chat — try the discount/refund trap, watch the firewall block it
3. Knowledge — expiry, owner, conflict quarantine (30 vs 14 days)
4. Handoff + Ledger — human queue with summary, honest resolution math

## Backend automations
`n8n/` — five importable workflows (ingestion/conflict quarantine,
Promise Firewall block alert, knowledge decay digest, unanswered-question
loop, SLA escalation) with local logic proof: `node n8n/proof/test_workflows.js`.
See `n8n/README.md`.

## Live backend (test it)
Deployed on Vercel serverless. Every chat message goes to the server:
- `GET /api/health` — backend + engine status
- `POST /api/chat` — server retrieval over owned documents, Promise Firewall verdict, cited answer or refusal
- `POST /api/action` — confirm / abandon / owner review / take-over, server-computed ledger state (per-visitor cookie)
- `GET /api/state`

The Promise Firewall is deterministic server code. If `GROQ_API_KEY` or
`GEMINI_API_KEY` is set in Vercel env, the model drafts the reply and the
firewall still checks the draft before anything is sent. Without a key the
server answers deterministically from the documents. Either way the browser
cannot approve its own promise. Tests: `node tests/backend.test.js` (12/12).

## Honest limits
Sample home-goods store data, demo documents, per-visitor demo state.
No real store integration, no WhatsApp, no real customer data.
n8n pack is JSON export + local proof (cloud trial ended), alert nodes are
env-var placeholders, nothing is fake-"Connected".
Client version connects real documents, order API and human alerts.

## Run
Deploy this folder to Vercel (static page + `api/` serverless, no build step).

## Production environment
Vercel Production env vars: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
(or `SUPABASE_SERVICE_KEY`), `ADMIN_TOKEN`. Optional: `RESEND_API_KEY`
for ticket auto-email, `GROQ_API_KEY` / `GEMINI_API_KEY` for LLM drafting.
Env changes take effect on the next deployment.
