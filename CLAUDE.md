# ZealClinics-Dashboard

Admin CMS for `ZealClinics-Web`. Vite + React 19 + TypeScript + shadcn/ui + React Router v7. Deploys at the base path `/zeal-dashboard`.

Reference template: `../RebelArtStudio-Dashboard/` (**read-only** — never edit files there; see the workspace `../CLAUDE.md` for the full rule).

## Status

Phases B, D, and T (testing) of the rebuild plan are complete.

- `npx tsc --noEmit -p tsconfig.app.json` clean.
- `npx vite build` produces a valid `dist/`.
- Unit tests (Vitest + jsdom): 15/15 pass. Cover `utils/fetch.ts` (JSON body / FormData / query strings / 401 kickOut / empty env short-circuit) and `utils/revalidate.ts` (webhook shape, error paths).

Phase D added: Team CrudTable section in General, Articles list+detail pages, Price+PriceNote fields on Project/Bundle forms, Privacy+Terms EditableTextArea blocks, and an Articles sidebar link.

Refactor made during testing: `utils/fetch.ts` and `utils/revalidate.ts` both now read their `VITE_*` env vars inside the function they're used in (previously at module scope). Same behaviour in production, but makes `vi.stubEnv` work in tests and makes the dashboard robust to any late env-var change.

## Tech stack

- **Framework**: React 19.2 + TypeScript 5.9 + Vite 7 (SPA).
- **Routing**: `react-router-dom` v7 (`BrowserRouter`, `basename="/zeal-dashboard"`).
- **UI**: shadcn/ui built on Radix UI + Tailwind CSS 4. Dark-mode-only (`<html class="dark">`).
- **Icons**: `lucide-react`.
- **Charts**: `recharts` (used only in Home.tsx for analytics).
- **Auth**: JWT in `localStorage` under key `zeal_dashboard_token`. No refresh tokens; 401 responses trigger a redirect to `/zeal-dashboard/login`.
- **State**: plain React hooks + `AuthContext`. No Redux/Zustand/React Query.
- **Forms**: plain React state. No Formik/react-hook-form.
- **Fetch**: single wrapper at `src/utils/fetch.ts` — no axios/tanstack-query.

## Layout

```
src/
├── App.tsx                          # Routes + BrowserRouter basename
├── AuthProvider.tsx                 # AuthContext + useAuth() + login/logout
├── main.tsx                         # Vite entry
├── index.css                        # Tailwind + theme vars
├── components/
│   ├── layout/
│   │   ├── AppShell.tsx             # Protected route gate (redirects to /login if not authed)
│   │   └── Sidebar.tsx              # Static nav: Home · General · Projects · Bundles
│   ├── shared/
│   │   ├── CrudTable.tsx            # Generic table+dialog for any entity — used everywhere
│   │   ├── EditableTextArea.tsx     # Toggleable inline textarea (used for singletons)
│   │   └── RevalidateButton.tsx     # Hits Web site's ISR webhook
│   └── ui/                          # shadcn primitives: button, card, dialog, table, switch, input, textarea, label, sheet, chart
├── lib/utils.ts                     # cn() — clsx + tailwind-merge
├── pages/
│   ├── Login.tsx                    # Public page
│   ├── Home.tsx                     # Analytics dashboard (recharts)
│   ├── General.tsx                  # Singletons + small-entity CRUD (HomeMeta, AboutUs, Banner, Hero text, Testimonies, Categories, Subcategories)
│   ├── Projects.tsx                 # Project list table
│   ├── ProjectDetail.tsx            # Project create/edit + nested Media CrudTable
│   ├── Bundles.tsx                  # Bundle list table
│   └── BundleDetail.tsx             # Bundle create/edit + Projects-attachment UI
└── utils/
    ├── fetch.ts                     # Fetch(method, endpoint, body, query, type) + getToken() + kickOut()
    └── revalidate.ts                # revalidate(tags[]) — POSTs to <WEBSITE_URL>/api/revalidate
```

There is no `pages/ContactRequests.tsx`, no Clients CrudTable block, and no `Mail` icon in Sidebar — these Rebel Art features were intentionally dropped.

## Routing (protected except `/login`)

