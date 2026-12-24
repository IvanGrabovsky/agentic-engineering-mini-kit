---
id: T5
title: "Build model aggregation"
layer: "domain"
deps: ["T2"]
blocks: ["T7"]
acs: ["AC-06", "AC-11"]
files_hint: ["lib/sessions/", "test/session-index.test.js"]
owner: "Maintainer"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T5 — Build model aggregation

## Place in the sequence

- **Blocked by:** T2 — Build period and project view model · **Blocks:** T7 — Wire dashboard route · **Wave:** 3.
- **Lane:** shares `lib/sessions/` with T3, T4 and T6; serialized for overlapping file writes.

## Why (user story)

> **As a** розробник
> **I want** побачити розподіл роботи між моделями
> **So that** я розумію, яка модель використала більшість токенів
>
> — `spec.md §4, US-03, verbatim` · full text: [spec.md](../spec.md)

This task calculates model shares for the active filter.

## Inlined context

> Every panel belongs only to the selected project; model totals must use the same filtered slice.
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-11

> **Given** розробник переглядає доступні дані за обраний період
> **When** система показує розподіл за моделями
> **Then** розробник бачить частку загальної кількості токенів, використаних кожною моделлю, і може порівняти моделі в межах поточного фільтра
>
> — `spec.md §5, AC-11, verbatim` · full text: [spec.md](../spec.md)

### AC-06

> **Given** розробник вибрав окремий проєкт у фільтрі
> **When** система оновлює всі панелі головної
> **Then** усі числа, графіки, моделі та недавні сесії належать лише до вибраного проєкту
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Aggregate token usage by model after period/project filtering.
- [x] Return each model's share and count.
- [x] Use the filtered token total as the share denominator.

## Edge cases

| Case | Behaviour |
|---|---|
| Model metadata is missing | Skip according to AC-14 and add the skipped-session count. |
| No tokens in the filtered slice | Return no model rows, not invented zero shares. |

## Definition of Done

- [x] Unit tests verify model totals and shares for the selected period/project.
- [x] Shares sum to the filtered token total or expose no rows for an empty slice.
