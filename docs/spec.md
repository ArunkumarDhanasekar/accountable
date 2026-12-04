# Product & Technical Specification: Accountable

This specification is the authoritative description of **Accountable** as it stands today, covering its purpose, user-facing behavior, visual design system, data model, API contract, and testing setup. It works alongside [TECH_STACK.md](TECH_STACK.md) and the [brand guidelines](../.agents/skills/brand/SKILL.md).

---

## 1. Problem & Product Overview

### 1.1 Problem Statement
A small business keeps track of its customers and sales in spreadsheets, inboxes, and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what is in the sales pipeline, what happened last with a customer, or what needs doing next.

### 1.2 What Accountable Is Today
Accountable is a business management system: a sales CRM designed to grow into a full Business OS, including ERP. Today it is a complete, single-user sales CRM running locally on the user's own computer—a private, sharp, modern CRM that handles everyday sales essentials without spreadsheets or external cloud dependencies.

### 1.3 Target User & Environment
- **User:** One non-technical salesperson running Accountable daily on a personal laptop or desktop (macOS, Linux, or Windows).
- **Runtime:** Local web application started with `npm run dev` (requires Node.js 24/26+, Python 3.12, `uv`, and Google Chrome for E2E tests). No internet connection is required at runtime. Single-user, no login wall, light mode by default with a dark mode toggle, laptop/desktop viewports (`>= 1024px` primary, usable down to `768px`).
- **Currency & Locale:** Whole US dollars (`$`, integer values, no cents). Plain business English.
- **Persistence:** Every change is persisted immediately to a local SQLite database (`data/accountable.db` by default) and survives browser refreshes and app restarts. One command (`npm run seed`) resets the database to realistic sample data.

### 1.4 Current Non-Goals (Out of Scope)
- Authentication, multi-user accounts, permissions, or audit user attribution
- Mobile/phone-responsive layouts, or following the OS/device dark mode setting
- AI features, email/calendar/phone integrations, webhooks
- Multi-currency support or cents on deal values
- Custom reports beyond the Dashboard, tags, custom fields, configurable pipeline stages, or CSV/data import & export

---

## 2. Architectural Design Decisions

1. **Offline Fonts:** `Instrument Sans`, `Instrument Serif`, and `JetBrains Mono` are bundled locally in `frontend/` via `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, and `@fontsource/jetbrains-mono` with clean system fallbacks so offline startup renders identically without Google Fonts CDN access.
2. **Stage Color Mapping & Theme Contrast:** The brand palette defines five accents (`Sea Green`, `Marigold`, `Coral`, `Cerulean`, `Raspberry`) while the pipeline has six stages (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`). On light backgrounds, darkened foreground variants (`#048A67` for Sea Green, `#9A6B00` for Marigold) are used for small text/badges to maintain WCAG AA contrast; on dark backgrounds, lightened foreground variants are used for small text/badges to maintain the same contrast. `Raspberry` (`#EF476F`) is reserved for alerts/overdue indicators and `Lost`, and a Midnight-derived neutral slate (`#5B7782` / `#E3ECEE` in light mode; `#8CA3AC` / `#10323F` in dark mode) is used for `New`.
3. **Theme Tokens & Persistence:** All light and dark colors live in centralized CSS custom property tokens (no scattered component overrides). Light mode is the default; the user's choice is persisted in browser `localStorage` and applied before first paint so there is no light-mode flash on reload.
4. **Local Calendar Dates vs. UTC:** Expected close dates (`close_date`), follow-up due dates (`follow_up_date`), and monthly won-deal buckets are evaluated against the user's local calendar date. `close_date` and `follow_up_date` are stored as calendar dates (`YYYY-MM-DD`) without timezone offsets, and the browser passes its local date (`today=YYYY-MM-DD`) to dashboard and mutation endpoints (falling back to server local `date.today()` if omitted).
5. **Contact Deletion with Shared Activities:** Deleting a Contact keeps any linked Deals (clearing `deals.contact_id = NULL`) and deletes every activity where `activities.contact_id = contact.id` (even if `deal_id` is also set). Activities linked *only* to a Deal (`contact_id IS NULL`) remain untouched. Exact affected counts are shown in the confirmation dialog before deletion.
6. **Drag-and-Drop Ordering Persistence:** Each deal stores a numeric `board_position`. Reordering within a column or across columns uses `@dnd-kit/core` and `@dnd-kit/sortable` on the frontend and transactional re-indexing on the backend so exact vertical card order persists across refreshes and works deterministically in Playwright.
7. **Cross-Platform Tooling:** Multi-process commands (`npm run dev`, `npm test`) use cross-platform Node scripts (`concurrently`) and `uv run` with no POSIX-only shell syntax so they run identically on macOS, Linux, and Windows.
8. **Database Portability:** All database access is written in SQLAlchemy Core using portable column types and expressions (no raw SQL queries or SQLite-only SQL functions in business logic) to keep a future migration to Supabase/Postgres clean. SQLite enables `PRAGMA foreign_keys=ON` on connection setup, and cascade/unlink deletions run in explicit backend transactions.

