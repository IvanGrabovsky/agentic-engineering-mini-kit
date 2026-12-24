---
id: T6
title: "Build recent-session and search slices"
layer: "app"
deps: ["T2"]
blocks: ["T7"]
acs: ["AC-07", "AC-08", "AC-12"]
files_hint: ["lib/sessions/", "test/session-index.test.js"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T6 — Build recent-session and search slices

## Place in the sequence

- **Blocked by:** T2 — Build period and project view model · **Blocks:** T7 — Wire dashboard route · **Wave:** 3.
- **Lane:** shares `lib/sessions/` with T3-T5; serialized for overlapping file writes.

## Why (user story)

> **As a** розробник
> **I want** знайти недавню сесію за назвою, пошуковим текстом або проєктом
> **So that** я швидко повертаюсь до потрібної роботи
>
> — `spec.md §4, US-04, verbatim` · full text: [spec.md](../spec.md)

This task builds capped sorted rows and literal metadata search.

## Inlined context

> Recent sessions are limited to 20 and sorted by modification time descending, then session ID ascending for ties.
>
> — `spec.md §1, Decision override, abridged` · full text: [spec.md](../spec.md)

> Search names and project paths with literal case-insensitive substrings; never search conversation text.
>
> — `spec.md §5, AC-08, abridged` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-07

> **Given** у вибраному періоді є недавні сесії
> **When** розробник переглядає нижній довідковий список
> **Then** він бачить до 20 сесій, відсортованих за часом зміни від найновішої, а при однаковому часі — за ID за зростанням; кожен рядок має згенеровану назву журналу або ID сесії, якщо назви немає, місцеву календарну дату та посилання на сесію
>
> — `spec.md §5, AC-07, verbatim` · full text: [spec.md](../spec.md)

### AC-08

> **Given** розробник шукає сесію за текстом
> **When** система зіставляє запит із назвами журналу та шляхами проєктів
> **Then** вона знаходить буквальні підрядки без урахування регістру, ніколи не шукає в тексті розмов і показує зрозумілий порожній результат без помилок даних, якщо збігів немає
>
> — `spec.md §5, AC-08, verbatim` · full text: [spec.md](../spec.md)

### AC-12

> **Given** у журналі сесії є згенерована назва
> **When** розробник переглядає або шукає сесію
> **Then** система показує згенеровану назву журналу й не змінює вихідний журнал сесії
>
> — `spec.md §5, AC-12, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Sort eligible sessions by modification time descending and UUID ascending on ties.
- [x] Cap display rows at 20.
- [x] Add generated-title/UUID fallback and project-path search.
- [x] Match literal case-insensitive substrings only.

## Edge cases

| Case | Behaviour |
|---|---|
| Missing title | Display session UUID and do not modify the journal. |
| Search has no matches | Return an explicit empty-search slice. |
| More than 20 matches | Sort first, then return only 20 display rows. |

## Definition of Done

- [x] Unit tests verify tie sorting, 20-row cap, title fallback, and case-insensitive literal search.
- [x] Search code never imports or reads conversation fields.
