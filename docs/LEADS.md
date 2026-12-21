# Leads (SellBird lead bot)

The Leads page finds businesses near the owner that could buy from them. Leads come from SellBird (OpenStreetMap and public listings); we call two of its endpoints and keep the rest.

## Flow

1. The owner picks business kinds, an area (city, state, all India) and a target count. `POST /leads/search` builds the SellBird payload from the brand profile (`modules/leads/search-payload.ts`) and calls `POST /api/v1/businesses`.
2. SellBird searches in the background. The page polls `GET /leads` every 30 seconds while the search is `pending` or `processing`.
3. `GET /leads` reads every page of `GET /api/v1/businesses/{id}` (at most 500 leads) for the newest search and saves them in the `lead` table. The list is then filtered, sorted, counted and paged from our table, across all of the brand's searches. SellBird has no counts, name search or status update, so those live on our side. A 20 second in-process memory avoids re-reading SellBird for each filter click.

## Rules

- `SELLBIRD_API_KEY` is server-side only. The browser never sees it.
- The lead bot is a plan feature (`leadBot` entitlement). Without it `GET /leads` returns `locked: true`.
- `lead_search` keeps one row per search; the newest is shown. Its id is the `Idempotency-Key`, so a retry cannot create a second SellBird business. A row with no `sellbird_business_id` means the request never succeeded.
- `lead` holds a copy of every lead (contact details, location, type, score) and the owner's status (Contacted, Interested, Won, Not a fit). A lead already held keeps its status and its first search; only its details are refreshed. SellBird has no call to change a status, so ours is the only one that counts.
- If SellBird cannot be reached, `GET /leads` returns the saved list with `stale: true`, and the CSV download is built from the table. A new search adds leads and never removes old ones.
- Retention: leads are business contact details. They are deleted with the brand (cascade). There is no automatic expiry yet; decide one before launch.
- Starting a search and marking leads need the owner, admin or manager role.
- Leads are not copied into our database. Starting a new search replaces the list shown.
- Lead search is free of credits for now.
