# Tracker — session-index

> Status of every task in the epic. `implement` updates **Status** and **Step** after every subagent it runs.

| # | Task | Layer | Owner | Estimate | Blocked by | Status | Step |
|---|---|---|---|---|---|---|---|
| T1 | Build the session metadata index | infra | Maintainer | M | — | done | COMMIT |
| T2 | Build period and project view model | app | Maintainer | M | T1 | done | COMMIT |
| T3 | Build summary metrics | app | Maintainer | S | T2 | done | COMMIT |
| T4 | Build project aggregation | domain | Maintainer | M | T2 | done | COMMIT |
| T5 | Build model aggregation | domain | Maintainer | S | T2 | done | COMMIT |
| T6 | Build recent-session and search slices | app | Maintainer | M | T2 | done | COMMIT |
| T7 | Wire the dashboard route | ports | Maintainer | S | T3, T4, T5, T6 | done | COMMIT |
| T8 | Render dashboard controls and states | ui | Maintainer | M | T7 | done | COMMIT |
| T9 | Render dashboard data panels | ui | Maintainer | M | T7 | done | COMMIT |
| T10 | Verify privacy, performance, and AC coverage | tests | Maintainer | M | T8, T9 | done | COMMIT |

**Total:** 10 tasks, ~5 person-days.
