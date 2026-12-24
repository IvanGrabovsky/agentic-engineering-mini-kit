---
id: T4
title: "Build project aggregation"
layer: "domain"
deps: ["T2"]
blocks: ["T7"]
acs: ["AC-04", "AC-06", "AC-10"]
files_hint: ["lib/sessions/", "test/session-index.test.js"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T4 — Build project aggregation

## Place in the sequence

- **Blocked by:** T2 — Build period and project view model · **Blocks:** T7 — Wire dashboard route · **Wave:** 3.
- **Lane:** shares `lib/sessions/` with T3, T5 and T6; serialization prevents overlapping writes.

## Why (user story)

> **As a** розробник
> **I want** порівняти проєкти за активністю та використанням токенів за період
> **So that** я бачу, де зосереджувалася робота й скільки токенів вона використала
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

This task creates ranked project rows and unreadable-project counts.

## Inlined context

> Project ID is the encoded project-directory path; unreadable names or paths must not invent a label.
>
> — `sad.md §8, ID strategy, abridged` · full text: [sad.md](../sad.md)

> The project filter is applied once to every panel; it must not reveal data outside the selected project.
>
> — `spec.md §5, AC-06, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md) and [sad.md](../sad.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-04

> **Given** розробник не може прочитати певну теку проєкту
> **When** система формує таблицю проєктів
> **Then** система приховує недоступний проєкт і показує розробнику кількість пропущених проєктів
>
> — `spec.md §5, AC-04, verbatim` · full text: [spec.md](../spec.md)

### AC-06

> **Given** розробник вибрав окремий проєкт у фільтрі
> **When** система оновлює всі панелі головної
> **Then** усі числа, графіки, моделі та недавні сесії належать лише до вибраного проєкту
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

### AC-10

> **Given** назва або шлях проєкту нечитабельний
> **When** система показує рядок проєкту
> **Then** вона не вигадує назву й показує кількість сесій окремо від інших проєктів
>
> — `spec.md §5, AC-10, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Aggregate session count and token count per project.
- [x] Rank projects for the fixed project-mark slots.
- [x] Emit unreadable project count without exposing a guessed name.
- [x] Apply project ID filtering to project rows and all downstream views.

## Edge cases

| Case | Behaviour |
|---|---|
| Project directory cannot be read | Hide the project and increment skipped-project count. |
| Project name/path is unreadable | Render no invented name and keep session count. |
| Project filter selects one project | Exclude every session from other projects. |

## Definition of Done

- [x] Unit tests cover project totals, rank, unreadable paths, and cross-panel filtering.
- [x] Project aggregation exposes no raw unreadable filesystem error or conversation text.
