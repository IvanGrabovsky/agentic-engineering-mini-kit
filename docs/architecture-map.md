---
status: current
mode: current
updated_at: "2026-12-24"
reflects_commit: "6e8d028f16ac5c16ab7986324989b3da96c82b92"
language: "node.js >=22 (ESM, \"type\":\"module\")"
build_cmd: ""
test_cmd: "npm run verify"
lint_cmd: ""
migration_tool: ""
frontend: "server-rendered HTML; no framework"
---

# Architecture map — agent-ops-dashboard

> Поточна архітектура (що існує сьогодні), створена `survey` і читається
> `specify` / `design` / `data-model` / `implement`. Оновлення через `survey`
> після дрейфу від `reflects_commit`. Файл згенеровано; авторський
> `docs/architecture.md` відсутній, тому ця карта є поточним еталоном.

## Stack

- Мова / рантайм: Node.js >=22 ESM — `package.json:5-8`
- Фреймворки: Express 5 (`package.json:19`); тестовий рушій — вбудований `node:test`
- Збірка: відсутня; CSS і JS роздає `express.static`
- Тести: `npm run verify` → `node --test --test-concurrency=1 --test-reporter=spec "test/*.test.js"` (`package.json:16`)
- Лінтер: відсутній (`gate_lint: false`)

## C4 — система як є

```mermaid
C4Container
    title Поточні контейнери — agent-ops-dashboard
    Person(dev, "Розробник", "Відкриває дашборд у браузері на localhost")
    Container(server, "HTTP-сервер", "Node.js + Express 5", "Рендерить HTML-сторінки, віддає API /api/health, роздає статику")
    Container(views, "HTML-шар (views/)", "Server-side template strings", "layout(), esc(), empty(), icon() — весь HTML генерується тут")
    Container(sources, "Реєстр джерел (lib/sources.js)", "ESM Module", "registerSource / getSource / listSources; сейчас одне джерело")
    Container(claude, "Адаптер Claude Code (lib/claude/)", "ESM Module", "claudeHome(), projectsDir(); читає CLAUDE_HOME або ~/.claude")
    ContainerDb(disk, "Файлова система (CLAUDE_HOME)", "Локальний диск", "Сесії агента у вигляді *.jsonl файлів під projects/<encoded-path>/")
    Rel(dev, server, "HTTP GET / та /api/health")
    Rel(server, views, "Компонує HTML-рядок через layout()")
    Rel(server, sources, "listSources() для /api/health")
    Rel(server, claude, "claudeHome() для /api/health та /")
    Rel(claude, disk, "Читає метадані (шлях до теки)")
    Rel(sources, claude, "registerSource() на імпорті")
```

## Module inventory

| Модуль | Шлях | Шари | Підключено | Відповідальність |
|---|---|---|---|---|
| HTTP-сервер | `server.js` | app/ports | точка входу | маршрути Express, складання сторінок, `app.listen` |
| Реєстр джерел | `lib/sources.js` | domain | `server.js:5` | `Map` джерел у замиканні модуля; єдиний спосіб додати адаптер |
| Адаптер Claude | `lib/claude/index.js` | infra | `server.js:4` | резолвить `CLAUDE_HOME`, `projects/`; реєструє джерело `claude` |
| HTML-шар | `views/layout.js` | ports/UI | `server.js:6` | `layout()`, `esc()`, `empty()`, `icon()` — весь HTML |
| Статика | `public/` | infra | `server.js:11` | `style.css`, `theme.js`; роздає `express.static` |
| Фікстури | `fixtures/claude-home/` | test | `test/helpers.js:9` | 3 проєкти, 6 сесій (synthetic); `CLAUDE_HOME` у тестах і `demo` |
| Тести | `test/*.test.js` | test | `npm run verify` | ворота CI: dashboard, session index, performance та захищена skeleton-оболонка |
| Test helpers | `test/helpers.js` | test | кожен тест | `startServer()` на вільному порту; `CLAUDE_HOME=fixtures` |
| Oracle | `test/oracle.js` | test | окремі тести | підрахунки з диска чистим Node (без shell) |
| Scripts | `scripts/*.mjs` | infra | npm scripts | `pin-fixture-mtimes.mjs` (preverify/predemo); `demo.mjs` — ESM-модуль з named exports `startDemo()`, `demoEnvironment()`, `repoRoot`, `fixtureHome`; може бути заімпортований |
| SDD toolchain | `.agents/`, `.codex/agents/`, `.claude/rules/` | developer tooling | skills/adapters loaded by the coding agent | Пайплайн документів і агентів SDD; не є runtime-модулем дашборду і не змінює межі читання сесій |

## Conventions (cited — the rules a new feature must match)

