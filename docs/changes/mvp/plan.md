# Implementation Plan: Accountable MVP

This plan translates [docs/intent.md](intent.md), [docs/spec.md](spec.md), and [docs/TECH_STACK.md](TECH_STACK.md) into a phased implementation roadmap.

---

## 1. Files that change

### Root & Configuration
- `package.json` — Root npm workspace (`frontend`, `e2e`) with cross-platform `dev`, `seed`, and `test` scripts.
- `pyproject.toml` & `uv.lock` — Python 3.12 project managed by `uv` (`fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`, `email-validator`, `pytest`, `httpx`).
- `.gitignore` — Ensure `data/*.db`, `.venv/`, `node_modules/`, and Playwright/Vitest artifacts are ignored.

### Backend (`backend/`)
- `backend/__init__.py` — Package marker.
- `backend/db.py` — SQLAlchemy Core engine (`ACCOUNTABLE_DB_PATH` env var defaulting to `data/accountable.db`), `PRAGMA foreign_keys=ON` listener, `MetaData`, and table definitions (`organizations`, `contacts`, `deals`, `activities`).
- `backend/schemas.py` — Pydantic v2 request/response models and field validators (required trimmed strings, `http`/`https` URLs, emails, non-negative whole-dollar `value_usd`, `0..100` `probability`, `YYYY-MM-DD` calendar dates, activity requiring `contact_id` or `deal_id`).
- `backend/services.py` — Business logic in SQLAlchemy Core transactions: CRUD, stage default probability vs. manual override, auto `close_date` on `Won`/`Lost`, automatic `stage_change` activity insertion, `board_position` reordering, delete-impact counts and cascade/unlink execution, Contact & Organization timeline roll-ups, and Dashboard metrics/series/follow-up calculations.
- `backend/seed.py` — Idempotent first-run seeder and `--reset` CLI (`uv run python -m backend.seed --reset`) generating 6 organizations, 11 contacts (including standalone leads), 16 deals across all 6 stages, and 22+ activities/follow-ups.
- `backend/main.py` — FastAPI application, lifespan DB init/auto-seed, and `/api/*` routes (`health`, `dashboard`, `organizations`, `contacts`, `deals`, `activities`) returning structured `422` field errors.
- `backend/tests/` — `conftest.py` (isolated temp `ACCOUNTABLE_DB_PATH`) and `pytest` unit/API test modules.

### Frontend (`frontend/`)
- `frontend/package.json` — Vite, React, TypeScript, `@tanstack/react-query`, `@tanstack/react-table`, `react-router-dom`, `recharts`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`, `lucide-react`, `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`, and Vitest / React Testing Library dev dependencies.
- `frontend/tsconfig.json`, `frontend/vite.config.ts` (with `/api` proxy to `http://localhost:8000` and Vitest config), `frontend/index.html`.
- `frontend/src/main.tsx` — Entry point importing local `@fontsource/*` fonts and global styles.
- `frontend/src/index.css` — Light-mode brand palette tokens (`#F0F4F5` canvas, `#FFFFFF` panels, `#F6F9FA` wells, `#073B4C` Midnight, `#4D6F7A` muted ink, `#06D6A0`/`#048A67` Sea Green, `#FFC145`/`#9A6B00` Marigold, `#F78C6B` Coral, `#118AB2` Cerulean, `#EF476F` Raspberry, `#5B7782` Slate) and surface rules (no single-edge borders or gradients).
- `frontend/src/App.tsx` — `BrowserRouter`, `QueryClientProvider`, and routes (`/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`).
- `frontend/src/api/` — Typed `/api/*` client, `422` field-error mapper, and React Query hooks with cross-entity cache invalidation.
- `frontend/src/lib/` — Whole-dollar `$` formatter, local `YYYY-MM-DD` date utilities, form validation helpers, and stage metadata/color constants.
- `frontend/src/components/` — `AppShell` navigation, searchable/sortable `DataTable`, `EmptyState`, `ConfirmDeleteModal` (with exact impact counts), `OrganizationModal`, `ContactModal`, `DealModal`, `ActivityModal`, `TimelineList` (with one-click `Mark done`), and Dashboard chart components (`recharts`).
- `frontend/src/pages/` — `DashboardPage`, `OrganizationsPage`, `OrganizationDetailPage`, `ContactsPage`, `ContactDetailPage`, `DealsPage`, `DealDetailPage`, and `PipelinePage`.
- `frontend/src/test/` — Vitest + React Testing Library unit and component test files.

