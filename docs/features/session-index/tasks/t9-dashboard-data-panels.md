---
id: T9
title: "Render dashboard data panels"
layer: "ui"
deps: ["T7"]
blocks: ["T10"]
acs: ["AC-01", "AC-04", "AC-07", "AC-11"]
files_hint: ["views/session-index.js", "public/style.css", "test/dashboard.test.js"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T9 — Render dashboard data panels

## Place in the sequence

- **Blocked by:** T7 — Wire dashboard route · **Blocks:** T10 — Verify privacy, performance, and AC coverage · **Wave:** 5.
- **Lane:** shares `views/session-index.js` and `public/style.css` with T8; serialized through overlapping files.

## Why (user story)

> **As a** розробник
> **I want** побачити ключові показники, порівняти проєкти й моделі та знайти недавню сесію
> **So that** я розумію активність і швидко повертаюсь до роботи
>
> — `spec.md §4, US-01/US-02/US-03/US-04, abridged` · full text: [spec.md](../spec.md)

This task renders the summary, project, model, and recent-session panels.

## Inlined context

> Reuse the `layout()`, `Stat strip`, `Chart`, `Share bar`, `Data table`, `Project marks`, `Sparkline`, and `Segmented links` inventory.
>
> — `docs/design-system.md, Component inventory, abridged` · full text: [design-system.md](../../../design-system.md)

> The dashboard is responsive: one 720px breakpoint, one column below it, table rows use `data-label`.
>
> — `docs/design-system.md, Platform posture, abridged` · full text: [docs/design-system.md](../../../docs/design-system.md)

**Fallback:** insufficient or contradicted by the code → read [design-system.md](../../../docs/design-system.md), [style.css](../../../public/style.css), and [layout.js](../../../views/layout.js). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-01

> **Given** розробник відкриває головну сторінку з доступними даними сесій
> **When** він переглядає дашборд
> **Then** він бачить кількість сесій, активних днів, відповідей агента та токенів за вибраний період
>
> — `spec.md §5, AC-01, abridged` · full text: [spec.md](../spec.md)

### AC-04

> **Given** розробник не може прочитати певну теку проєкту
> **When** система формує таблицю проєктів
> **Then** система приховує недоступний проєкт і показує кількість пропущених проєктів
>
> — `spec.md §5, AC-04, abridged` · full text: [spec.md](../spec.md)

### AC-07

> **Given** у вибраному періоді є недавні сесії
> **When** розробник переглядає нижній довідковий список
> **Then** він бачить до 20 сесій, відсортованих за часом зміни від найновішої, а при однаковому часі — за ID за зростанням
>
> — `spec.md §5, AC-07, abridged` · full text: [spec.md](../spec.md)

### AC-11

> **Given** розробник переглядає доступні дані за обраний період
> **When** система показує розподіл за моделями
> **Then** розробник бачить частку загальної кількості токенів, використаних кожною моделлю
>
> — `spec.md §5, AC-11, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [x] Render the four summary numbers with existing icons and stat strip.
- [x] Render project rows, project marks, unreadable-project count, and 20-row recent table.
- [x] Render model share bar and model rows.
- [x] Escape names, paths, titles, and IDs before HTML insertion.

## Edge cases

| Case | Behaviour |
|---|---|
| No project data | Render no false chart rows and use the empty-state component. |
| Search has no matches | Render a clear no-match row/state. |
| Narrow viewport | Keep a one-column layout and labeled table cells. |

## Definition of Done

- [x] HTML tests verify all four panels and the 20-row display limit.
- [x] Data names and paths pass through `esc()` and all existing CSS tokens are reused.