```
/login                            Login
/                                 Home (analytics)
/general                          General (singletons + Categories/Subcategories/Testimonies/Hero/Team + Privacy/Terms)
/projects                         Projects list
/projects/new/edit                ProjectDetail (create)
/projects/:projectId              ProjectDetail (view)
/projects/:projectId/edit         ProjectDetail (edit)
/bundles                          Bundles list
/bundles/new/edit                 BundleDetail (create)
/bundles/:bundleId                BundleDetail (view + attachments editor)
/bundles/:bundleId/edit           BundleDetail (edit)
/articles                         Articles list (Phase D)
/articles/new/edit                ArticleDetail (create)
/articles/:articleId              ArticleDetail (view)
/articles/:articleId/edit         ArticleDetail (edit)
*                                 Navigate to /
```

All non-`/login` routes are nested under `<AppShell />`, which reads `isAuthenticated` from context and redirects to `/login` if falsy.

## Auth flow

1. On mount, `AuthProvider` reads `localStorage.zeal_dashboard_token`. If present, it calls `GET /auth/validate`; if that's not 2xx, it clears the token and flips `isAuthenticated` to false.
2. `login(name, password)` → `POST /auth/login` → stores the returned token.
3. `logout()` → `POST /auth/logout` (fire-and-forget) → clears token → flips state.
4. Every `Fetch(...)` call attaches `Authorization: Bearer <token>`. Any 401 response triggers `kickOut()` which wipes storage and sets `window.location.href = "/zeal-dashboard/login"` (relative, so it follows whichever origin the app is deployed at).

## API integration

**Always** use `Fetch(method, endpoint, body, query, type)` from `src/utils/fetch.ts`:

```ts
const { ok, res } = await Fetch("GET", "/project/all");
const { ok, res } = await Fetch("POST", "/project/", { Title: "..." });          // JSON
const { ok, res } = await Fetch("POST", "/media/", body, null, "formdata");       // multipart
const { ok, res } = await Fetch("GET", "/analytics/views", null, { from, to });   // query string
```

- `type: "json"` (default) serializes body via `JSON.stringify` + `Content-Type: application/json`.
- `type: "formdata"` runs body through `getFormData()`: `File`/`Blob` values become file parts; arrays of files append repeated keys; everything else is stringified. The backend's Echo handlers use `c.FormValue(...)` / `c.FormFile(...)` so bool/number fields must be passed as strings (e.g. `IsVisible: String(true)`, `SortOrder: String(0)`). See the Bundles create/update in `BundleDetail.tsx` or the Category block in `General.tsx` for the canonical shape.

**Response envelope** (from the Go backend):
```
{ Success: bool, Error: string, Data: any }
```
Always check `ok && res.Success` before acting on `res.Data`. Do not throw on fetch errors — the wrapper returns `{ ok: false }` instead.

## Reusable patterns

### CrudTable

The workhorse. Import: `import { CrudTable, type ColumnDef } from "@/components/shared/CrudTable"`.

Column `type` values: `text | textarea | switch | color | number | date | select | file`.

- `switch` renders a Visible/Hidden pill in the table and a toggle in the form.
- `file` supports `accept` (e.g. `"image/*,video/*"`) and a `previewKey` fallback for the table preview.
- `select` takes `options: {value: string, label: string}[]`. **If options depend on state (e.g. a CategoryId dropdown populated from `/category/all`), build the `ColumnDef[]` inside the component with `useMemo`** — see the Subcategories section in `pages/General.tsx` for the pattern.
- `hideInTable` / `hideInForm` hide a column in one place but keep it in the other.

Handlers:
- `onCreate(data) => Promise<string>` — return the new row id (as a string) on success, or `""` on failure. CrudTable closes the dialog when you return.
- `onUpdate(id, data) => void | Promise<void>`.
- `onDelete(id) => void | Promise<void>`.

File inputs stash the `File` object under `_file_<columnKey>` and the MIME under `_mime_<columnKey>`. The previewed URL goes in the column itself (`URL.createObjectURL`). Your `onCreate`/`onUpdate` must read `data._file_ImageUrl` (or similar) and pass it through in a `formdata` fetch call.

### EditableTextArea

Used in General.tsx for the three singleton contents (`about-us`, `scrolling-banner`, `home-metadata`). Props: `title`, `value`, `onSave(text)`, optional `headerAction`.

### RevalidateButton

Hits `<VITE_WEBSITE_URL>/api/revalidate` with `x-revalidation-secret: <VITE_REVALIDATION_SECRET>` and a `{ tags }` body. The `RevalidateTag` union in `src/utils/revalidate.ts` is the authoritative list — **add to it before using a new tag** or TS will reject it. Current tags:

```
categories · subcategories · projects · bundles · doctors · articles
sitemap · testimonies · title-heroes · about · scrolling-banner
home-metadata · privacy-policy · terms-of-service
```

No `clients` (dropped with the Client entity).

## Key entity wiring

### Project detail (Category → Subcategory dependent selects)

- `ProjectDetail.tsx` loads both `/category/all` and `/subcategory/all` on mount.
- UI shows two dropdowns side-by-side. Changing Category clears the Subcategory selection *if* the current pick no longer belongs (`handleCategoryChange`).
- The subcategory `<select>` is `disabled` until a category is chosen.
- **Save sends only `SubcategoryId`** — the backend derives the Category via the join. `CategoryId` state is UI-only (for the filter dropdown).

### Bundle attachments (many-to-many via `BundleProject`)

- `BundleDetail.tsx` loads the bundle via `/bundle/:id` — the response includes a `Projects: [...]` array of already-attached projects in order.
- It also loads `/project/all` to populate the "Add Project" dialog (which filters out already-attached ones + supports text search).
- Attachments editor has ↑/↓/× controls per row and a dirty flag. **Attachments do NOT auto-save** — a "Save Attachments" button appears when dirty and calls `PUT /bundle/:id/projects` with `{Assignments: [{ProjectId, SortOrder}]}` (SortOrder = list index). This is deliberately decoupled from the bundle-fields save so you can edit attachments without re-entering edit mode.
- Attachment UI is hidden on `/bundles/new/edit` — create the bundle first (gets an Id), then manage attachments.

## Configuration

Environment variables (create `.env` or `.env.local` in this folder):

```
VITE_API_URL=http://localhost:8080         # ZealClinics-Backend base URL
VITE_WEBSITE_URL=http://localhost:3000     # ZealClinics-Web base URL (for ISR revalidate calls)
VITE_REVALIDATION_SECRET=<shared-with-web>
```

All three are required for full functionality. Without `VITE_API_URL`, Fetch short-circuits to `{ok: false}`. Without `VITE_WEBSITE_URL`/`VITE_REVALIDATION_SECRET`, Revalidate buttons return an error message but don't throw.

Base path is hardcoded to `/zeal-dashboard` in `vite.config.ts`. If deploying at a different path, change both that and the `kickOut()` URL in `src/utils/fetch.ts`.

## Running it

```
npm install
npm run dev          # Vite dev server on http://localhost:5173/zeal-dashboard/
npm run build        # tsc -b && vite build → dist/
npm run preview      # serve dist/ locally
```

Smoke test:
1. Start backend (`cd ../ZealClinics-Backend && go run ./cmd`).
2. `npm run dev` → visit `http://localhost:5173/zeal-dashboard/login`.
3. Log in as `admin130326` (rotate password via `PUT /user/password` immediately after).
4. Create a Category → a Subcategory under it → a Project under that Subcategory → attach Media → create a Bundle → attach the Project to the Bundle.
5. Confirm Home analytics tab renders (charts will be empty until Web starts emitting `/track`).

## What's deliberately absent

- **No ContactRequests page** — Contact form was dropped entirely on the public site (WhatsApp-only).
- **No Clients section** — the Client entity is gone from the backend schema.
- **No form library** — plain React state + onChange. Don't introduce Formik/react-hook-form without a strong reason.
- **No data-fetching library** — Fetch wrapper + `useEffect`. Don't introduce React Query/SWR.
- **No drag-and-drop library** — bundle attachments reorder via up/down buttons. If you add DnD, consider `dnd-kit` (shadcn-compatible).

## Don't

- Don't modify anything under `../RebelArtStudio-*/` — reference only.
- Don't hardcode the API URL — always go through `import.meta.env.VITE_API_URL` via the `Fetch` wrapper.
- Don't store secrets in `localStorage` beyond the session token. Revalidation secret lives in `VITE_REVALIDATION_SECRET` at build time only.
- Don't render images from the backend without going through the `ImageUrl` / `MediaUrl` / `ThumbnailUrl` fields — the raw `ImageKey` / `MediaKey` / `ThumbnailKey` are internal R2 keys and aren't directly browsable.
- Don't forget to add new `RevalidateTag` union members before using them — the compiler enforces it and it's there to keep the dashboard in sync with the Web's route handler.
- Don't add `basename` overrides per-route — the single `basename="/zeal-dashboard"` on BrowserRouter handles everything.