### End-to-End (`e2e/`) & Docs
- `e2e/package.json` & `e2e/playwright.config.ts` — Playwright Test configured for installed Google Chrome, starting an isolated FastAPI backend (temp `ACCOUNTABLE_DB_PATH`) and Vite frontend automatically.
- `e2e/tests/` — End-to-end browser specs covering every user journey.
- `docs/STATUS.md` — Updated with progress and instructions for running the app.

---

## 2. Order of work

### Phase 1: Workspace Scaffolding & Cross-Platform Tooling
1. Create root `package.json` with npm workspaces (`frontend`, `e2e`) and cross-platform `dev`, `seed`, and `test` scripts using `concurrently` and `uv run`.
2. Initialize `pyproject.toml` and `uv.lock` for Python 3.12 and backend dependencies.
3. Scaffold `frontend/` (Vite + React + TypeScript + Vitest + `@fontsource/*` + UI libraries) and `e2e/` (`@playwright/test`).
4. Verify `npm run dev` proxy wiring, `uv run pytest`, and `npm --workspace=frontend run test` execute cleanly on empty starter shells.

### Phase 2: Database, Sample Data & Backend API
1. Implement `backend/db.py` using SQLAlchemy Core (`organizations`, `contacts`, `deals`, `activities`) with `ACCOUNTABLE_DB_PATH` and `PRAGMA foreign_keys=ON`.
2. Implement `backend/schemas.py` with all Pydantic v2 models and validation constraints.
3. Implement `backend/services.py` covering:
   - Organization, Contact, Deal, and Activity CRUD.
   - Deal stage probability defaults vs. manual overrides, auto `close_date` on `Won`/`Lost`, and automatic `stage_change` timeline entries.
   - Transactional `move` endpoint updating `stage` and `board_position` for intra-column and cross-column drops.
   - Delete-impact count queries and transactional cascade/unlink deletes.
   - Contact and Organization activity roll-ups (`occurred_at DESC, id DESC`).
   - Dashboard aggregations (`today=YYYY-MM-DD` aware): KPIs, 12-month won revenue & count series, pipeline funnel breakdown, overdue/next-7-days follow-up queue, and recent activity feed.
4. Implement `backend/seed.py` (auto-seed on empty DB + `--reset` flag) and `backend/main.py` endpoints.
5. Write and pass the full `pytest` backend suite (`backend/tests/`).

### Phase 3: Frontend Foundation, Brand System & Shared Components
1. Configure `frontend/src/main.tsx` and `frontend/src/index.css` with offline-bundled fonts (`Instrument Sans`, `Instrument Serif`, `JetBrains Mono`) and exact brand color/surface tokens.
2. Build `frontend/src/api/` client, `422` validation error parser, and React Query hooks that invalidate affected queries (`dashboard`, `deals`, `organizations`, `contacts`) on every mutation.
3. Build shared UI components: `AppShell`, `DataTable` (`@tanstack/react-table` search & column sort), `EmptyState`, `ConfirmDeleteModal`, `TimelineList` (with edit/delete and one-click `Mark done`), and record modals (`OrganizationModal`, `ContactModal`, `DealModal`, `ActivityModal`) with inline validation.

