---
status: Accepted
owner: "Architect"
reviewers: ["Tech Lead"]
updated_at: "2026-12-24"
feature_size: "S"
ticket: "session-index"
---

# 0001 — Separate dashboard backend and web UI

- **Status:** Accepted
- **Date:** 2026-12-24
- **Deciders:** Architect, Tech Lead

## Context

Головна сторінка має читати метадані локального сховища, агрегувати період і рендерити responsive UI. Фіча торкається HTTP-шару, HTML-шару й логіки читання сесій.

## Decision drivers

- Початковий render p95 ≤ 250 ms on 100 sessions.
- Існуюча архітектура Express + server-rendered HTML.
- Потрібна одна узгоджена поведінка фільтра для всіх панелей.

## Considered options

1. **Separate dashboard backend and web UI** — виділити логіку читання/агрегації від HTML views.
2. **Render aggregations directly in route handlers** — зменшує модулі, але змішує HTTP і data-layer логіку.
3. **Add a client-side SPA** — окремий frontend-контракт, але суперечить поточному SSR-фундаменту.

## Decision outcome

**Chosen:** Separate dashboard backend and web UI. Це обмежує кожен контейнер чіткою відповідальністю й дозволяє тестувати агрегати незалежно від markup.

## Consequences

**Positive**
- Чіткі межі між локальним скануванням і рендерингом.
- Проєктний фільтр можна застосувати єдино в агрегації.

**Negative**
- Потрібні суміжні контракти даних між route і view.

**Neutral**
- Майбутня зміна на SPA потребуватиме окремого contract/API рішення.

## Links

- Spec: [spec.md](../spec.md)
- SAD: [sad.md](../sad.md) §4
