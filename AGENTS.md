# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run all unit and end-to-end tests (backend `pytest`, frontend `vitest`, and Playwright E2E) with:

```bash
npm test
```

`npm test` chains `test:backend`, `test:frontend`, and `test:e2e` with `&&` and fails if any suite fails.
