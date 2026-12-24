status: Draft
owner: "Architect / Tech Lead"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-24"
feature_size: "S"
target_surfaces: [backend-service, web-frontend]
---

# Software Architecture Document — session-index

## 1. Introduction and goals

**Intent.** Головна сторінка дає розробнику єдине локальне зведення про сесії coding-агентів за обраний період: активність, проєкти, моделі, пошук і недавні сесії без читання тіл розмов.

**Top-3 quality goals (1-liners; full scenarios in §10):**

1. Читабельність і повнота індексованих метаданих за обраний період.
2. Швидке локальне формування зведення та оновлення фільтрів.
3. Приватність: жодних тіл розмов і жодних записів у домашню теку агента.

**Stakeholders.**

| Role | Interest | Sign-off owner? |
|---|---|---|
| розробник | Перегляд активності, пошук сесій і порівняння проєктів/моделей | No |
| Tech Lead | SAD approval | Yes |

## 2. Constraints

**Technical.**
- Node.js >=22, ESM.
- Express 5.
- Джерело даних — локальна файлова система `CLAUDE_HOME/projects/`; без БД і кеш-файлів.
- Синхронний файловий доступ через `node:fs`; SSR через server-side template strings.

**Organisational.**
- Крок має залишитися окремо від сторінок сесії й проєкту.
- Кількість одночасних агентів конвеєра — послідовно; worktree не потрібен для одного агента.

**Conventions.**
- Репозиторійні правила: `AGENTS.md`, `.claude/rules/javascript.md`, `.claude/rules/views.md`, `.claude/rules/tests.md`.
- Named exports; класів немає; помилки створюються через `throw new Error("...")`.
- Дані з сесій та шляхи перед вставкою в HTML проходять через `esc()`.
- Тестові процеси використовують `test/helpers.js` і синтетичне `CLAUDE_HOME`.

**Regulatory / external.**
- Дані локальні та внутрішні; мережа обмежена `127.0.0.1`.
- Текст розмов, повідомлення агентів і результати інструментів не читаються й не відображаються.

## 3. Context and scope

Система показує розробнику локальне зведення про його coding-сесії за 7, 30 або 90 днів. Вона читає метадані сесій з Claude Code, агрегує активність і токени, звужує всі панелі одним фільтром проєкту і лишає джерело сесій незмінним.

**Brownfield.** Поточна карта занадто стара для поточного HEAD; локальний scan підтвердив Express SSR, адаптер Claude та локальний файловий datastore.

**External systems (in / out):**

| Actor or system | Type | Interaction |
|---|---|---|
| розробник | Person | Відкриває дашборд, перемикає період і проєкт, шукає сесію |
| Claude Code filesystem | System (internal) | Надає JSONL-файли та метадані під `CLAUDE_HOME/projects/` |

**C4 Context (L1):**

```mermaid
C4Context
    title session-index — System Context

    Person(developer, "розробник", "Переглядає роботу coding-агента")
    System(dashboard, "agent-ops-dashboard", "Агрегує метадані сесій і показує локальний дашборд")
    System_Ext(claudeHome, "CLAUDE_HOME/projects", "Локальне сховище сесій Claude Code")

    Rel(developer, dashboard, "Переглядає дашборд і застосовує фільтри", "HTTP localhost")
    Rel(dashboard, claudeHome, "Читає метадані сесій", "node:fs")
```

## 4. Solution strategy

**Top strategic choices (the seeds for ADRs):**

1. **Розділити читання метаданих і серверний рендеринг** — Express-компонент читання та агрегації віддає готові дані HTML-шару. Це зберігає локальний read-only контракт, дозволяє тестувати агрегати окремо від markup і не змішує доступ до диска з шаблоном.
2. **Рахувати індекс і агрегати в памʼяті за метаданими файлів** — один скан будує проєкти, моделі, графіки й недавні сесії без БД або дискового кешу. Повторний запит у межах поточного процесу використовує memo-ключ з шляхом, розміром і часом зміни.
3. **Тримати server-rendered HTML і параметри фільтра в URL** — браузер одразу отримує повний екранізований HTML, а період і проєкт є GET-параметрами. Це відповідає існому CSP, відсутності збірки і вимозі відсутності flicker для теми.

Each tactical decision in later sections should trace to one of these seeds. Tactical decisions that *contradict* a strategic choice are red flags — surface them in §11.

## 5. Building block view

Архітектура лишається простим layered-рішенням: HTTP route оркеструє запит, session-index модуль читає метадані й агрегує дані, а views рендерять готовий HTML. Це відповідає прямому ESM wiring поточного застосунку і не вводить БД чи клієнтський state.

**Internal decomposition:**

```
server.js
lib/
├── claude/       адаптер джерела і локального шляху
├── sessions/     сканування, індекс і агрегати
└── sources.js    реєстрація джерел
views/
└── session-index.js server-rendered dashboard UI
public/
├── style.css     токени і компоненти
└── theme.js      збереження і застосування теми
```

**C4 Container (L2):**

```mermaid
C4Container
    title session-index — Containers

    Person(developer, "розробник")

    Container_Boundary(app, "agent-ops-dashboard") {
        Container(web, "Web dashboard", "Server-rendered HTML", "Рендерить фільтри, агрегати, графіки і недавні сесії")
        Container(api, "Dashboard backend", "Node.js + Express", "Читає сесії, застосовує фільтри й повертає view model")
        Container(index, "Session index", "In-memory ESM module", "Створює і memo-ізує метадані сесій")
    }

    System_Ext(claudeHome, "CLAUDE_HOME/projects", "Локальна файлова система")

    Rel(developer, web, "Відкриває і фільтрує дашборд", "HTTP localhost")
    Rel(web, api, "Передає період і проєкт", "GET query")
    Rel(api, index, "Запитує агреговану view model")
    Rel(index, claudeHome, "Читає метадані і назви журналу", "node:fs")
```

