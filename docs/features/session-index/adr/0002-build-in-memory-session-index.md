---
status: Accepted
owner: "Architect"
reviewers: ["Tech Lead"]
updated_at: "2026-12-24"
feature_size: "S"
ticket: "session-index"
---

# 0002 — Build an in-memory session index

- **Status:** Accepted
- **Date:** 2026-12-24
- **Deciders:** Architect, Tech Lead

## Context

Дашборд має шукати і агрегувати метадані сотень локальних JSONL-файлів за період. Поточна система не має БД і забороняє диск-кеш.

## Decision drivers

- Persisted cache writes: 0 cache files and 0 writes to agent home.
- Dashboard refresh after filter change p95 ≤ 150 ms.
- Session index completeness ≥ 95% of readable fixture sessions.
- Вміст розмов не читається.

## Considered options

1. **Build an in-memory session index** — скан метаданих у памʼяті з invalidation за шляхом, розміром і mtime.
2. **Rescan every request** — простіше, але повторює дорогое читання й ускладнює refresh p95.
3. **Persist a cache in agent home** — конфліктує з read-only межою і persisted-cache NFR.

## Decision outcome

**Chosen:** Build an in-memory session index. Ключ memo-кешу включає шлях, розмір і час зміни; кеш не записується на диск і не містить текстів розмов.

## Consequences

**Positive**
- Повторні запити й зміна фільтра не повторюють повний скан.
- Нуль записів у домашню теку агента.

**Negative**
- Перший скан і invalidation-зміни можуть бути повільнішими.

**Neutral**
- Памʼять очисити при перезапуску сервера; резидентний процес без дискового стану.

## Links

- Spec: [spec.md](../spec.md)
- SAD: [sad.md](../sad.md) §4
