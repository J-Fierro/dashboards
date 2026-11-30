# P8 Ads Dashboard

Client dashboards for Meta lead campaigns: performance from Meta, booked appointments (Termine) from the client's Google Sheets lead list.

Next.js (App Router), Tailwind, deployed on Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000/mister-marketing

## Data sources

| What | Where it comes from | Switch |
|---|---|---|
| Ad performance (leads, spend, reach, CTR, ...) | `DATA_SOURCE=mock`: `data/mock/*.json`, converted from Ads Manager CSV exports. `DATA_SOURCE=meta`: Meta Marketing API, live. | `DATA_SOURCE` |
| Termine | The group's lead sheet via a Google service account. Without credentials: `data/fixtures/*.json`. | `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_PRIVATE_KEY` |

### Refresh the mock data

1. In Ads Manager, export the ad set level and the ad level report as CSV.
2. Save them as `data/raw/adsets.csv` and `data/raw/ads.csv` (git-ignored).
3. `npm run mock`

The export has no link-click column, so the script derives link clicks from CTR × impressions.

### Going live with Meta

1. Put a token with `ads_read` in Vercel as `META_ACCESS_TOKEN`. For testing a long-lived user token works (it expires after ~60 days); for production use a System User token from P8's business portfolio, which doesn't expire.
2. In Vercel, set `DATA_SOURCE=meta` and redeploy.
3. Each client needs `adAccountId` in `config/clients.ts`, and each group a hardcoded `metaId` (ad set or campaign ID). Never match by name: Meta allows several ad sets with the same name.

Leads are counted from one action type per client (`leadActionType`, default `onsite_conversion.lead_grouped` = Instant Form leads, which is what Ads Manager shows as "Results"). The API code is in `lib/sources/meta.ts`. Requests aren't cached: every page load asks Meta again (see Privacy).

### Lead sheets

Share each lead sheet with the service account's email (Viewer is enough). Columns are found by header name, so their order doesn't matter. The dashboard reads only:

- `Datum`: only leads inside the selected date range count
- `Terminbuchung`: `JA` counts as one Termin
- `gekauft`: `JA` counts as one purchase, shown as the last step of the conversion path ("Gekauft", with the Termin → Kauf rate). Counted by lead date, like the Termine. If a sheet has no `gekauft` column, the step is hidden.
- `Ad-ID`: the Meta ad ID the lead came from. This is what assigns a Termin to an ad. The lead form automation should write it for every new lead (it's `ad_id` in the Meta lead payload).
- `Ad`: fallback for rows without an Ad-ID. The name is only used when exactly one ad in the group has it (copy suffixes like "- Kopie" are ignored); otherwise the Termin counts as unmatched.

Termine that can't be assigned are shown as "nicht zugeordnet" on the campaign page. They still count in the totals.

## Login

Passwords are environment variables in Vercel (Settings → Environment Variables), so they can be looked up and changed there:

| Variable | Opens |
|---|---|
| `ADMIN_PASSWORD` | every dashboard and the client list at `/` (P8 team) |
| `PASSWORD_<CLIENT_SLUG>` | only that client's pages, e.g. `PASSWORD_MISTER_MARKETING` for `/mister-marketing` |

The slug is upper-cased and `-` becomes `_`. A client without its variable can't log in; only the admin can open it. After adding or changing a password, redeploy so it takes effect. Changing a password logs out everyone who used the old one.

After login, a signed HTTP-only cookie keeps the browser logged in. It is renewed on every visit and only expires after 90 days without a visit. "Abmelden" in the header logs out.

`SESSION_SECRET` (optional) is mixed into the cookie signature. Changing it logs everyone out.

## Privacy

What clients are told about the dashboard depends on these, so keep them true when changing code or hosting:

- **Servers in Frankfurt.** `vercel.json` pins the server-side code to Vercel's `fra1` region (Frankfurt). Without it, Vercel defaults to Washington, D.C.
- **The browser only talks to the dashboard.** A `Content-Security-Policy` header (`next.config.ts`) blocks images, fonts, requests and frames from any other site.
- **Ad thumbnails are proxied.** The ad table links to `/<client>/thumb`, which fetches the image from Meta's CDN server-side (`lib/thumbs.ts`). Viewers' IP addresses never reach Meta. The links are HMAC-signed, so the route only fetches URLs the server itself put on the page.
- **Meta data isn't stored.** Every page load queries the Marketing API with `cache: "no-store"`. Lead sheets are read the same way, since they contain personal data. If Meta starts rate-limiting (error code 17 or 80004), add a short in-memory cache and update this section and what clients were told.
- **No tracking.** No analytics or third-party scripts. The only cookie is the HTTP-only login cookie. Fonts are bundled (`@fontsource-variable/inter`), so there's no Google Fonts request.
- **Access logs belong to the hosting.** The app logs nothing about visitors itself. The server's access logs (IP and time of each request) must be deleted after at most 7 days: on Vercel Hobby/Pro they're kept for 1 hour / 1 day, on our own server set Docker log rotation and the proxy's access log retention accordingly.

## Adding a client

Add an entry to `config/clients.ts` and a `PASSWORD_<SLUG>` variable in Vercel. Each group is one row on the overview: a Meta campaign (`level: "campaign"`) or a single ad set (`level: "adset"`), optionally with its own lead sheet.

## Structure

```
config/clients.ts       clients, groups, lead sheets
lib/sources/            mock.ts (CSV JSON) and meta.ts (live API), same output shape
lib/metrics.ts          Meta insights -> normalized metrics
lib/termine.ts          Termine counting and ad matching (Ad-ID, name fallback)
lib/sheets.ts           Google Sheets reader
lib/thumbs.ts           signed same-origin links for ad thumbnails
lib/dashboard.ts        combines everything per page
app/[client]/           overview
app/[client]/[group]/   campaign drill-down with ad table
app/[client]/thumb/     thumbnail proxy (Meta CDN -> browser)
scripts/csv-to-mock.mjs Ads Manager CSV -> mock JSON
```
