# Audit Log dashboard

A dashboard for security engineers to bulk-upload, browse, filter, search, sort,
and investigate system audit logs. All filtering, searching, sorting, and
pagination happen server-side in MongoDB — the client never holds more than
one page of rows.

## Tech Stack: React (Vite) + TypeScript + Tailwind CSS + Redux Toolkit + Node.js + Express + TypeScript + MongoDB (Mongoose)


## audit-log-dashboard/

client -    React dashboard (Vite)

server -     Express API + MongoDB models

-----------

## 1. Setup instructions

### Prerequisites

- Node.js 18+
- A MongoDB instance — either local (`mongod`) or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster

### Backend

## bash
cd server
cp .env.example .env

# edit .env: set MONGO_URI to your local or Atlas connection string
npm install
npm run dev        # starts on http://localhost:5000


Two ready-made sample files are included under `server/sample-data/` so you
don't have to generate anything to try the app:

- `sample-logs-50.json` — 50 records, handy for a quick sanity check
- `sample-logs-10000.json` — 10,000 records, for testing the bulk upload path at full scale

Upload either one from the dashboard's "Upload log file" button, or directly via curl:

## bash
curl -X POST http://localhost:5000/api/logs/bulk \
  -H "Content-Type: application/json" \
  --data @server/sample-data/sample-logs-10000.json


Want a fresh/larger batch instead? Regenerate with:

## bash
npm run seed [count]   # e.g. npm run seed 20000 — writes server/sample-logs.json


### Frontend

## bash
cd client
cp .env.example .env   # VITE_API_URL, defaults to http://localhost:5000/api
npm install
npm run dev             # starts on http://localhost:5173


Open: `http://localhost:5173`.

--------

## 2. API reference

POST  - `/api/logs/bulk`    | Body `{ logs: [...] }`, up to 10,000 records per request  

GET  - `/api/logs`         | Filter/search/sort/paginate — see query params below   
             
GET  - `/api/logs/facets`  | Distinct values for severity/status/region/role/resourceType

GET  - `/api/logs/stats`   | Total / unresolved / critical counts for the header


`GET /api/logs` query params:

- **Filters:** `actor`, `role`, `action`, `resource`, `resourceType`, `ipAddress`, `region`, `severity`, `status` (severity/status/region/role/resourceType are exact match; the rest are case-insensitive partial match)

- **Date range:** `dateFrom`, `dateTo` (ISO strings, filtered on `timestamp`)

- **Full-text search:** `search` (matches against actor, action, resource, ipAddress via a MongoDB text index)

- **Sort:** `sortBy` (any filterable field or `timestamp`), `sortOrder` (`asc`/`desc`)

- **Pagination:** `page`, `limit` (max 200)

---------

## 3. Technical decisions

**Server-side everything, by requirement.** Filtering, searching, sorting, and
pagination are all implemented as a single MongoDB query built from an
allow-listed set of query params (`buildFilter` in `logController.js`), so the
client only ever transfers one page of rows — this matters once the
collection holds tens of thousands of records.

**Indexing strategy.** Each filterable field has a single-field index;
`{ severity, status, timestamp }` has a compound index since "filter by
severity/status, sorted by recency" is the dashboard's most common query
shape; and a weighted text index covers the free-text search box (actor
weighted highest since "who did this" is usually the first question an
analyst asks). Without these, `$regex`/`$text` queries and sorts on a
10k+ row collection would force full collection scans.

**Batched bulk insert, not one giant `insertMany`.** The API validates all
10,000 records up front and rejects the whole batch on any schema violation
(all-or-nothing, so a partially-bad file never leaves the collection in a
half-uploaded state) — then inserts in batches of 1,000 with
`ordered: false` so one slow batch doesn't hold a single oversized write
lock. The request body limit is raised to 10mb specifically to fit a
10,000-record JSON payload.

**Validation lives in a plain function, not a Mongoose pre-save hook.**
Running a lightweight synchronous check (`validators.js`) against every one
of the 10,000 records before touching the database is far cheaper than
letting Mongoose validate document-by-document during `insertMany`, and it
lets the API return one clear, actionable error list instead of a single
buried Mongoose `ValidationError`.

**Regex over `$text` for single-field filters.** The free-text search box
uses MongoDB's `$text` index (fast, relevance-ranked, multi-field). The
per-column filters (actor, resource, ipAddress) use anchored, escaped
`$regex` instead, because `$text` can't do a scoped "just this field"
partial match — and because a user typing into the "Actor" box expects
substring matching (`priya` matches `priya.nair@company.com`), which enum
fields like severity/status/region don't need, so those stay exact-match for
speed and to drive the filter dropdowns directly from `distinct()`.

