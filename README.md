# Housing Assist

Internal chat tool for Worldwide Medical Staffing recruiters. Answers
questions about IHS/tribal facility housing (on-site availability, pricing,
role restrictions, off-site fallback options) by querying the "Housing
Details" Airtable base live, through Claude (Haiku 4.5).

## What's in this project

- `app/page.js` — the chat UI (dark radial gradient + traveling border-beam card)
- `app/api/chat/route.js` — server-side API route. Calls Claude with tool
  definitions; Claude decides when to query Airtable and applies the
  on-site → off-site fallback logic.
- `lib/airtable.js` — thin wrapper around the Airtable REST API.
- `.env.example` — required environment variables (see below).

## Environment variables (required)

Set these in Vercel's dashboard — **never** in a committed file:

| Variable | Where to get it |
|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com → API Keys → Create Key |
| `AIRTABLE_API_KEY` | airtable.com/create/tokens → create a token scoped to the "Housing Details" base with `data.records:read` |
| `AIRTABLE_BASE_ID` | `appOfCyzhvlJQXuOo` (already the Housing Details base) |

## Deploy (via Claude Code)

From a terminal with the Vercel CLI available and this project's folder as
the working directory:

```
vercel login          # if not already logged in
vercel                 # first deploy — accept the defaults it suggests
```

Then set the environment variables either via the CLI:

```
vercel env add ANTHROPIC_API_KEY production
vercel env add AIRTABLE_API_KEY production
vercel env add AIRTABLE_BASE_ID production
```

or in the Vercel dashboard under Project → Settings → Environment Variables.

Redeploy once the env vars are set so the running app picks them up:

```
vercel --prod
```

Vercel will hand back a production URL — that's the link to pin in Teams.

## Local dev (optional, before deploying)

```
npm install
cp .env.example .env.local   # then fill in real values in .env.local only
npm run dev
```

## Notes

- Model used is `claude-haiku-4-5-20251001` — the current cheapest active
  Claude model ($1/$5 per million input/output tokens), chosen because these
  queries are grounded lookups against Airtable, not open-ended reasoning.
- No recruiter needs a Claude account or seat to use this — it's a plain
  web page behind the Vercel URL.
- If Data Gaps Log entries change status later, update the Facilities table
  directly — this app always reads live from Airtable, so there's no
  redeploy needed for data changes, only for code changes.