### Phase 4: List & Detail Pages (Organizations, Contacts, Deals)
1. Implement `OrganizationsPage` and `OrganizationDetailPage` (linked contacts, linked deals, quick-adds, rolled-up timeline).
2. Implement `ContactsPage` (status filter tabs `All` / `Lead` / `Qualified` / `Customer`, standalone lead support) and `ContactDetailPage` (linked org, linked deals, quick `+ Add deal`, `+ Log activity`, rolled-up timeline).
3. Implement `DealsPage` (search, sort, **Late** Raspberry badge for open deals past `close_date`) and `DealDetailPage` (quick stage selector, weighted expected value, `+ Log activity`, deal timeline).

### Phase 5: Pipeline Board & Dashboard
1. Implement `PipelinePage` (`/pipeline`) with all 6 fixed stage columns, column/board Open Pipeline & Expected Revenue totals, `+ Add deal` per column, late-deal highlights, and `@dnd-kit` drag-and-drop (intra-column and cross-column) with optimistic updates and persisted `board_position`.
2. Implement `DashboardPage` (`/`) with the 4 KPI cards, 3 `recharts` visualizations (Won Revenue by Month line chart, Deals Won by Month bar chart, Sales Pipeline Funnel visual), Overdue & Next-7-Days Follow-ups queue with one-click `Mark done`, and Recent Activity feed.

### Phase 6: Frontend/E2E Tests & Real-Browser Verification
1. Write and pass Vitest component/helper tests (`frontend/src/test/`).
2. Write and pass Playwright Chrome E2E tests (`e2e/tests/`).
3. Run `npm run seed`, then `npm test`, then `npm run dev` and manually exercise every screen and action in a real browser against [docs/intent.md](intent.md) Success Criteria 1–8 with zero console errors.
4. Update `docs/STATUS.md` with completion status and run instructions.

---

## 3. Risks

1. **Offline Operation vs. Google Fonts CDN**
   - *Risk:* Loading fonts from Google Fonts fails without internet.
   - *Mitigation:* Bundle `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, and `@fontsource/jetbrains-mono` locally in `frontend/`.
2. **Light-Mode Contrast & 6 Stages vs. 5 Brand Accents**
   - *Risk:* Bright `Sea Green` (`#06D6A0`) and `Marigold` (`#FFC145`) fail small-text contrast on white; 6 pipeline stages need 6 distinct colors.
   - *Mitigation:* Use darkened foreground variants (`#048A67`, `#9A6B00`) for small text/badges on light surfaces and Midnight-derived Slate (`#5B7782`) for `New`.
3. **Local Calendar Date vs. UTC Midnight Boundary**
   - *Risk:* Late deals, follow-up due/overdue status, auto `close_date`, and 12-month buckets shift by one day near UTC midnight.
   - *Mitigation:* Store `close_date` and `follow_up_date` as `YYYY-MM-DD` `Date` columns and pass browser local `today=YYYY-MM-DD` to Dashboard and Deal mutation endpoints.
4. **Contact Deletion with Shared Activities**
   - *Risk:* Deleting a Contact that shares an activity with a Deal could either orphan or wrongly preserve the activity.
   - *Mitigation:* Execute in a single transaction: clear `deals.contact_id = NULL`, delete all activities where `contact_id = contact.id` (leaving `contact_id IS NULL` deal-only activities intact), and display exact counts in the confirmation modal first.
5. **Drag-and-Drop Persistence & E2E Flakiness**
   - *Risk:* Native HTML5 drag-and-drop behaves inconsistently in Playwright and across browsers; card order can reset on refresh.
   - *Mitigation:* Use `@dnd-kit/core` + `@dnd-kit/sortable` and persist numeric `board_position` per deal in backend transactions.
6. **Cross-Platform Commands (macOS, Linux, Windows)**
   - *Risk:* POSIX shell syntax (`VAR=...`, `rm`, `source`) breaks on Windows.
   - *Mitigation:* Use `concurrently` and `uv run` in root `package.json`, and manage test DB isolation via Node/Python env config.
