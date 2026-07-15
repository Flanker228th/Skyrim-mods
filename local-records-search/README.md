# Local Records Search

A local, free, no-account due-diligence search tool. Type a name or business
and it fans out to several **free, official public-record APIs** in
parallel, caches the results locally, and shows you everything in one page —
plus a curated directory of the official government sites for record types
that don't have a free unified API.

## What this is (and isn't)

Paid "white pages" style services (Whitepages, Spokeo, BeenVerified, etc.)
mostly sell you **aggregation convenience** — they've already licensed and
merged thousands of data-broker feeds and county systems into one search box.
This tool doesn't do that, and won't scrape or bypass those paid services.
Instead it:

- Queries data sources that are **genuinely free and public** by design
  (federal court dockets, SEC filings, business registrations, campaign
  finance disclosures).
- For record types with no free nationwide API — property/tax records,
  county and state court systems, vital records — it hands you a direct link
  to the correct **official government source** instead of pretending to
  have scraped it.
- There is **no free nationwide "type a name, get a phone number and current
  address" dataset** that isn't a commercial data broker. If that's
  specifically what you need, this tool won't replicate it — that gap is the
  actual product paid aggregators sell.

Good for: verifying a business is really registered and who its officers
are, checking federal litigation/bankruptcy history, checking SEC ties,
cross-referencing a self-reported employer via campaign donation records,
and quickly jumping to the right county/state portal for property or court
records.

## Setup

```bash
cd local-records-search
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # optional, see below
python app.py
```

Then open `http://127.0.0.1:8420`.

## Free API keys (optional but recommended)

The app works with zero configuration, using shared/demo rate limits. If you
search a lot you'll get throttled — each of these is free and takes under a
minute:

| Source | Get a key | Env var |
|---|---|---|
| CourtListener | https://www.courtlistener.com/sign-in/ → Profile → API token | `COURTLISTENER_TOKEN` |
| OpenCorporates | https://opencorporates.com/users/sign_up → API token | `OPENCORPORATES_TOKEN` |
| FEC | https://api.data.gov/signup/ (instant) | `FEC_API_KEY` |

SEC EDGAR needs no key.

## How it works

- `connectors/` — one file per data source. Each exposes `NAME`, `LABEL`,
  and an async `search(client, query)` that returns a normalized list of
  `{title, url, snippet, meta}`. Add a new source by dropping in a new file
  and registering it in `connectors/__init__.py`.
- `db.py` — SQLite cache (`data/cache.sqlite3`, gitignored). Results are
  cached per source+query for 7 days (`CACHE_TTL_DAYS` in `.env`) so repeat
  searches are instant and don't burn rate limits.
- `app.py` — FastAPI app. `/api/search?q=...` fans out to all connectors
  concurrently with `asyncio.gather`; a failure in one source doesn't break
  the others. `/api/directory` serves the curated official-links list from
  `data/directory.json`.
- `static/` — plain HTML/CSS/JS frontend, no build step.

## Adding a new source

1. Create `connectors/yourthing.py` with `NAME`, `LABEL`, and
   `async def search(client: httpx.AsyncClient, query: str) -> list[dict]`.
2. Import and add it to `ALL_CONNECTORS` in `connectors/__init__.py`.
3. Restart the app.

## Legal / ethical notes

- Everything queried here is public record by law (court filings, SEC
  disclosures, business registrations, campaign finance reports) or an
  official government directory.
- Use this for legitimate purposes — vetting a landlord, tenant, contractor,
  or business counterparty — not for stalking or harassment. Several of
  these sources (courts, FEC) publish home addresses; treat what you find
  with the same care you'd want applied to your own information.
- This tool makes outbound requests to third-party government/nonprofit
  APIs (courtlistener.com, opencorporates.com, sec.gov, api.open.fec.gov).
  Nothing is sent anywhere except your search query.
