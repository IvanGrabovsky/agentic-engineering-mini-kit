---
id: T2
title: "Build period and project view model"
layer: "app"
deps: ["T1"]
blocks: ["T3", "T4", "T5", "T6"]
acs: ["AC-02", "AC-03", "AC-05", "AC-13", "AC-14"]
files_hint: ["lib/sessions/", "test/session-index.test.js"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T2 — Build period and project view model

## Place in the sequence

- **Blocked by:** T1 — Build the session metadata index · **Blocks:** T3, T4, T5, T6 · **Wave:** 2, shared filtering model.
- **Lane:** own lane; T2 consumes T1 and provides the common slice for parallel aggregates.

## Why (user story)

> **As a** розробник
> **I want** побачити ключові показники роботи за обраний період
> **So that** я розумію активність і обсяг використання без читання файлів сесій
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task defines the 30-day default, valid periods, project slicing, and empty-state reasons.

## Inlined context

> Committed approach: головна сторінка є дашбордом за обраний період із ключовими числами, графіками активності й токенів, розрізом за проєктами і моделями та довідковим списком недавніх сесій.
>
> — `spec.md §1, Committed approach, verbatim` · full text: [spec.md](../spec.md)

> Available periods are 7, 30 and 90 local calendar days; arbitrary date ranges are not supported.
>
> — `spec.md §8, Open questions, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md) and [sad.md](../sad.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-02

> **Given** розробник не вибрав жодний період
> **When** головна сторінка завантажується
> **Then** система показує зведення за останні 30 календарних днів, включно із сьогоднішнім, за місцевим часом машини
>
> — `spec.md §5, AC-02, verbatim` · full text: [spec.md](../spec.md)

### AC-03

> **Given** розробник вводить недопустиме значення періоду
> **When** він застосовує вибір
> **Then** система лишає попередній період і пояснює розробнику допустимі варіанти
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

### AC-05

> **Given** для обраного періоду немає сесій
> **When** система формує дашборд
> **Then** система показує порожній стан і не показує нульові графічні ряди як наявні дані
>
> — `spec.md §5, AC-05, verbatim` · full text: [spec.md](../spec.md)

### AC-13

> **Given** розробник переглядає головну сторінку без сесій у вибраному періоді
> **When** система визначає причину порожнього стану
> **Then** вона пояснює, що немає сесій у періоді, якщо сесії з потрібними метаданими існують поза ним, або що немає читабельних сесій з потрібними метаданими, якщо таких сесій немає взагалі
>
> — `spec.md §5, AC-13, verbatim` · full text: [spec.md](../spec.md)

### AC-14

> **Given** читабельній сесії бракує метаданих, необхідних для визначення її належності до періоду або підрахунку показників дашборду
> **When** система формує дашборд
> **Then** вона пропускає цю сесію у списку й агрегатах та включає її в кількість пропущених сесій; відсутня назва журналу сама по собі не є причиною пропуску, бо для неї використовується ID сесії
>
> — `spec.md §5, AC-14, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Implement 7/30/90-day preset selection using local calendar dates.
- [x] Apply project filter before every aggregate.
- [x] Preserve the previous valid period for invalid input and return a validation note.
- [x] Produce in-period, outside-period, no-readable-session, and skipped-session empty-state facts.
- [x] Exclude sessions missing eligibility or metric metadata.

## Edge cases

| Case | Behaviour |
|---|---|
| No period query | Return 30 days including today. |
| Period is not 7/30/90 | Keep the previous period and describe accepted choices. |
| No in-period sessions | Return empty-state reason AC-13. |
| Unknown project query | Return no matching data plus a clear empty result. |

## Definition of Done

- [x] Unit tests cover default, invalid, empty, outside-period, project, and skipped-session states.
- [x] The complete view model applies one consistent period/project slice.