- **Реєстрація модуля:** `registerSource()` викликається на імпорті адаптера; адаптер треба ще й імпортувати в `server.js`, інакше `listSources()` мовчки його не побачить — `lib/claude/index.js:14`, `server.js:4`
- **Error handling:** `throw new Error('text')`, без кодів і власних класів — `lib/sources.js:14`; `catch` без прив'язки до змінної — `.claude/rules/javascript.md:12`
- **IDs:** ідентифікатор сесії — UUID у назві файлу (`aaaaaaaa-1111-…`); ідентифікатор проєкту — закодований шлях у назві теки (`-Users-demo-…`)
- **Persistence / DB access:** лише `node:fs` синхронно (`readFileSync`, `readdirSync`, `lstatSync`); `node:fs/promises` у репо немає — `.claude/rules/javascript.md:10`
- **Migrations:** відсутні (немає БД)
- **Tests:** `node:test` + `node:assert/strict`; dev-залежностей нуль; `startServer()` на порту 0; підрахунки з диска — через `test/oracle.js`, не через shell — `.claude/rules/tests.md`
- **Inter-module communication:** прямий ESM-імпорт; HTTP між модулями відсутній
- **UI / styling:** server-rendered template strings; один CSS-файл `public/style.css`; токени описані в `docs/design-system.md`; inline-скрипти та зовнішні ресурси заборонені CSP — `views/layout.js:66`
- **XSS-захист:** усі значення з даних обов'язково через `esc()` перед вставкою в HTML — `.claude/rules/views.md:7`
- **Developer pipeline:** `.agents/` містить правила й навички SDD, `.codex/agents/` реєструє рольові агенти для Codex; ця інфраструктура не додає runtime-залежностей і читає `.claude/sdd.local.md` як налаштування — `.agents/rules/sdd.md:1-5`, `.codex/agents/sdd-explorer.toml:1-3`

## Datastores

| Сховище | Рушій | Доступ | Примітки |
|---|---|---|---|
| `CLAUDE_HOME/projects/` | Локальна файлова система | `lib/claude/index.js` (читання) | Ніколи не пишемо; `projectsDir()` повертає шлях; вміст JSONL поки не читається |

## Frontend / UI foundation

- **Component library / design system:** власна мінімальна система — `docs/design-system.md`
- **Design tokens:** CSS custom properties у `public/style.css`; токени описані в `docs/design-system.md`
- **Styling approach:** vanilla CSS, один файл `public/style.css`; Tailwind / CSS-modules відсутні
- **Shared primitives:** `layout()`, `empty()`, `icon()`, `esc()` — `views/layout.js`; inline SVG-спрайт іконок (12 символів: sessions, calendar, turns, tokens, model, project, chart, search, pencil, tag, sun, moon)
- **State / data-fetching:** відсутні; HTML генерується синхронно на сервері
- **Closest UI precedent:** маршрут `GET /` (`server.js:17-24`) — `layout()` + `empty()` — найближчий зразок для нової сторінки

## Where things live / closest precedents

- Нова HTTP-відповідь → `server.js`, маршрут за зразком `GET /api/health` (`server.js:13-15`) або `GET /` (`server.js:17-24`)
- Новий HTML-компонент → `views/layout.js`, за зразком `empty()` або `icon()`
- Новий адаптер джерела → `lib/<vendor>/index.js` з `registerSource()`, за зразком `lib/claude/index.js`; плюс рядок імпорту в `server.js`
- Нова сторінка → рядок body → `layout({title, body})` → `res.type('html').send(...)` (`server.js:17-23`)

## Constraints & known tech-debt

- Залежність рівно одна (`express`); нову не додаємо без рішення людини — `AGENTS.md:42`
- CSP (`default-src 'none'; style-src 'self'; script-src 'self'`) не послаблювати без окремого рішення — `views/layout.js:66`, `AGENTS.md:41`
- Дашборд лише читає `CLAUDE_HOME`; заборонено писати або змінювати файли сесій — `AGENTS.md:37`
- Вміст JSONL не читається без явної вимоги в специфікації фічі — `AGENTS.md:38`
- Текст розмов не потрапляє в репозиторій, фікстури та логи — `AGENTS.md:39`
- Коментар у `lib/sources.js:3-5` стосується відсутності змін у маршрутах і views при додаванні нового адаптера; рядок `import` самого адаптера в `server.js` залишається обов'язковим — `AGENTS.md:48`
- `claudeHome()` у `server.js:21` виводиться через `esc()` у рядку `body`, а не через параметр `home` функції `layout()`. Параметри `home` і `source` у поточному `GET /` не передаються (`server.js:17-24`), тому відповідні секції футера порожні. Це реальна розбіжність між API layout і його використанням — `views/layout.js:58-60`

## Reconciliation with the authored architecture doc

Авторський `docs/architecture.md` відсутній. `AGENTS.md` та `views/AGENTS.md` є авторськими інструкційними документами і збігаються з тим, що знайдено в коді. Дрейф не виявлено, крім примітки вище щодо `claudeHome`/`home`-параметра.

З коміту `1712a73` до `57b8d8a` runtime-код, модулі дашборду та machine-readable machine keys не змінилися. Додано developer-only SDD toolchain у `.agents/` і `.codex/agents/`; карта оновлена incremental, а не повним re-scan.