## 6. Runtime view

**Critical flow 1: Dashboard render**

```mermaid
sequenceDiagram
    actor Developer
    participant Web as Web dashboard
    participant Backend as Dashboard backend
    participant Index as Session index
    participant Files as CLAUDE_HOME
    Developer->>Web: Open dashboard with period and project
    Web->>Backend: Request dashboard view model
    Backend->>Index: Get sessions for period and project
    Index->>Files: Read eligible session metadata
    Files-->>Index: Available metadata
    Index-->>Backend: Aggregates and recent sessions
    Backend-->>Web: Dashboard view model
    Web-->>Developer: Rendered dashboard
```

**Critical flow 2: Empty or partial data** — Файлова тека порожня або частина проєктів недоступна: Session index повертає лише читабельні записи і counted skips, Dashboard backend формує порожній або partial state, а Web dashboard показує `empty()` або кількість пропущених елементів.

## 7. Deployment view

Фіча запускається в тому самому локальному Express-процесі й не потребує нового deployment unit. Express слухає лише `127.0.0.1`; Session index живе в памʼяті процесу, а filesystem остається лише джерелом читання.

**Monitoring:**
- Initial and refresh render timings.
- Count of skipped unreadable projects and sessions.
- Cache invalidation by path, size and mtime.

**Scaling thresholds:**
- Синтетичний бюджет: 100 sessions для p95 рендеру.
- Один локальний процес без replication у поточному scope.

## 8. Crosscutting concepts

| Concept | Convention | Where defined |
|---|---|---|
| Logging | Помилки джерела не виводять stack trace або тіла розмов; показують Note і count skips | `design-system.md`, `AGENTS.md` |
| Authentication | N/A: локальний доступ обмежений адресою й правами поточного користувача | `server.js` |
| Error handling | `throw new Error("text")`; у reader `catch { continue; }` для недоступних елементів | `.claude/rules/javascript.md` |
| ID strategy | Session ID = UUID з назви JSONL-файлу; project ID = закодований шлях теки | `CONTEXT.md` |
| Internationalisation | Окреме i18n N/A: інтерфейс англійською за поточним дизайном | `docs/design-system.md` |
| Observability | Browser timing для filter refresh і synthetic benchmark для initial render | spec §6 |
| Events | N/A: feature є синхронним HTTP read side | §6 Runtime |
| Privacy | Читати лише закритий набір дозволених metadata-полів; тіла розмов не читати | ADR 0001/0002 |

## 9. Architecture decisions

| # | Title | Status | Section |
|---|---|---|---|
| 0001 | Separate dashboard backend and web UI | Accepted | §4 |
| 0002 | Build an in-memory session index | Accepted | §4 |
| 0003 | Render the dashboard with server-side HTML | Accepted | §4 |

## 10. Quality requirements

Each top-3 goal from §1 expanded into a full scenario:

**QG-1. Initial render performance**
- **When:** The dashboard opens with available session data on the 100-session fixture.
- **Then:** Initial dashboard render p95 is ≤ 250 ms on 100 sessions.
- **How verify:** Synthetic fixture benchmark.

**QG-2. Filter responsiveness**
- **When:** The developer changes period or project and the dashboard refreshes.
- **Then:** Dashboard refresh after filter change p95 is ≤ 150 ms.
- **How verify:** Browser timing on the local demo.

**QG-3. Metadata completeness**
- **When:** The index processes readable fixture sessions eligible under AC-14.
- **Then:** Session index completeness is ≥ 95% of readable fixture sessions with required metadata in the tested period are identified by the index.
- **How verify:** Compare indexed sessions with all eligible fixture session files in the tested period; the 20-session display limit does not affect this measure.

**QG-4. Read-only privacy**
- **When:** The dashboard loads or refreshes without a cache or theme command.
- **Then:** Persisted cache writes are 0 cache files and 0 writes to agent home.
- **How verify:** Source and store inspection.

**QG-5. Theme paint**
- **When:** A saved or system theme is available when the page loads.
- **Then:** Theme without flicker: 100% of loads apply saved/system theme before first painted frame.
- **How verify:** Browser smoke test.

## 11. Risks and technical debt

| Risk / debt | Severity | Mitigation | Owner |
|---|---|---|---|
| Перший скан великої домашньої теки перевищує budget p95 | Medium | Спочатку виміряти 100-session fixture; інтегрувати memo invalidation і progressive counts до tasks | Maintainer |
| Частина JSONL-файлів містить неповні або непрочитані метадані | Medium | Пропускати неелегібельні записи і рахувати skipped sessions/projects окремо за AC-04 та AC-14 | Maintainer |
| Історична stale architecture map може розходитися з поточним HEAD | Medium | Перед implementation оновити survey або перевірити diff поточних модулів | Tech Lead |

## 12. Glossary

| Term | Meaning |
|---|---|
| розробник | Людина, яка відкриває локальний дашборд зі своєї машини |
| джерело | Coding-agent, чиї сесії читає дашборд; поточно Claude Code |
| проєкт | Закодована тека проєкту в домашній теці джерела |
| сесія | Один файл `UUID.jsonl` у теці проєкту |
| індекс сесій | Локальний перелік метаданих усіх сесій для пошуку й агрегації |
| активний день | Місцева календарна дата принаймні з однією відповіддю агента |
| пропущена сесія | Читабельний файл, який не має метаданих, необхідних для періоду або показників |
