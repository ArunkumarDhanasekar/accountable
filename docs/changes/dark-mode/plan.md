# Plan: Dark Mode

## Files that change

- `frontend/index.html` — Inline pre-paint script in `<head>` reading `localStorage` (`accountable-theme`) and setting `data-theme="dark"` on `<html>` before first paint when dark mode is stored.
- `frontend/src/lib/theme.ts` *(new)* — Theme state helper (`getStoredTheme`, `applyTheme`, `toggleTheme`, React hook/context `useTheme`) managing `light` (default) and `dark`, `data-theme` attribute on `document.documentElement`, and `localStorage` persistence.
- `frontend/src/index.css` — Centralize all remaining hardcoded light-mode colors (`.btn-secondary`, `.btn-primary`, `.btn-danger`, `.input`, `.select`, `.textarea`, `.modal-panel`, `.pipeline-column`, `.followup-item--overdue`, etc.) into `:root` tokens, and define `[data-theme="dark"]` token overrides (`#04232E` canvas, `#000000` panels, `#0A2E3B` wells, `#CDD8DB` primary ink, `#8BA3AC` muted ink, lightened accent text/tints, dark shadows, and `color-scheme: dark`). Add styling for `.theme-toggle` in the sidebar.
- `frontend/src/components/AppShell.tsx` — Render the compact Moon/Sun icon+label theme toggle button in `.sidebar` so it is accessible on every page across every section.
- `frontend/src/lib/format.ts` — Replace hardcoded hex colors in `STAGE_META` with CSS custom property tokens (`var(--...)`) so `StageBadge` and `PipelinePage` follow the active theme.
- `frontend/src/components/TimelineList.tsx` — Replace hardcoded hex colors in `activityTypeMeta` with CSS custom property tokens.
- `frontend/src/pages/DashboardPage.tsx` — Replace hardcoded hex colors on the `Log activity` button, funnel bar track, and Recharts components (`CartesianGrid`, `XAxis`, `YAxis`, `Tooltip`, `Line`, `Bar` `Cell`) with CSS custom property tokens.
- `frontend/src/test/theme.test.tsx` *(new)* — Unit tests for theme helper, default light mode, `localStorage` persistence, and `AppShell` toggle behavior.
- `e2e/tests/crm.spec.ts` — Add E2E test toggling dark mode, verifying persistence across `page.reload()`, and capturing dashboard and pipeline screenshots in both modes into `docs/changes/dark-mode/`.
- `docs/changes/dark-mode/*.png` *(new)* — Light and dark mode screenshots of Dashboard and Pipeline.

## Order of work

### Phase 1: Theme foundation & pre-paint persistence
1. Add the pre-paint inline `<script>` in `frontend/index.html` to read `localStorage.getItem("accountable-theme")` and apply `data-theme="dark"` on `<html>` before CSS/React loads (defaulting to light when unset or invalid).
2. Create `frontend/src/lib/theme.ts` with `Theme` (`"light" | "dark"`), safe `localStorage` read/write helpers, `document.documentElement.dataset.theme` synchronization, and a `useTheme` hook.

### Phase 2: Centralized CSS tokens & component token migration
1. Audit and replace every hardcoded hex color in `frontend/src/index.css` with semantic `:root` CSS custom properties, preserving light mode pixel-for-pixel.
2. Add the `[data-theme="dark"]` block in `frontend/src/index.css` with all dark surface, ink, border/well, shadow, and WCAG AA accent tokens, plus `color-scheme: dark` so native controls/scrollbars match.
3. Update `STAGE_META` in `frontend/src/lib/format.ts`, `activityTypeMeta` in `frontend/src/components/TimelineList.tsx`, and the inline/Recharts styles in `frontend/src/pages/DashboardPage.tsx` to reference CSS custom properties instead of hardcoded hex values.

### Phase 3: Toggle UI in `AppShell`
1. Add the compact Moon/Sun icon+label toggle button in `frontend/src/components/AppShell.tsx` (in `.sidebar`, visible on every route) wired to `useTheme`, with clear `aria-label` / `aria-pressed` and `.theme-toggle` styling in `frontend/src/index.css`.

### Phase 4: Tests, screenshots & full verification
1. Add unit tests in `frontend/src/test/theme.test.tsx` and update existing `AppShell` / `format` test expectations if needed (e.g., if `STAGE_META` values change from hex strings to `var(--...)`).
2. Add the dark mode toggle + reload persistence E2E test to `e2e/tests/crm.spec.ts`, and capture Dashboard and Pipeline screenshots in both light and dark modes into `docs/changes/dark-mode/`.
3. Run `npm run check` and inspect all 4 screenshots in real Chrome to confirm contrast, zero console/page errors, and zero light-mode regressions.

## Risks

- **Light-mode regression from tokenizing `index.css`:** Extracting hardcoded colors from `.btn-*`, `.input`, `.modal-panel`, and `.followup-item--overdue` into `:root` variables could alter a shade if any value is mistyped. Mitigation: keep exact existing light-mode hex values in `:root` and verify visually against light-mode screenshots.
- **WCAG AA contrast on dark surfaces:** `Cerulean` (`#118AB2`), `Raspberry` (`#EF476F`), `Sea Green` (`#06D6A0`), and `Marigold` (`#FFC145`) used for small text/badges on `#000000` or `#04232E` can fail 4.5:1 contrast if not lightened, and muted ink (`#8BA3AC`) on `#0A2E3B` wells must also stay >= 4.5:1. Mitigation: verify contrast ratios of all foreground/background token pairs and adjust lightened dark-mode ink tokens as needed.
- **Recharts & SVG styling:** Recharts `Tooltip` default white background and inline SVG `stroke`/`fill` attributes do not automatically inherit CSS unless wired to CSS custom properties (`var(--...)`) or themed `contentStyle`. Mitigation: explicitly style Recharts `Tooltip`, `CartesianGrid`, `XAxis`, `YAxis`, `Line`, and `Bar` `Cell` using CSS tokens and inspect the Dashboard charts in dark mode.
- **Existing unit tests asserting hex strings:** `frontend/src/test/format.test.ts` or component tests may assert on `STAGE_META` hex values. Mitigation: check and update any unit test that inspects `STAGE_META` directly.

## Proof

### Unit tests (`npm --workspace=frontend run test` / Vitest)
- `frontend/src/test/theme.test.tsx`:
  - Defaults to `"light"` when `localStorage` is empty or contains an invalid value.
  - Toggling switches `document.documentElement.dataset.theme` between `"light"` and `"dark"` and persists `"accountable-theme"` in `localStorage`.
  - `AppShell` renders the theme toggle button with Moon/Sun icon and label across routes and updates state on click.
- Existing `frontend/src/test/*.test.ts(x)` suites continue passing with `>= 80%` coverage.

### End-to-end tests (`npm --workspace=e2e run test` / Playwright in real Chrome)
- `e2e/tests/crm.spec.ts`:
  - Verifies the app loads in light mode by default, clicks the theme toggle in `AppShell`, asserts `data-theme="dark"` and computed dark background/ink styles on the page, reloads (`page.reload()`), and asserts dark mode remains active after reload.
  - Captures Dashboard and Pipeline screenshots in both light and dark modes (`docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`) with zero `pageerror` or `console.error` events.

### Full gate
- `npm run check` passes (`check:frontend`, `check:backend`, `check:secrets`, `test:backend`, `test:frontend`, and `test:e2e`).