---

## 3. Brand & Visual Design System

All UI work adheres strictly to `.agents/skills/brand/SKILL.md`.

### 3.1 Typography
| Role | Font Family | Usage |
| :--- | :--- | :--- |
| Headings & Body | `Instrument Sans` | Page titles, nav items, table headers, body copy, form inputs, buttons |
| Editorial Accent | `Instrument Serif` | Subtle accent only (e.g., compact greeting or tagline on Dashboard header); never overused |
| Numbers, Money, Dates & Codes | `JetBrains Mono` | Currency totals (`$48,500`), probabilities (`75%`), counts, timestamps, dates (`2026-11-30`) with `tabular-nums` |

### 3.2 Color Tokens (Light Mode & Dark Mode)

#### Light Mode (Default)
| Token | Hex | Foreground / Usage |
| :--- | :--- | :--- |
| Page Canvas | `#F0F4F5` | Main viewport background |
| Card / Panel Surface | `#FFFFFF` | Rounded panels (`12px`–`16px` radius), **no single-edge borders**, **no outline borders**, **no top-of-page hairline border**, soft subtle shadow or surface separation |
| Tinted Row / Well Surface | `#F6F9FA` | Table header tint, hovered rows, subtle secondary wells |
| Primary Ink | `#073B4C` (Midnight) | Headings, primary body text |
| Muted Ink | `#4D6F7A` | Secondary labels, helper copy, metadata |
| Primary Accent | `#06D6A0` (Sea Green) | Primary CTAs & positive indicators with Midnight `#073B4C` text; darkened `#048A67` for small text/icons on white |
| Secondary Accent | `#FFC145` (Marigold) | Warning/secondary series with Midnight `#073B4C` text; darkened `#9A6B00` for small text/icons on white |
| Tertiary Accent | `#F78C6B` (Coral) | Third chart series / stage highlight with Midnight `#073B4C` text |
| Information Accent | `#118AB2` (Cerulean) | Informational badges/links/fourth series with `#FFFFFF` text |
| Alert / Highlight Accent | `#EF476F` (Raspberry) | Overdue follow-ups, late open deals, destructive actions, `Lost` stage alert with `#FFFFFF` text |

#### Dark Mode
| Token | Hex | Foreground / Usage |
| :--- | :--- | :--- |
| Page Canvas | `#04232E` | Main viewport background |
| Card / Panel Surface | `#000000` | Black rounded panels (`12px`–`16px` radius), **no single-edge borders**, **no outline borders**, **no top-of-page hairline border**, surface separation against `#04232E` canvas |
| Tinted Row / Well Surface | `#0A2E3B` | Table header tint, hovered rows, subtle secondary wells |
| Primary Ink | `#CDD8DB` (Sea Mist) | Headings, primary body text |
| Muted Ink | `#8BA3AC` | Secondary labels, helper copy, metadata (WCAG AA on `#04232E` and `#000000`) |
| Primary Accent | `#06D6A0` (Sea Green) | Primary CTAs & positive indicators with Midnight `#073B4C` text; lightened (`#4BE8BE`) for small text/icons on dark surfaces |
| Secondary Accent | `#FFC145` (Marigold) | Warning/secondary series with Midnight `#073B4C` text; lightened (`#FFD470`) for small text/icons on dark surfaces |
| Tertiary Accent | `#F78C6B` (Coral) | Third chart series / stage highlight with Midnight `#073B4C` text |
| Information Accent | `#118AB2` (Cerulean) | Informational badges/links/fourth series with `#FFFFFF` text; lightened (`#52B7D8`) for small text/links on dark surfaces |
| Alert / Highlight Accent | `#EF476F` (Raspberry) | Overdue follow-ups, late open deals, destructive actions, `Lost` stage alert with `#FFFFFF` text; lightened (`#FF7596`) for small text/icons on dark surfaces |