7. **Future Supabase / Postgres Migration**
   - *Risk:* SQLite-specific SQL leaks into business logic.
   - *Mitigation:* Use SQLAlchemy Core expressions exclusively (no raw SQL or SQLite-only functions) and handle cascades in explicit backend transactions.

---

## 4. Proof

### Backend Unit & API Integration Tests (`uv run pytest` in `backend/tests/`)
- **Schema & Seed:** Tables created with foreign keys enabled; initial seed populates expected counts and is idempotent; `--reset` restores clean sample data.
- **Validation (`422`):** Rejects empty names, invalid URLs/emails, negative or decimal `value_usd`, out-of-range `probability` (`< 0` or `> 100`), invalid stage/status/type enums, and activities missing both `contact_id` and `deal_id`.
- **Deal Stage & Date Rules:** Changing stage resets `probability` to stage default; editing `probability` without changing stage preserves custom value; moving to `Won`/`Lost` sets `close_date = today` only when unset or `> today`; every stage transition inserts a `"Moved from X to Y"` `stage_change` activity; `stage_change` entries reject user edits.
- **Board Ordering:** `POST /api/deals/{id}/move` persists both cross-column moves and intra-column reordering across subsequent `GET /api/deals?view=board` calls.
- **Delete Impact & Cascades:** Exact counts returned by `delete-impact` endpoints and verified after `DELETE` for Organization (cascades contacts, deals, activities), Contact (unlinks deals, deletes `contact_id` activities, preserves deal-only activities), and Deal (deletes deal activities).
- **Timelines & Dashboard:** Contact and Organization timelines roll up deal activities without duplicates, sorted `occurred_at DESC, id DESC`; Dashboard KPIs, 12-month won revenue/count buckets, funnel totals, and overdue/next-7-days follow-ups match database state for a given `today`.

### Frontend Unit & Component Tests (`npm --workspace=frontend run test` via Vitest)
- Whole-dollar `$` currency formatting and `YYYY-MM-DD` local date / overdue / due-in-N-days helpers.
- Inline form validation rendering and `422` server error mapping.
- `EmptyState` rendering with quick-add / clear-filter action.
- `ConfirmDeleteModal` displaying exact impact counts before confirming.
- `DataTable` search filtering and column header sorting.
- Follow-up `Mark done` button callback and state update.

### End-to-End Browser Tests (`npm --workspace=e2e run test` via Playwright with Chrome)
- **Dashboard:** Lands on `/`, renders sample KPIs, 3 charts (line, bar, pipeline funnel), overdue/upcoming follow-ups, and recent activity; clicking **`Mark done`** removes the follow-up immediately and persists across reload.
- **Organizations, Contacts & Deals CRUD:** Creates, searches, sorts, edits, and deletes records with inline validation checks, status filtering (`All`/`Lead`/`Qualified`/`Customer`), standalone lead creation (no org), and exact delete-impact confirmation counts.
- **Persistence Across Reload:** Edits and creations remain visible after `page.reload()`.
- **Pipeline Drag-and-Drop:** Adds a deal directly into a stage column; drags a card across columns and verifies stage, probability, auto close date (on `Won`/`Lost`), Open Pipeline / Expected Revenue totals, and `stage_change` timeline entry; reorders a card within a column and verifies position persists after `page.reload()`; verifies late-deal visual indicator.
- **Activity Roll-Up:** Logs an activity with a follow-up on a Deal and verifies it appears newest-first on the Deal, linked Contact, and linked Organization timelines, plus the Dashboard follow-ups queue.
- **Console Cleanliness:** Zero uncaught `pageerror` or `console.error` events across the entire E2E suite.

### Final Manual Verification Gate
- Start the app with `npm run dev` after `npm run seed`, visually inspect every page and chart in Chrome against brand guidelines, and walk through Success Criteria 1–8 end-to-end with zero browser console errors.
