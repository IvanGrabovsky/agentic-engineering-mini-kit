# Epic — session-index

> **Spec:** [spec.md](../spec.md) · **Design:** [sad.md](../sad.md) · **ADRs:** [adr/](../adr/)

## Goal

Головна сторінка має показувати розробнику ключові показники роботи за 7, 30 або 90 днів, порівнювати проєкти й моделі та знаходити до 20 недавніх сесій. Зведення будується локально з дозволених метаданих без запису в домашню теку агента.

## Scope

- **In:** session metadata scan and in-memory index, period/project filtering, activity and token aggregates, recent-session search, SSR dashboard, theme, partial/empty states.
- **Out:** conversation text, separate session/project pages, authentication, cache writes, custom labels, and cost estimates.

## Task map

```mermaid
flowchart LR
    T1[T1 Session metadata index] --> T2[T2 Period and project view model]
    T2 --> T3[T3 Summary metrics]
    T2 --> T4[T4 Project aggregation]
    T2 --> T5[T5 Model aggregation]
    T2 --> T6[T6 Recent and search results]
    T3 --> T7[T7 Dashboard route]
    T4 --> T7
    T5 --> T7
    T6 --> T7
    T7 --> T8[T8 Dashboard controls and state UI]
    T7 --> T9[T9 Data panels UI]
    T8 --> T10[T10 Cross-cutting verification]
    T9 --> T10
```

## Tasks

See [tracker.md](./tracker.md) for status. Machine contract: [tasks.json](../tasks.json).

| # | Task | Layer | Blocked by | DoD (short) |
|---|---|---|---|---|
| T1 | Build the session metadata index | infra | — | Synthetic fixtures are indexed, unreadable records are skipped, and no agent-home write occurs |
| T2 | Build period and project view model | app | T1 | 7/30/90-day filtering and project filtering preserve only eligible sessions |
| T3 | Build summary metrics | app | T2 | Session, active-day, turn, and token totals match fixture facts |
| T4 | Build project aggregation | domain | T2 | Project rows, unreadable counts, filtering, and project ranking are correct |
| T5 | Build model aggregation | domain | T2 | Model token shares sum to the filtered token total |
| T6 | Build recent-session and search slices | app | T2 | Recent rows are capped/sorted and search is literal case-insensitive |
| T7 | Wire dashboard route | ports | T3, T4, T5, T6 | GET `/` passes validated query state and complete view model to SSR |
| T8 | Render dashboard controls and states | ui | T7 | Period/project controls, invalid-period Note, empty and partial states render |
| T9 | Render dashboard data panels | ui | T7 | Summary, project, model, and recent-session panels use the design-system primitives |
| T10 | Verify privacy, performance, and AC coverage | tests | T8, T9 | All dashboard tests and 100-session benchmarks pass; no conversation fields are read or rendered |

## Risks / Hard rules

- Read only approved metadata; never read or display conversation text and never write cache/session files.
- Keep Express SSR and the existing CSP; all query/data values inserted into HTML are escaped.
- Bind period and project consistently to every dashboard panel.
