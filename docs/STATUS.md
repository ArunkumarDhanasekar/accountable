The Accountable MVP Sales CRM is implemented and verified.

## What Was Built

- **Backend (`backend/`):**
  - SQLAlchemy Core schema (`organizations`, `contacts`, `deals`, `activities`) in `backend/db.py` with `ACCOUNTABLE_DB_PATH` (defaulting to `data/accountable.db`) and `PRAGMA foreign_keys=ON`.
  - Pydantic v2 validation in `backend/schemas.py` returning structured `422` field errors.
  - Business logic in `backend/services.py` for CRUD, stage default probabilities vs. manual overrides, auto `close_date` on `Won`/`Lost`, automatic `stage_change` timeline entries, transactional board `move` ordering, delete-impact counts & cascades/unlinks, Contact/Organization timeline roll-ups, and Dashboard KPIs/charts/follow-ups.
  - Sample data seeder (`backend/seed.py`) with automatic first-run seeding and `--reset` support.
- **Frontend (`frontend/`):**
  - Brand-aligned light mode (default) and dark mode (`#04232E` canvas, `#000000` panels, `#CDD8DB` Sea Mist ink) with centralized CSS custom property tokens, pre-paint `localStorage` persistence (`accountable-theme`), and a Moon/Sun toggle in `AppShell`.
  - Bundled offline fonts (`Instrument Sans`, `Instrument Serif`, `JetBrains Mono` via `@fontsource/*`).
  - Dashboard (`/`), Organizations (`/organizations`, `/organizations/:id`), Contacts (`/contacts`, `/contacts/:id`), Deals (`/deals`, `/deals/:id`), and drag-and-drop Pipeline (`/pipeline`) powered by `@tanstack/react-query`, `@tanstack/react-table`, `recharts`, and `@dnd-kit`.
- **Tests (`backend/tests/`, `frontend/src/test/`, `e2e/tests/`):**
  - 13 `pytest` backend unit & API integration tests.
  - 10 `vitest` frontend helper & component tests.
  - Playwright Chrome E2E suite covering Dashboard, CRUD, persistence across reload, Pipeline drag-and-drop, Activity roll-ups, and zero console/page errors.

## How to Run

1. **Reset / seed sample data:**
   ```bash
   npm run seed
   ```
2. **Start the app (FastAPI on `:8000` + Vite on `:5173`):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:5173/` in your browser.
3. **Run all tests (backend, frontend, and Chrome E2E):**
   ```bash
   npm test
   ```
4. **Run all quality, type, security, and test checks (with >= 80% unit coverage):**
   ```bash
   npm run check
   ```
   Use `npm run check:quick` to skip E2E tests, and `npm run format` to auto-format frontend and backend files.

## Automated Quality & Security Checks

- **Frontend:** Prettier, ESLint (`@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`, `complexity` <= 15), `tsc --noEmit`, and Vitest with `@vitest/coverage-v8` (>= 80% thresholds; 72 tests across 7 files).
- **Backend:** `ruff format`, `ruff check` (including `C901` max complexity 15), `ty check`, and `pytest` with `pytest-cov` (`--cov-fail-under=80`).
- **Repo:** `gitleaks detect --no-git --redact` with `.gitleaks.toml` allowing the git-ignored `.env`.
- **Hooks:**
  - `lefthook.yml`: `pre-commit` hook that formats staged frontend/backend files (`prettier`, `ruff format` with `stage_fixed: true`), runs lint (`eslint`, `ruff check`), typechecks (`tsc --noEmit`, `ty check`), and runs `gitleaks git --staged --redact`, skipping tests.
  - `.agents/hooks.json`:
    - `check-quick-on-stop` (`Stop` -> `.agents/hooks/stop_check.py`): runs `npm run check:quick` at the end of a turn and returns failures to the agent once (`continuationActive` guard prevents infinite loops).
    - `block-env-edit` (`PreToolUse` -> `.agents/hooks/block_env_edit.py`): blocks `write_file`, `edit_file`, and shell writes targeting `.env`.
- **CI:** `.github/workflows/ci.yml` runs on every `push` to any branch with a `check` job that installs `gitleaks` and scans the repo first, sets up Node 24 and latest `uv` (via `astral-sh/setup-uv@v10.4.2`), runs `npm run check` using the runner's pre-installed Google Chrome, and uploads `e2e/playwright-report/` on failure.

## Review Findings (`mvp` vs `main`)

All Important issues and Nits discovered during the `docs/REVIEW.md` review have been fixed and verified with `npm test`:

- **Important:**
  1. Intra-column downward drag-and-drop off-by-one in `PipelinePage.tsx`.
  2. `delete_organization` `IntegrityError` (HTTP 500) when an external deal references a contact in the deleted organization.
  3. Silent 422 validation error drops in `OrganizationModal`, `ContactModal`, `DealModal`, and `ActivityModal` for fields without inline error elements.
  4. Activity deletion in detail pages executes without confirmation.
  5. Unhandled query/mutation errors in `DashboardPage` (stuck loading state on error), `openDelete`/`openDeleteOrg` handlers, and `DealDetailPage` quick stage change.
  6. Dashboard Sales Pipeline Funnel mislabels `Won` as `Won 12m` and omits `default_probability` and `expected_value_usd`.
  7. Missing `spec.md` UI details: Dashboard `Mark done` confirmation/undo feedback, Dashboard Recent Activity type badges and Organization links, Organization Detail `Phone` (Contacts) and `Probability` (Deals) columns, and contact name on closed Pipeline cards.
- **Nits:**
  1. Timezone-aware `occurred_at` timestamps stripped `tzinfo` without local conversion.
  2. `value_usd` lacked an upper bound for 64-bit SQLite integers.
  3. `POST /api/deals` did not accept optional `target_position`.
  4. `GET /api/deals` 422 error omitted `"field_errors"` key.
  5. `e2e/tests/crm.spec.ts` used UTC date instead of local calendar date.
