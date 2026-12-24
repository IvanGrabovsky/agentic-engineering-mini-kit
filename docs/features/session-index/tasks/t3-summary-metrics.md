---
id: T3
title: "Build summary metrics"
layer: "app"
deps: ["T2"]
blocks: ["T7"]
acs: ["AC-01"]
files_hint: ["lib/sessions/", "test/session-index.test.js"]
owner: "Maintainer"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T3 — Build summary metrics

## Place in the sequence

- **Blocked by:** T2 — Build period and project view model · **Blocks:** T7 — Wire dashboard route · **Wave:** 3.
- **Lane:** shares `lib/sessions/` only with the aggregate tasks T4-T6; implement serialization follows file overlap.

## Why (user story)

> **As a** розробник
> **I want** побачити ключові показники роботи за обраний період
> **So that** я розумію активність і обсяг використання без читання файлів сесій
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task calculates the dashboard's four headline totals.

## Inlined context

> An active day is a local calendar date with at least one agent answer; each agent answer counts as one turn.
>
> — `spec.md §5, AC-01, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance Criteria

### AC-01

> **Given** розробник відкриває головну сторінку з доступними даними сесій
> **When** він переглядає дашборд
> **Then** він бачить кількість сесій, активних днів, відповідей агента та токенів за вибраний період; кожна відповідь агента рахується як один хід, активний день — це місцева календарна дата принаймні з однією відповіддю агента
>
> — `spec.md §5, AC-01, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Count unique eligible sessions.
- [x] Count unique local dates containing agent answers.
- [x] Count agent answers as turns.
- [x] Sum tokens for the same filtered slice.

## Edge cases

| Case | Behaviour |
|---|---|
| Session has answers on multiple local dates | Count each date once and each answer once. |
| Metric metadata is missing | The session is excluded by T1/T2 and counted as skipped. |

## Definition of Done

- [x] Unit tests assert the four summary totals against synthetic fixture facts.
- [x] Session/turn/token totals use only the common filtered slice.