Charts (`recharts`), dialogs/modals, and inline validation/feedback messages follow the active mode's tokens.

### 3.3 Visual Rules & Tone
- No single-edge panel borders, single-line top borders, heavy drop shadows, or gradient fills.
- Multi-series charts and side-by-side status indicators follow the brand sequence: **Sea Green -> Marigold -> Coral -> Cerulean -> Raspberry** (plus Midnight Slate `#5B7782` where a 6th distinct tone is needed).
- Copy uses plain business English, short labels, no jargon, no exclamation marks, and always displays `$` on monetary amounts.
- Validation errors appear inline beneath/beside the offending input with clear guidance. Empty lists and filtered zero-result views show friendly empty states with a direct quick-add (or clear-filter) action.

---

## 4. Functional Behavior

### 4.1 Application Shell & Navigation
- Persistent navigation (`AppShell`) with the **Accountable** brand mark and 5 primary routes:
  1. `/` — **Dashboard**
  2. `/organizations` — **Organizations** (detail: `/organizations/:id`)
  3. `/contacts` — **Contacts** (detail: `/contacts/:id`)
  4. `/deals` — **Deals** (detail: `/deals/:id`)
  5. `/pipeline` — **Pipeline**
- The active route is clearly highlighted. Entity links in tables, pipeline cards, timelines, and dashboard panels navigate directly to the corresponding detail view.
- A compact icon+label theme toggle button (Moon/Sun) sits on the right side of the top navigation bar in `AppShell`, visible on every page across every section. Clicking it switches between Light mode (default) and Dark mode and persists the choice in `localStorage`.

---

### 4.2 Dashboard (`/`)
Landing page giving an immediate snapshot of sales health and required next actions.

1. **Top KPI Summary Row (4 cards)**
   - **Open Pipeline Value:** Sum of `value_usd` across all deals where `stage NOT IN ('Won', 'Lost')`.
   - **Expected Revenue:** Sum of `value_usd * probability / 100` (summed and rounded to whole USD for display) across all open deals (`stage NOT IN ('Won', 'Lost')`).
   - **Won Revenue (Last 12 Months):** Sum of `value_usd` for `Won` deals whose `close_date` falls within the trailing 12-month window (inclusive of current month + prior 11 months) and count of won deals in that window.
   - **Open Deals:** Count of open deals, plus a Raspberry callout badge when any open deals are late (`close_date < today`).

