---
status: Accepted
owner: "Architect"
reviewers: ["Tech Lead"]
updated_at: "2026-12-24"
feature_size: "S"
ticket: "session-index"
---

# 0003 — Render the dashboard with server-side HTML

- **Status:** Accepted
- **Date:** 2026-12-24
- **Deciders:** Architect, Tech Lead

## Context

Дашборд уже має server-rendered HTML-шар і строгий CSP. Фіча вимагає миттєве застосування теми і реакцію на GET-фільтри.

## Decision drivers

- Існуваний UI foundation і відсутність frontend-збірки.
- Theme without flicker: 100% of loads apply saved/system theme before first painted frame.
- Dashboards refresh after filter change p95 ≤ 150 ms.

## Considered options

1. **Render the dashboard with server-side HTML** — повний HTML і GET-параметри фільтра.
2. **Add a SPA** — клієнтський стан і окремий JSON API, але потребує збірки і складнішого CSP.
3. **Use partial in-page JavaScript only** — не покриває повний refresh без додаткової рендеринг-логіки.

## Decision outcome

**Chosen:** Render the dashboard with server-side HTML. Вибрані параметри фільтра живуть в URL, а `public/theme.js` застосовує тему до paint.

## Consequences

**Positive**
- Повторно використовує shell, CSS-токени і component inventory.
- Без клієнтського framework-залежностей.

**Negative**
- Кожна зміна фільтра викликає повне перезавантаження сторінки.

**Neutral**
- Клієнтський JS дозволений лише окремим файлом для підказок графіка і перемикача теми.

## Links

- Spec: [spec.md](../spec.md)
- SAD: [sad.md](../sad.md) §4
