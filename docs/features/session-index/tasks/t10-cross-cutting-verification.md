---
id: T10
title: "Verify privacy, performance, and AC coverage"
layer: "tests"
deps: ["T8", "T9"]
blocks: []
acs: []
files_hint: ["lib/sessions/index.js", "views/session-index.js", "public/", "test/"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T10 — Verify privacy, performance, and AC coverage

## Place in the sequence

- **Blocked by:** T8, T9 · **Blocks:** none · **Wave:** 6, final gate.
- **Lane:** final integration lane; close release-gate gaps discovered while validating acceptance criteria.

## Why (user story)

> **As a** розробник
> **I want** отримати точне й приватне зведення без помилкових чисел
> **So that** я можу довіряти дашборду й повернутись до роботи
>
> — `spec.md §4, US-01/US-06, abridged` · full text: [spec.md](../spec.md)

This task closes privacy, performance, completeness, and AC traceability gates.

The AC trace found that the dashboard omitted the required daily charts and project sparklines. This task adds those missing documented panels before closing the integrated gate.

## Inlined context

> Initial render p95 ≤ 250 ms on 100 sessions; refresh p95 ≤ 150 ms; index completeness ≥95%; persisted cache writes =0.
>
> — `spec.md §6, NFR table, abridged` · full text: [spec.md](../spec.md)

> Conversation text is never read or shown; all source data stays local and the server listens only on `127.0.0.1`.
>
> — `sad.md §2/§11, Privacy and Hard Rules, abridged` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md), [sad.md](../sad.md), and [test/helpers.js](../../../test/helpers.js). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

All AC-01 through AC-14 are the release gate for this task.

### AC-01 — AC-14

> The complete §5 acceptance criteria in [spec.md](../spec.md) define the observable outcomes for this integrated verification task.
>
> — `spec.md §5, AC-01–AC-14, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [x] Add synthetic 100-session benchmark coverage using `test/helpers.js` and `test/oracle.js`.
- [x] Assert initial and filter refresh timing targets against local measurements.
- [x] Assert no cache/session writes and no conversation fields in source or HTML.
- [x] Run `npm run verify` and fixture mtimes preverification.
- [x] Review the integrated page at desktop and at `max-width: 720px`.

## Edge cases

| Case | Behaviour |
|---|---|
| Performance sample misses the target | Diagnose index/cache work and split or optimize; do not relax the spec. |
| Fixture metadata is incomplete | Verify skip counts and completeness without inventing values. |
| Test encounters personal data source | Tests remain bound to synthetic `fixtures/claude-home/`. |

## Definition of Done

- [x] `npm run verify` passes.
- [x] Synthetic 100-session p95 render and filter refresh meet spec targets.
- [x] Source/store inspection confirms zero cache writes and no conversation text.
