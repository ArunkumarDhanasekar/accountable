This project uses the following technical stack and architectural conventions:

1. **Frontend (`frontend/`, npm workspace):** Node.js 26, the current LTS (24 or later works), TypeScript, React, and Vite.
   - **Routing & state:** `react-router-dom` and `@tanstack/react-query` (so mutations immediately keep Dashboard, Pipeline, tables, and timelines in sync).
   - **UI & visualization libraries:** `@tanstack/react-table` for sortable/searchable tables, `recharts` for charts, `@dnd-kit/core`, `@dnd-kit/sortable`, and `@dnd-kit/utilities` for the drag-and-drop pipeline, and `lucide-react` for icons.
   - **Offline-bundled fonts:** `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, and `@fontsource/jetbrains-mono` so typography matches the brand guidelines with no internet connection required.
2. **Backend (`backend/`, `pyproject.toml` and `uv.lock` at repo root):** Python 3.12 managed by `uv`, using FastAPI, Uvicorn, Pydantic v2, and SQLAlchemy Core.
   - **Dev proxy:** Vite proxies `/api/*` requests to the local FastAPI server (`http://localhost:8000`).

## Data & Persistence

- The frontend gets its data from the backend's JSON API (`/api/*`).
- The backend stores data in a local SQLite database file (`data/accountable.db` by default), configurable via the `ACCOUNTABLE_DB_PATH` environment variable, and fills it with realistic sample data automatically when the database is new.
- All queries and schema definitions use **SQLAlchemy Core** with no raw SQL and no SQLite-specific SQL functions in business logic, keeping future migration to Supabase (for sign-in and the Postgres database) and deployment to Render clean.
- SQLite enables `PRAGMA foreign_keys=ON` on connection setup, while cascade/unlink deletions and board position updates run inside explicit backend transactions.
- Calendar dates (`close_date`, `follow_up_date`) are stored as date-only values (`YYYY-MM-DD`) without timezone shifts and evaluated against the user's local calendar date.

## Commands

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` (and `e2e/`) as npm workspaces. Multi-process orchestration uses cross-platform Node tooling (such as `concurrently`) and `uv run` with no POSIX-only shell syntax, so they work identically on Mac, Linux, and Windows:

- `npm run dev` starts the FastAPI backend and the Vite frontend together
- `npm test` runs all tests sequentially and fails if any suite fails
- `npm run seed` resets the database to the sample data (`uv run python -m backend.seed --reset`)

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

## Testing

1. Unit and component tests for the frontend, using Vitest (and React Testing Library)
2. Unit and API integration tests for the backend, using `pytest`
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the backend and frontend themselves, so `npm test` needs nothing else running.

All tests point `ACCOUNTABLE_DB_PATH` to an isolated temporary database of their own, so running them never changes user data.
