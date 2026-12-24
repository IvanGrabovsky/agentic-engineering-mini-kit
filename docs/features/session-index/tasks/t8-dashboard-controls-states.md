---
id: T8
title: "Render dashboard controls and states"
layer: "ui"
deps: ["T7"]
blocks: ["T10"]
acs: ["AC-02", "AC-03", "AC-05", "AC-09", "AC-13", "AC-14"]
files_hint: ["views/session-index.js", "public/style.css", "public/theme.js", "test/dashboard.test.js"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T8 — Render dashboard controls and states

## Place in the sequence

- **Blocked by:** T7 — Wire dashboard route · **Blocks:** T10 — Verify privacy, performance, and AC coverage · **Wave:** 5.
- **Lane:** shares dashboard output paths with T9 where overlap; UI tasks are parallel unless files overlap.

## Why (user story)

> **As a** розробник
> **I want** вибрати період і тему та зрозуміти порожній стан
> **So that** дашборд зручний і не вводить в оману без даних
>
> — `spec.md §4, US-01/US-05/US-06, abridged` · full text: [spec.md](../spec.md)

This task renders filters, validation, theme, and empty/partial states.

## Inlined context

> Reuse `layout()`, `esc()`, `empty()`, toolbar, segmented links, Note and existing theme toggle; do not add a frontend framework.
>
> — `docs/design-system.md, Component inventory, abridged` · full text: [design-system.md](../../../design-system.md)

> Theme choice is applied before first paint and stored only in browser localStorage.
>
> — `adr/0003-render-dashboard-with-server-html.md, Decision outcome, abridged` · full text: [ADR-0003](../adr/0003-render-dashboard-with-server-html.md)

**Fallback:** insufficient or contradicted by the code → read [layout.js](../../../views/layout.js), [style.css](../../../public/style.css), [theme.js](../../../public/theme.js), and [design-system.md](../../../design-system.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-03

> **Given** розробник вводить недопустиме значення періоду
> **When** він застосовує вибір
> **Then** система лишає попередній період і пояснює розробнику допустимі варіанти
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-09

> **Given** розробник відкриває головну сторінку в браузері
> **When** він перемикає тему
> **Then** вибір теми застосовується одразу й запамʼятовується для наступного відкриття
>
> — `spec.md §5, AC-09, verbatim` · full text: [spec.md](../spec.md)

### AC-13

> **Given** розробник переглядає головну сторінку без сесій у вибраному періоді
> **When** система визначає причину порожнього стану
> **Then** вона пояснює, що немає сесій у періоді, якщо сесії з потрібними метаданими існують поза ним, або що немає читабельних сесій з потрібними метаданими, якщо таких сесій немає взагалі
>
> — `spec.md §5, AC-13, verbatim` · full text: [spec.md](../spec.md)

### AC-14

> **Given** читабельній сесії бракує метаданих, необхідних для визначення її належності до періоду або підрахунку показників дашборду
> **When** система формує дашборд
> **Then** вона пропускає цю сесію у списку й агрегатах та включає її в кількість пропущених сесій
>
> — `spec.md §5, AC-14, abridged` · full text: [spec.md](../spec.md)

## Checklist

- [x] Add a period segmented-control and project/search controls to `views/session-index.js`.
- [x] Render validation Note and retain the active period.
- [x] Render `empty()` for no eligible sessions and explain whether data exists outside the period or is unreadable.
- [x] Render skipped-session/project counts without raw paths or errors.
- [x] Preserve the existing pre-paint theme behavior.

## Edge cases

| Case | Behaviour |
|---|---|
| Invalid period | Show accepted 7/30/90 choices and keep the current period. |
| No sessions | No chart series; show the AC-13 reason. |
| Theme storage unavailable | Continue system-theme behavior without a write failure. |

## Definition of Done

- [x] HTML tests cover controls, Note, empty state, theme script, and partial-count rendering.
- [x] Every value is escaped and CSP remains unchanged.