**`_id` as a sort tiebreaker.** Every sort includes `_id` as a secondary key
so pagination stays stable even when many rows share the same `timestamp` or
`severity` — otherwise page 2 could reshuffle rows already seen on page 1.

**Debounced filters, not a "Search" button.** Text filters and the search box
are debounced (350ms) client-side before triggering a request, so the UI
feels live without firing a query on every keystroke. Enum filters
(dropdowns) apply immediately since there's no typing to debounce.

**Facets endpoint over hardcoded dropdown options.** `/api/logs/facets`
returns `distinct()` values pulled from the actual data, so filter dropdowns
never drift out of sync with what's really in the collection (e.g. if a new
`region` appears in an uploaded batch, it shows up automatically).

**Tailwind CSS over hand-written CSS.** Utility classes are defined once as
design tokens in `tailwind.config.js` (the same dark security-console palette
as before: `bg`/`surface`/`border`/`text`/`muted`/`accent` plus
`low`/`medium`/`high`/`critical` for severity), then composed directly in
JSX. This keeps styling co-located with markup and removes a parallel
`App.css` file that has to be kept in sync by hand.

**TypeScript on both server and client.** The API's request/response shapes
(`LogDoc`, `RawLogRecord`, the Mongoose `LogDocument`) and the frontend's
domain types (`LogRecord`, `Filters`, `Facets`, `Stats`, the Redux
`RootState`) are defined once and shared across every file that touches
them, so a typo in a field name or an accidental `string` where a `Severity`
union was expected fails at compile time instead of silently corrupting a
filter query or rendering `undefined` in the table. The Redux slice in
particular benefits: `useAppSelector`/`useAppDispatch` (in `store/hooks.ts`)
are typed against the store, so every component gets autocomplete and
type-checking on `state.logs.*` without manually annotating each
`useSelector` call. The server type-checks with `tsc --noEmit` in CI-style
fashion via `npm run build`; the client's build script runs `tsc -b` before
`vite build` so a type error blocks the build the same way a failing test
would.

**Redux Toolkit for state, not component state + prop drilling.** Filters,
sort, pagination, the current page of logs, facets, stats, and upload
status all live in a single `logsSlice` (`src/store/logsSlice.ts`). Server
calls are `createAsyncThunk`s (`loadLogs`, `loadFacets`, `loadStats`,
`uploadLogFile`) so loading/error states are handled by the slice's
`extraReducers` instead of scattered `useState` calls per component. Every
component reads what it needs directly via `useAppSelector` and dispatches
actions directly — `App.tsx` no longer passes filters/logs/pagination down
through five layers of props. `setFilters` and `setLimit` reset `page` to 1
as part of the same reducer, so the "went back to page 1 when the filter
changed" behavior is guaranteed by the state shape rather than a separate
`useEffect` watching for changes. Debouncing (350ms on the filters object)
is the one piece of logic left in `App.tsx` rather than the store, since
it's a UI-timing concern, not application state.

**Expandable rows instead of a separate detail page.** Analysts scanning
logs need to go deep on one row (full IP, resource type, record ID) without
losing their place in the filtered list — a click-to-expand row keeps
context intact instead of navigating away.

----------

## 4. Pushing to GitHub

## bash

cd audit-log-dashboard
git init
git add .
git commit -m "Audit log dashboard: bulk upload, server-side filter/search/sort/paginate"
gh repo create audit-log-dashboard --public --source=. --remote=origin --push

# or, without the gh CLI:
# git remote add origin https://github.com/<your-username>/audit-log-dashboard.git
# git branch -M main
# git push -u origin main


--------------

## 5. Deploying

A simple, free path:

1. **Database:** create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas), add your deploy target's IP (or `0.0.0.0/0` for simplicity) to the network access list, and copy the connection string.

2. **Backend:** deploy the `server/` folder to [Render](https://render.com) (or Railway/Fly.io) as a Web Service — set `MONGO_URI` and `CLIENT_ORIGIN` (your frontend's deployed URL) as environment variables. Build command: `npm install && npm run build` (compiles TypeScript to `dist/`); start command: `npm start`.

3. **Frontend:** deploy the `client/` folder to [Netlify](https://netlify.com) — set `VITE_API_URL` to your deployed backend's `/api` URL. Build command: `npm run build`; output directory: `dist`.

Once both are live, share the frontend URL as your deployed link.
