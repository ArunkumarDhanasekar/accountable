# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected, what the checks caught, and any drift between `intent.md`, `plan.md`, `docs/spec.md`, and the code.
2. For a mistake that has happened twice, add the correction to `AGENTS.md` or `docs/REVIEW.md`, or suggest a change to `docs/STANDARDS.md` for the person to make. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date — including stale test/check counts or previous-branch review sections in `docs/STATUS.md`, and any mismatch in `docs/spec.md`.
4. Verify test hygiene: ensure `npm test` / `npm run check` does not overwrite tracked files (such as screenshots in `docs/changes/`) or leave the working tree dirty.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
