# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: **read this first** — what Accountable does and how it's built today
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: engineering standards and conventions
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: each change has its own folder with its `intent.md` and `plan.md`. Only read the current change's folder.

Update `docs/STATUS.md` when you finish a piece of work

Follow `docs/IMPROVE.md` at Deploy, after the review fixes and before the merge.

## Testing

Run all unit and end-to-end tests (backend `pytest`, frontend `vitest`, and Playwright E2E) with:

```bash
npm test
```

`npm test` chains `test:backend`, `test:frontend`, and `test:e2e` with `&&` and fails if any suite fails.

Run all checks (formatting, linting, complexity, typechecking, secret scanning, and `npm test` with >= 80% unit test coverage) with:

```bash
npm run check
```

Run the same checks without E2E tests via `npm run check:quick`, and fix formatting with `npm run format`.