2. **Visualizations (3 charts: Line, Bar, Pipeline Funnel)**
   - **Won Revenue by Month (Line Chart):** Trailing 12 calendar months (oldest on left -> current month on right), showing monthly won revenue in USD (`Won` deals grouped by `close_date` month, `$0` for months with none).
   - **Deals Won by Month (Bar Chart):** Same trailing 12 calendar months, showing integer count of deals marked `Won` per month.
   - **Sales Pipeline Funnel (Pipeline Visual):** Visual funnel across the progression stages (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`). Each stage displays its name, default probability, deal count, total dollar value, and expected value (`expected_value_usd`).

3. **Follow-ups Queue (Overdue & Next 7 Days)**
   - Lists all activities where `follow_up_date IS NOT NULL` and `follow_up_done = false` and `follow_up_date <= today + 7 days`.
   - Ordered by `follow_up_date ASC` (oldest overdue at top), then `id ASC`.
   - Items with `follow_up_date < today` display an **Overdue** badge (Raspberry). Items with `today <= follow_up_date <= today + 7 days` display **Due today** or **Due in N days** / date.
   - Each item shows type (`Call` / `Email` / `Note`), description, due date, linked Contact and/or Deal links, and a one-click **`Mark done`** button.
   - Clicking **`Mark done`** marks `follow_up_done = true` via the API, removes it from the dashboard queue, updates the activity on its record timelines, and displays brief confirmation/undo feedback.

4. **Recent Activity Feed**
   - Displays the latest 12 entries across all user-logged activities and automated stage-change entries (`occurred_at DESC, id DESC`).
   - Each entry shows its type badge, description (e.g., `"Moved from Proposal to Negotiation"`), linked Deal/Contact/Organization links, and timestamp.

---

### 4.3 Record Kinds & Validation Rules

#### A. Organization
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `name` | String, required, trimmed non-empty (max 200 chars) | Company name |
| `website` | String, optional | If provided, must be a valid `http://` or `https://` URL (e.g. `https://acme.com`) |
| `industry` | String, optional (max 100 chars) | Free text |
| `notes` | Text, optional | Freeform company notes |

- **Relationships:** Has many Contacts (`contacts.organization_id`) and many Deals (`deals.organization_id`).
- **Delete Behavior:** Confirmation dialog fetches and shows exact counts (`N contacts, M deals, K activities`). Confirming cascade-deletes the organization, its linked contacts, its linked deals, and all activities linked to those contacts or deals.

#### B. Contact
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `name` | String, required, trimmed non-empty (max 200 chars) | Person's full name |
| `status` | Enum: `lead` \| `qualified` \| `customer`, required | Defaults to `lead` on creation; no separate "Leads" section |
| `email` | String, optional | Valid email syntax if non-empty |
| `phone` | String, optional (max 50 chars) | Freeform phone string |
| `job_title` | String, optional (max 120 chars) | Role at company |
| `organization_id` | Integer FK -> `organizations.id`, nullable | Optional so standalone leads can exist without an organization |

- **Relationships:** Belongs optionally to an Organization; can be main contact on many Deals (`deals.contact_id`); can have many direct Activities (`activities.contact_id`).
- **Delete Behavior:** Confirmation dialog fetches and shows exact counts (`N deals will be unlinked, M activities will be deleted`). Confirming sets `deals.contact_id = NULL` on linked Deals (keeping all Deals intact), deletes all Activities where `contact_id = contact.id`, and deletes the Contact.

#### C. Deal
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `name` | String, required, trimmed non-empty (max 200 chars) | Potential sale title |
| `organization_id` | Integer FK -> `organizations.id`, required | Every deal belongs to an organization |
| `contact_id` | Integer FK -> `contacts.id`, nullable | Optional main contact |
| `stage` | Enum: `New` \| `Qualified` \| `Proposal` \| `Negotiation` \| `Won` \| `Lost`, required | Defaults to `New` (or target column when added from Pipeline) |
| `value_usd` | Integer, required, `>= 0` | Whole US dollars only (rejects decimals/negatives and values exceeding 64-bit SQLite integer bounds) |
| `probability` | Integer, required, `0` to `100` inclusive | Default by stage: `New: 10`, `Qualified: 25`, `Proposal: 50`, `Negotiation: 75`, `Won: 100`, `Lost: 0` |
| `close_date` | Date (`YYYY-MM-DD`), optional | Expected close date (while open) or actual close date (when Won/Lost) |
| `board_position` | Float/Number, managed by system | Ordering within its `stage` column on the Pipeline board |

- **Business Rules:**
  1. **Stage Default Probability & Manual Override:**
     - Creating a Deal pre-fills `probability` with the selected stage's default unless manually edited.
     - Whenever a Deal's `stage` changes (via Edit form, Detail quick selector, or Pipeline drag-and-drop), `probability` updates to the **new stage's default probability**.
     - If a user edits `probability` manually *without* changing `stage`, the custom probability is saved and preserved until the next stage change.
  2. **Auto Close Date on Won / Lost:**
     - When a Deal moves into `Won` or `Lost` (on create or update/move), if `close_date` is null/unset OR `close_date > today`, the backend automatically sets `close_date = today`. If `close_date` is already `<= today`, it is preserved.
  3. **Late / Overdue Deal Indicator:**
     - A Deal is flagged **Late / Overdue** whenever `stage NOT IN ('Won', 'Lost')` AND `close_date IS NOT NULL` AND `close_date < today`. Highlighted in both the Deals table and on its Pipeline card (Raspberry indicator).
  4. **Automatic Stage-Change Timeline Entry:**
     - Whenever a Deal's `stage` changes from `old_stage` to `new_stage`, the backend automatically inserts an Activity row with `type = 'stage_change'`, `deal_id = deal.id`, `description = "Moved from {old_stage} to {new_stage}"`, and `occurred_at = now`.
- **Delete Behavior:** Confirmation dialog fetches and shows exact count (`N activities will be deleted`). Confirming deletes all Activities linked to the Deal and deletes the Deal.

#### D. Activity
| Field | Type & Constraints | Notes |
| :--- | :--- | :--- |
| `type` | Enum: `note` \| `call` \| `email` \| `stage_change`, required | User forms allow `note`, `call`, `email`; `stage_change` is system-generated |
| `contact_id` | Integer FK -> `contacts.id`, nullable | At least one of `contact_id` or `deal_id` must be non-null |
| `deal_id` | Integer FK -> `deals.id`, nullable | At least one of `contact_id` or `deal_id` must be non-null |
| `description` | Text, required, trimmed non-empty | Summary of what happened or next step |
| `occurred_at` | ISO Datetime, required | Defaults to current timestamp on create; editable by user |
| `follow_up_date` | Date (`YYYY-MM-DD`), optional | Optional scheduled follow-up date |
| `follow_up_done` | Boolean, required, default `false` | Meaningful when `follow_up_date` is set; toggleable via one-click **Mark done** |

- **Timeline Roll-Up Rules:**
  - **Deal Timeline:** All activities where `activities.deal_id = deal.id`, ordered `occurred_at DESC, id DESC`.
  - **Contact Timeline:** All activities where `activities.contact_id = contact.id` **OR** `activities.deal_id IN (SELECT id FROM deals WHERE contact_id = contact.id)`, deduplicated by `activities.id`, ordered `occurred_at DESC, id DESC`.
  - **Organization Timeline:** All activities where `activities.contact_id IN (SELECT id FROM contacts WHERE organization_id = org.id)` **OR** `activities.deal_id IN (SELECT id FROM deals WHERE organization_id = org.id)`, deduplicated by `activities.id`, ordered `occurred_at DESC, id DESC`.
- **Editing & Deleting Activities:** User-logged activities (`note`, `call`, `email`) can be edited (type, description, occurred_at, linked contact/deal, follow_up_date, follow_up_done) and deleted (with confirmation). `follow_up_done` can be toggled in one click from the Dashboard or any timeline. System `stage_change` entries are read-only in the UI.

---

### 4.4 List Views & Detail Views

#### Organizations (`/organizations` and `/organizations/:id`)
- **Table Columns:** Name (link to detail), Industry, Website (external safe link), Contacts Count, Open Deals Count, Open Pipeline Value (`$`), Row Actions (`Edit`, `Delete`).
- **Search & Sort:** Instant search across Name, Industry, Website; click any column header to sort asc/desc.
- **Detail View (`/organizations/:id`):**
  - Header with Name, Industry, clickable Website, Notes, `Edit`, `Delete`.
  - **Contacts** panel: table of linked contacts (Name, Status badge, Job Title, Email, Phone) + quick `+ Add contact` pre-populated with this Organization.
  - **Deals** panel: table of linked deals (Name, Stage badge, Value, Probability, Close Date + late indicator) + quick `+ Add deal` pre-populated with this Organization.
  - **Rolled-up Activity Timeline:** Combined newest-first timeline showing direct contact activities and deal activities (with source chip showing which Contact/Deal it came from).

#### Contacts (`/contacts` and `/contacts/:id`)
- **Filter & Search:** Status filter tabs (`All`, `Lead`, `Qualified`, `Customer`) + search box (Name, Email, Phone, Job Title, Organization name).
- **Table Columns:** Name (link to detail), Status badge, Organization (link or "Standalone"), Job Title, Email, Phone, Row Actions (`Edit`, `Delete`).
- **Detail View (`/contacts/:id`):**
  - Header with Name, Status badge, Job Title, Email, Phone, Organization link (or "No organization"), `Edit`, `Delete`.
  - **Deals** panel: linked deals where `contact_id = contact.id` + quick `+ Add deal` (pre-fills org & main contact if contact has an org; otherwise lets user pick org).
  - **Log Activity / Follow-up** trigger (`+ Log activity`, pre-linked to this Contact and optionally selectable from their Deals).
  - **Rolled-up Activity Timeline:** Newest-first timeline combining direct Contact activities and activities from their Deals, with edit/delete and one-click `Mark done` for follow-ups.

#### Deals (`/deals` and `/deals/:id`)
- **Search & Sort:** Search by Deal Name, Organization Name, Contact Name, Stage; sortable on every column.
- **Table Columns:** Name (link to detail), Organization (link), Main Contact (link or `—`), Stage badge, Value (`$`), Probability (`%`), Expected/Actual Close Date (with Raspberry **Late** pill when open and `< today`), Row Actions (`Edit`, `Delete`).
- **Detail View (`/deals/:id`):**
  - Header with Deal Name, Stage pill + quick stage selector (triggers same probability/auto-close-date/timeline logic as drag-and-drop), Value, Probability, Weighted Expected Value, Close Date (with late warning if overdue), Organization link, Main Contact link, `Edit`, `Delete`.
  - **Log Activity / Follow-up** button (`+ Log activity`, pre-linked to this Deal and optionally its main Contact).
  - **Deal Timeline:** Newest-first stream of logged activities and `stage_change` entries, with edit/delete and `Mark done` on follow-ups.

#### Pipeline Board (`/pipeline`)
- **Top Summary Bar:**
  - **Open Pipeline:** Total USD across `New`, `Qualified`, `Proposal`, `Negotiation`.
  - **Expected Revenue:** Weighted USD across `New`, `Qualified`, `Proposal`, `Negotiation`.
  - **Open Deals:** Count of open deals.
- **Six Stage Columns (Fixed Left-to-Right):**
  1. `New` (`10%`)
  2. `Qualified` (`25%`)
  3. `Proposal` (`50%`)
  4. `Negotiation` (`75%`)
  5. `Won` (`100%`)
  6. `Lost` (`0%`)
- **Column Header & Quick-Add:**
  - Stage title + default probability pill (`10%`, etc.) + count of deals in column.
  - Column total value (`$`) and column expected revenue (`$`).
  - `+ Add deal` button inside each column header that opens the Deal modal pre-set to that column's `stage` and default `probability`.
- **Card Content:**
  - Deal name (clickable link to `/deals/:id`)
  - Organization name
  - Main contact name (if set, across both open and closed columns)
  - Value (`$XX,XXX`) and Probability (`XX%`) in `JetBrains Mono`
  - Close date (with prominent **Late** Raspberry badge if open and `close_date < today`)
- **Drag-and-Drop Mechanics:**
  - Drag a card onto any column (empty or populated) or above/below any card within the same or another column.
  - Optimistic UI update immediately recalculates column counts, column totals, and board Open Pipeline / Expected Revenue totals.
  - Backend persists `stage`, updates `board_position`, applies stage default `probability` (if stage changed), auto-sets `close_date = today` (if moving to `Won`/`Lost` and `close_date` is null or `> today`), and inserts a `stage_change` activity (if stage changed).
  - Refreshing the browser preserves exact column membership and exact vertical card order.

---

## 5. Technical Architecture

### 5.1 Repository Layout
```
accountable/
├── package.json              # Root npm workspace + dev/test/seed scripts
├── pyproject.toml            # Python 3.12 project & dependencies (managed by uv)
├── uv.lock                   # Locked Python dependencies
├── data/                     # Local runtime SQLite database (gitignored *.db)
├── backend/
│   ├── __init__.py
│   ├── main.py               # FastAPI app, lifespan auto-init/seed, API router
│   ├── db.py                 # SQLAlchemy Core engine, MetaData, table definitions
│   ├── schemas.py            # Pydantic v2 request/response models & validators
│   ├── services.py           # Business rules, cascades, timeline rollups, metrics
│   ├── seed.py               # Realistic sample dataset generator & CLI reset
│   └── tests/                # pytest unit & FastAPI TestClient suites
├── frontend/
│   ├── package.json          # Vite + React + TypeScript dependencies
│   ├── index.html
│   ├── vite.config.ts        # Vite config with /api proxy to FastAPI
│   └── src/
│       ├── main.tsx
│       ├── App.tsx           # Router & QueryClient provider
│       ├── api/              # Typed API client & query hooks
│       ├── components/       # Layout shell, modals, tables, timelines
│       ├── lib/              # Formatters, date utilities, validation, stage helpers
│       ├── pages/            # Dashboard, Organizations, Contacts, Deals, Pipeline + Detail pages
│       └── test/             # Vitest + React Testing Library specs
└── e2e/
    ├── package.json / playwright.config.ts
    └── tests/                # Real-Chrome Playwright end-to-end tests
```

### 5.2 Database Schema (SQLAlchemy Core, No Raw SQL)
All tables are defined via `sqlalchemy.Table` and `sqlalchemy.MetaData`. Database path defaults to `data/accountable.db` and is configurable via `ACCOUNTABLE_DB_PATH` (used by `pytest` and Playwright tests for isolation).

- **`organizations`**:
  - `id`: `Integer`, PK, autoincrement
  - `name`: `String(200)`, nullable=False
  - `website`: `String(500)`, nullable=True
  - `industry`: `String(100)`, nullable=True
  - `notes`: `Text`, nullable=True
  - `created_at`: `DateTime(timezone=False)`, nullable=False
  - `updated_at`: `DateTime(timezone=False)`, nullable=False

- **`contacts`**:
  - `id`: `Integer`, PK, autoincrement
  - `organization_id`: `Integer`, `ForeignKey("organizations.id")`, nullable=True
  - `name`: `String(200)`, nullable=False
  - `status`: `String(20)`, nullable=False (`lead` | `qualified` | `customer`)
  - `email`: `String(255)`, nullable=True
  - `phone`: `String(50)`, nullable=True
  - `job_title`: `String(120)`, nullable=True
  - `created_at`: `DateTime(timezone=False)`, nullable=False
  - `updated_at`: `DateTime(timezone=False)`, nullable=False

- **`deals`**:
  - `id`: `Integer`, PK, autoincrement
  - `organization_id`: `Integer`, `ForeignKey("organizations.id")`, nullable=False
  - `contact_id`: `Integer`, `ForeignKey("contacts.id")`, nullable=True
  - `name`: `String(200)`, nullable=False
  - `stage`: `String(30)`, nullable=False (`New` | `Qualified` | `Proposal` | `Negotiation` | `Won` | `Lost`)
  - `value_usd`: `Integer`, nullable=False (`>= 0`)
  - `probability`: `Integer`, nullable=False (`0..100`)
  - `close_date`: `Date`, nullable=True
  - `board_position`: `Float`, nullable=False
  - `created_at`: `DateTime(timezone=False)`, nullable=False
  - `updated_at`: `DateTime(timezone=False)`, nullable=False

- **`activities`**:
  - `id`: `Integer`, PK, autoincrement
  - `type`: `String(20)`, nullable=False (`note` | `call` | `email` | `stage_change`)
  - `contact_id`: `Integer`, `ForeignKey("contacts.id")`, nullable=True
  - `deal_id`: `Integer`, `ForeignKey("deals.id")`, nullable=True
  - `description`: `Text`, nullable=False
  - `occurred_at`: `DateTime(timezone=False)`, nullable=False
  - `follow_up_date`: `Date`, nullable=True
  - `follow_up_done`: `Boolean`, nullable=False, default=False
  - `created_at`: `DateTime(timezone=False)`, nullable=False
  - `updated_at`: `DateTime(timezone=False)`, nullable=False

### 5.3 API Contract (FastAPI JSON `/api/*`)
- **Health:** `GET /api/health` -> `{"status": "ok"}`
- **Dashboard:** `GET /api/dashboard?today=YYYY-MM-DD` -> KPI metrics, 12-month won revenue & count series, funnel stages breakdown, overdue & next-7-days follow-ups, recent activity feed.
- **Organizations:**
  - `GET /api/organizations` (summary counts & open pipeline per org)
  - `POST /api/organizations`
  - `GET /api/organizations/{id}` (org + linked contacts + linked deals + rolled-up timeline)
  - `PUT /api/organizations/{id}`
  - `GET /api/organizations/{id}/delete-impact` -> `{"contacts_count": int, "deals_count": int, "activities_count": int}`
  - `DELETE /api/organizations/{id}`
- **Contacts:**
  - `GET /api/contacts?status=...` (contact list with organization name)
  - `POST /api/contacts`
  - `GET /api/contacts/{id}` (contact + org summary + linked deals + rolled-up timeline)
  - `PUT /api/contacts/{id}`
  - `GET /api/contacts/{id}/delete-impact` -> `{"deals_unlinked_count": int, "activities_count": int}`
  - `DELETE /api/contacts/{id}`
- **Deals:**
  - `GET /api/deals` (deal list ordered for tables or `?view=board` ordered by stage & `board_position`, plus board totals)
  - `POST /api/deals` (accepts optional `target_position` or appends to end of stage)
  - `GET /api/deals/{id}` (deal + org/contact summaries + deal timeline)
  - `PUT /api/deals/{id}` (handles stage changes, manual vs. default probability, auto close date, `stage_change` log)
  - `POST /api/deals/{id}/move` (`{"stage": str, "target_index": int, "today": "YYYY-MM-DD"}` — moves across or within columns, persists `board_position`, applies stage rules, returns updated board or deal)
  - `GET /api/deals/{id}/delete-impact` -> `{"activities_count": int}`
  - `DELETE /api/deals/{id}`
- **Activities:**
  - `POST /api/activities`
  - `PUT /api/activities/{id}` (rejects editing `stage_change` entries)
  - `PATCH /api/activities/{id}/follow-up` (`{"follow_up_done": bool}`)
  - `DELETE /api/activities/{id}`

Validation errors return HTTP `422` with structured `field_errors` so the frontend maps errors straight onto inline form fields.

### 5.4 Frontend Libraries
Per [TECH_STACK.md](TECH_STACK.md):
- **Routing:** `react-router-dom`
- **Server State & Immediate Sync:** `@tanstack/react-query` (mutations invalidate `['dashboard']`, `['deals']`, `['organizations']`, `['contacts']` so Dashboard, Pipeline, Tables, and Timelines update immediately)
- **Tables:** `@tanstack/react-table`
- **Charts:** `recharts`
- **Pipeline Drag-and-Drop:** `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- **Icons:** `lucide-react`

---

## 6. Sample Data

Automatically seeded on first startup when the SQLite database file is new/empty, and reset cleanly via `npm run seed` (`uv run python -m backend.seed --reset`):
- **Organizations (6):** Diverse B2B industries with realistic websites, industries, and notes.
- **Contacts (11):** Mix of `customer`, `qualified`, and `lead` statuses, including standalone `lead` contacts with `organization_id = NULL`.
- **Deals (16):** Distributed across all 6 stages (`New`, `Qualified`, `Proposal`, `Negotiation`, `Won`, `Lost`), with `Won` and `Lost` deals spanning the trailing 6–12 months, open deals with future close dates and overdue close dates (`close_date < today`), and at least one open deal with a manually overridden probability.
- **Activities (22+):** Mix of `note`, `call`, `email`, and `stage_change` entries across contacts only, deals only, and both contact + deal, with follow-ups spanning overdue, upcoming within 7 days, further out, and completed.

---

## 7. Commands & Testing

### 7.1 Root `package.json` Scripts
- **`npm run dev`**: Starts FastAPI (`uv run uvicorn backend.main:app --port 8000`) and Vite (`npm --workspace=frontend run dev -- --port 5173`) concurrently. Auto-creates/seeds `data/accountable.db` on first start.
- **`npm run seed`**: Runs `uv run python -m backend.seed --reset` to wipe and re-populate `data/accountable.db` with sample data.
- **`npm test`**: Runs sequentially (failing fast if any suite fails):
  1. `uv run pytest` (backend unit & API integration tests using an isolated temporary SQLite DB)
  2. `npm --workspace=frontend run test` (Vitest unit/component tests)
  3. `npm --workspace=e2e run test` (Playwright Test with installed Chrome, launching an isolated backend on a test port with a temporary SQLite DB and Vite dev/preview server)

### 7.2 Automated Test Coverage
- **Backend (`pytest`):** Schema creation & idempotent seed verification; validation rules; stage probability defaults vs. manual overrides, auto close-date on `Won`/`Lost`, and `stage_change` logging; intra-column and cross-column `move` persistence; delete-impact counts and cascade/unlink execution; timeline roll-ups and Dashboard KPI/chart/follow-up calculations.
- **Frontend (`Vitest`):** Validation helpers, currency/date formatters, empty states, delete confirmation count rendering, follow-up `Mark done` interaction, table search/sort rendering.
- **End-to-End (`e2e/` Playwright with Chrome):** Dashboard rendering and `Mark done`, full Organization/Contact/Deal CRUD with inline validation, table search/sort, cascade/unlink delete confirmations, Pipeline drag-and-drop (across columns and within a column persisting across reload) and column quick-add, Deal activity roll-ups onto Contact and Organization timelines, dark mode toggle switching and persistence across reload, and zero uncaught `pageerror` or `console.error` events.

### 7.3 Real-Browser Verification Gate
Before any change is considered done, affected sections and interactive flows are exercised end-to-end in a real browser against this specification, visually inspected against the brand guidelines, and verified free of console errors.
