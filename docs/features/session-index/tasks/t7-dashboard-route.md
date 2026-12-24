---
id: T7
title: "Wire the dashboard route"
layer: "ports"
deps: ["T3", "T4", "T5", "T6"]
blocks: ["T8", "T9"]
acs: ["AC-06"]
files_hint: ["server.js", "test/dashboard.test.js"]
owner: "Maintainer"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T7 — Wire the dashboard route

## Place in the sequence

- **Blocked by:** T3, T4, T5, T6 · **Blocks:** T8, T9 · **Wave:** 4, HTTP integration.
- **Lane:** own lane; T7 is the only route/view-model wiring task.

## Why (user story)

> **As a** розробник
> **I want** вибрати окремий проєкт у фільтрі
> **So that** усі панелі належать до того самого вибраного контексту
>
> — `spec.md §4, US-02, abridged` · full text: [spec.md](../spec.md)

This task replaces the skeleton route with the complete dashboard view model.

## Inlined context

> Express route orchestration reads the session-index module and passes a ready view model to the HTML layer.
>
> — `sad.md §5, Internal decomposition, abridged` · full text: [sad.md](../sad.md)

> Period and project stay in GET parameters and the server renders complete HTML.
>
> — `adr/0003-render-dashboard-with-server-html.md, Decision outcome, abridged` · full text: [ADR-0003](../adr/0003-render-dashboard-with-server-html.md)

**Fallback:** insufficient or contradicted by the code → read [server.js](../../../server.js), [sad.md](../sad.md), and [ADR-0003](../adr/0003-render-dashboard-with-server-html.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-06

> **Given** розробник вибрав окремий проєкт у фільтрі
> **When** система оновлює всі панелі головної
> **Then** усі числа, графіки, моделі та недавні сесії належать лише до вибраного проєкту
>
> — `spec.md §5, AC-06, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Replace `GET /` skeleton in `server.js` with session-index view-model assembly.
- [x] Read `period`, `project`, and `q` query parameters.
- [x] Pass source/home metadata and complete view model to the dashboard view.
- [x] Preserve `/api/health` behavior.

## Edge cases

| Case | Behaviour |
|---|---|
| Invalid period | T7 validates and retains the prior/default period. |
| Unknown project | T7 passes an empty project slice to the view. |

## Definition of Done

- [x] HTTP tests verify default/filtered route output and unchanged `/api/health`.
- [x] The route applies no conversation-text fields.
