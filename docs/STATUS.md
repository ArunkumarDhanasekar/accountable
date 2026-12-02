The Accountable MVP Sales CRM is implemented and verified.

## What Was Built

- **Backend (`backend/`):**
  - SQLAlchemy Core schema (`organizations`, `contacts`, `deals`, `activities`) in `backend/db.py` with `ACCOUNTABLE_DB_PATH` (defaulting to `data/accountable.db`) and `PRAGMA foreign_keys=ON`.
  - Pydantic v2 validation in `backend/schemas.py` returning structured `422` field errors.
  - Business logic in `backend/services.py` for CRUD, stage default probabilities vs. manual overrides, auto `close_date` on `Won`/`Lost`, automatic `stage_change` timeline entries, transactional board `move` ordering, delete-impact counts & cascades/unlinks, Contact/Organization timeline roll-ups, and Dashboard KPIs/charts/follow-ups.
  - Sample data seeder (`backend/seed.py`) with automatic first-run seeding and `--reset` support.
- **Frontend (`frontend/`):**
  - Brand-aligned light-mode UI (`Instrument Sans`, `Instrument Serif`, `JetBrains Mono` bundled via `@fontsource/*`, `#F0F4F5` canvas, `#FFFFFF` rounded panels, Midnight/Sea Green/Marigold/Coral/Cerulean/Raspberry palette).
  - Dashboard (`/`), Organizations (`/organizations`, `/organizations/:id`), Contacts (`/contacts`, `/contacts/:id`), Deals (`/deals`, `/deals/:id`), and drag-and-drop Pipeline (`/pipeline`) powered by `@tanstack/react-query`, `@tanstack/react-table`, `recharts`, and `@dnd-kit`.
- **Tests (`backend/tests/`, `frontend/src/test/`, `e2e/tests/`):**
  - 12 `pytest` backend unit & API integration tests.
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
