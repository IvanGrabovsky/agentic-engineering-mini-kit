---
status: Draft
owner: "maintainer"
reviewers: ["Tech Lead", "Security Lead"]
updated_at: "2026-12-24"
feature_size: "S"
---

# Spec — session-index

> **Glossary:** [CONTEXT](../../../CONTEXT.md)
> **Reference module / docs / channels used:** [idea brief](../../idea-brief.md), [architecture map](../../architecture-map.md), [roadmap](../../roadmap.md)

## 1. Context

Розробник працює з одним або кількома coding-агентами та накопичує десятки сесій у різних проєктах, але дисковий індекс дає переважно UUID-файли й метадані без зрозумілого зведення. Перша сторінка має відповісти на практичні питання: що відбувалося за обраний період, де йшли моделі й токени, які проєкти були активними та яку сесію варто відкрити.

Потреба стала актуальною після накопичення сесій за кілька тижнів: пошук вручну й відсутність зведення приховують активність і використання токенів, а лише технічні назви файлової системи ускладнюють повернення до роботи.

Committed approach: зробити головну сторінку дашбордом за обраний період із ключовими числами, графіками активності й токенів, розрізом за проєктами і моделями та довідковим списком недавніх сесій. Базовий період — 30 днів; власні назви, які задає розробник, та інші джерела поза поточним scope не входять у фічу.

Джерела: `docs/idea-brief.md` §§1–7 та `docs/roadmap.md` крок 1 задають очікувану поведінку. Поточна система вже обмежує читання службовими метаданими й лише локальною теки; це поширює існуючу модель без зміни джерела сесій.

Decision override: недавні сесії цього кроку показуються обмеженим блоком до 20 записів; довгий перелік і повʼязане сортування лишаються поза поточним scope. Rationale: власник підтвердив цей ліміт як відповідний до UX головної сторінки.

Decision override: у цьому кроці показуються лише згенеровані назви з журналу, з fallback на ID, а не власні мітки розробника; також показується використання токенів, не грошова оцінка. Rationale: власник підтвердив journal-only назви й token-only метрики; мітки та оцінка вартості лишаються поза поточним scope.

## 2. Goals

- За один перегляд головної сторінки розробник розуміє обсяг роботи й використання токенів за обраний період.
- Розробник знаходить активні проєкти та релевантні недавні сесії без перегляду файлових імен.
- Зведення й перелік залишаються читабельними й точними при порожніх, неповних або непроєктованих даних.

## 3. Non-goals

- Показ тексту розмов, повідомлень агентів або результатів інструментів — це порушує приватну межу й не входить у крок.
- Запис у домашню теку coding-агента — власні позначки й кеш дашборду не зберігаються поруч із сеансами.
- Сторінки окремої сесії або проєкту — цей крок лише посиланняє до них і не змінює їхню поведінку.
- Автентифікація, багатокористувацький доступ або мережевий доступ — дашборд залишається локальним для розробника.
- Грошова оцінка витрат — цей крок показує використання токенів, а грошові оцінки належать наступному кроку огляду.

## 4. User stories

### US-01: Review activity summary

**As a** розробник
**I want** побачити ключові показники роботи за обраний період
**So that** я розумію активність і обсяг використання без читання файлів сесій

### US-02: Compare project activity

**As a** розробник
**I want** порівняти проєкти за активністю та використанням токенів за період
**So that** я бачу, де зосереджувалася робота й скільки токенів вона використала

### US-03: Explore models

**As a** розробник
**I want** побачити розподіл роботи між моделями
**So that** я розумію, яка модель використала більшість токенів

### US-04: Find recent session

**As a** розробник
**I want** знайти недавню сесію за назвою, пошуковим текстом або проєктом
**So that** я швидко повертаюсь до потрібної роботи

### US-05: Switch dashboard theme

**As a** розробник
**I want** вибрати світлу або темну тему
**So that** сторінка зручна для мене в поточному середовищі

### US-06: Handle missing data

**As a** розробник
**I want** отримати зрозумілий порожній стан без помилкових чисел
**So that** я знаю, чи дані відсутні, чи просто поза обраним періодом

## 5. Acceptance criteria

### AC-01 (US-01) — happy path

**Given** розробник відкриває головну сторінку з доступними даними сесій
**When** він переглядає дашборд
**Then** він бачить кількість сесій, активних днів, відповідей агента та токенів за вибраний період; кожна відповідь агента рахується як один хід, активний день — це місцева календарна дата принаймні з однією відповіддю агента

### AC-02 (US-01) — happy path

**Given** розробник не вибрав жодний період
**When** головна сторінка завантажується
**Then** система показує зведення за останні 30 календарних днів, включно із сьогоднішнім, за місцевим часом машини

### AC-03 (US-01) — error

**Given** розробник вводить недопустиме значення періоду
**When** він застосовує вибір
**Then** система лишає попередній період і пояснює розробнику допустимі варіанти

### AC-04 (US-02) — authorization

**Given** розробник не може прочитати певну теку проєкту
**When** система формує таблицю проєктів
**Then** система приховує недоступний проєкт і показує розробнику кількість пропущених проєктів

### AC-05 (US-06) — domain invariant

**Given** для обраного періоду немає сесій
**When** система формує дашборд
**Then** система показує порожній стан і не показує нульові графічні ряди як наявні дані

### AC-06 (US-02) — cross-context

**Given** розробник вибрав окремий проєкт у фільтрі
**When** система оновлює всі панелі головної
**Then** усі числа, графіки, моделі та недавні сесії належать лише до вибраного проєкту

### AC-07 (US-04) — happy path

**Given** у вибраному періоді є недавні сесії
**When** розробник переглядає нижній довідковий список
**Then** він бачить до 20 сесій, відсортованих за часом зміни від найновішої, а при однаковому часі — за ID за зростанням; кожен рядок має згенеровану назву журналу або ID сесії, якщо назви немає, місцеву календарну дату та посилання на сесію

### AC-08 (US-04) — error

**Given** розробник шукає сесію за текстом
**When** система зіставляє запит із назвами журналу та шляхами проєктів
**Then** вона знаходить буквальні підрядки без урахування регістру, ніколи не шукає в тексті розмов і показує зрозумілий порожній результат без помилок даних, якщо збігів немає

### AC-09 (US-05) — happy path

**Given** розробник відкриває головну сторінку в браузері
**When** він перемикає тему
**Then** вибір теми застосовується одразу й запамʼятовується для наступного відкриття

### AC-10 (US-06) — domain invariant

**Given** назва або шлях проєкту нечитабельний
**When** система показує рядок проєкту
**Then** вона не вигадує назву й показує кількість сесій окремо від інших проєктів

### AC-11 (US-03) — happy path

**Given** розробник переглядає доступні дані за обраний період
**When** система показує розподіл за моделями
**Then** розробник бачить частку загальної кількості токенів, використаних кожною моделлю, і може порівняти моделі в межах поточного фільтра

### AC-12 (US-04) — cross-context

**Given** у журналі сесії є згенерована назва
**When** розробник переглядає або шукає сесію
**Then** система показує згенеровану назву журналу й не змінює вихідний журнал сесії

### AC-13 (US-06) — domain invariant

**Given** розробник переглядає головну сторінку без сесій у вибраному періоді
**When** система визначає причину порожнього стану
**Then** вона пояснює, що немає сесій у періоді, якщо сесії з потрібними метаданими існують поза ним, або що немає читабельних сесій з потрібними метаданими, якщо таких сесій немає взагалі

### AC-14 (US-06) — domain invariant

**Given** читабельній сесії бракує метаданих, необхідних для визначення її належності до періоду або підрахунку показників дашборду
**When** система формує дашборд
**Then** вона пропускає цю сесію у списку й агрегатах та включає її в кількість пропущених сесій; відсутня назва журналу сама по собі не є причиною пропуску, бо для неї використовується ID сесії

## 6. Non-functional requirements

| Aspect | Target | Measurement |
|---|---|---|
| Initial dashboard render p95 | ≤ 250 ms on 100 sessions | synthetic fixture benchmark |
| Dashboard refresh after filter change p95 | ≤ 150 ms | browser timing on local demo |
| Session index completeness | ≥ 95% of readable fixture sessions with required metadata in the tested period are identified by the index; the 20-session display limit does not affect this measure | compare indexed sessions with all eligible fixture session files in the tested period; eligibility follows AC-14 |
| Persisted cache writes | 0 cache files and 0 writes to agent home | source and store inspection |
| Theme without flicker | 100% of loads apply saved/system theme before first painted frame | browser smoke test |

## 6.1 Security / privacy

**Data classification:** internal — дані належать локальній машині розробника і не призначені для обробки публічного сервісу.

**Personal data touched:** none — продукт не відображає тіла розмов і не додає нових полів особистих даних.

**AuthZ/AuthN impact:** no auth boundary is added; доступ обмежений локальною адресою та правами поточного користувача.

**Abuse cases:**
- Cross-project filtering: система не передає дані іншого проєкту поза вибраним фільтром.
- Data leak: назви й аналітика формуються лише зі службових полів, текст розмов не читається й не відображається.
- Unreadable source: система пропускає недоступні проєкти або показує лише їх кількість.

**Security review:** N/A with the local-only read boundary and no new authentication, authorization or network exposure.

## 7. Metrics / KPIs

- **Time to identify recent work** — baseline: manual file lookup with no dashboard, target: 80% of trials locate a session within 30 seconds within 30 days.
- **Dashboard adoption** — baseline: 0 uses per day, target: 5 local sessions per working day within 30 days.
- **Data completeness** — baseline: TBD until fixture benchmark, target: at least 95% of eligible session metadata identified by the index (not necessarily displayed in the 20-session block) within 30 days; eligibility follows AC-14 and §6.
- **No privacy regressions** — baseline: 0 conversation fields displayed, target: 0 conversation fields displayed after release.

## 8. Open questions

- [ ] Додати outcome-level dashboard assertion для AC-11: назви моделей і частки токенів у відфільтрованому UI. — owner: maintainer, due: before ship
- [ ] Додати dashboard integration assertion для AC-04: приховання недоступного проєкту й показ кількості пропущених проєктів. — owner: maintainer, due: before ship
- [ ] Чи достатньо закритого набору полів журналу з ADR-0001 для назв, дат, токенів, відповідей агента й графіків, і які поля обов'язкові для сесії? Default now: читати лише поля з ADR-0001; відсутня назва дає fallback на ID, а сесія без іншого поля, потрібного для визначення періоду чи підрахунків, пропускається за AC-14. — owner: maintainer, due: before sdd:design
- [ ] Чи потрібні періоди понад 7, 30 і 90 днів? Default now: доступні лише ці три пресети, довільний діапазон дат не підтримується. — owner: maintainer, due: before sdd:design

## Test plan

## AC coverage

| AC (spec.md §5) | Test name (intent-based) | Level | Expected outcome |
|---|---|---|---|
| AC-01 — happy path | Dashboard summary counts agent activity and tokens | unit + e2e-through-UI | The dashboard shows session count, active local calendar days, agent response count and token totals for the selected period |
| AC-02 — happy path | Default period covers the last 30 local calendar days | unit + e2e-through-UI | The dashboard defaults to 30 local calendar days including today |
| AC-03 — error | Invalid period is rejected without changing the active period | unit + e2e-through-UI | The previous period remains active and the UI explains the allowed period choices |
| AC-04 — authorization | Unreadable project is hidden and counted as skipped | integration + e2e-through-UI | The inaccessible project is absent and the dashboard states how many projects were skipped |
| AC-05 — domain invariant | Empty period renders no invented chart series | integration + component + e2e-through-UI | The dashboard shows an empty state and renders no graph series with false data |
| AC-06 — cross-context | Project filter constrains every dashboard panel | integration + e2e-through-UI | Counts, charts, models and recent sessions contain only the selected project |
| AC-07 — happy path | Recent sessions are ordered and limited with journal-title or ID fallback | unit + integration + e2e-through-UI | At most 20 sessions appear newest-first, then by ID ascending, with generated title or session ID, local date and session link |
| AC-08 — error | Literal case-insensitive search finds title or project path only | unit + integration + e2e-through-UI | Matching sessions are found from journal titles and project paths; no conversation text is read and no-match returns a clear empty result |
| AC-09 — happy path | Theme choice applies immediately and persists | component + e2e-through-UI + visual-regression | The selected theme is applied at once, remembered and applied before first paint on the next load |
| AC-10 — domain invariant | Unreadable project name or path remains unnamed without invented identity | integration + component + e2e-through-UI | The project row has no invented name and session count is kept separate |
| AC-11 — happy path | Model share displays token proportion within the active filter | unit + integration + e2e-through-UI | Each model shows its share of total tokens and can be compared within the selected period and project |
| AC-12 — cross-context | Journal-generated title is shown and source journal stays unchanged | unit + integration + e2e-through-UI | The generated journal title is displayed in list and search while the session source file is not modified |
| AC-13 — domain invariant | Empty-state explanation distinguishes period with no sessions from no readable sessions | unit + integration + component + e2e-through-UI | The UI explains that sessions exist outside the period when that is true, otherwise that no readable sessions with required metadata exist |
| AC-14 — domain invariant | Sessions missing required metadata are skipped and counted | integration + unit + e2e-through-UI | Missing required metadata excludes the session from the list and aggregates and increments the skipped-session count; missing title alone does not skip it |

## Edge cases / error paths

- AC-03 — invalid period value → expected: the previous period remains active and allowed 7-, 30- and 90-day choices are explained.
- AC-04 — unreadable project directory → expected: the project is hidden and the skipped-project count is visible.
- AC-08 — malformed or absent search text → expected: the dashboard provides a clear search result or empty state without data errors.
- AC-08 — no search match → expected: a clear empty result is shown and no conversation text is inspected.
- AC-10 — unreadable project name or path → expected: no name is invented and the session count stays separate from all named projects.
- AC-13 — no sessions in period but sessions outside it exist → expected: the empty state says there are no sessions in the selected period.
- AC-13 — no readable sessions with required metadata exist → expected: the empty state says no readable sessions with required metadata are available.
- AC-14 — session lacks metadata needed for period or aggregation → expected: the session is skipped and counted once.
- AC-14 — session lacks only its journal title → expected: the session remains eligible and uses its session ID as the fallback label.
- Dependency unavailable or session source cannot be read → expected: the dashboard keeps a partial or empty state and reports the skipped unreadable count.

## Test data

- Seed strategy: factories or fixture data matching the session metadata shapes used by the dashboard.
- Integration dependency: an ephemeral real dependency or throwaway filesystem fixture, not a mocked store.
- Cleanup boundary: per-test reset and per-suite fixture teardown for independent runs.

## NFR validation (load)

- Initial dashboard render p95 ≤ 250 ms on 100 sessions → scenario: run the 100-session synthetic fixture, assert p95 initial render ≤ 250 ms.
- Dashboard refresh after filter change p95 ≤ 150 ms → scenario: run browser timing against the local demo, assert p95 refresh ≤ 150 ms.
- Session index completeness ≥ 95% → scenario: compare indexed eligible fixture sessions against all eligible fixture files, assert completeness ≥ 95%.
- Persisted cache writes: 0 cache files and 0 writes to agent home → scenario: inspect source and store during a full render and filter refresh, assert no persisted cache writes.
- Theme without flicker: 100% of loads apply saved/system theme before first painted frame → scenario: load the local demo repeatedly, assert the saved or system theme is applied before first paint.

## CI placement

- On every PR: fast unit, integration, contract, and component suites.
- On schedule / pre-release: e2e, e2e-through-UI, visual-regression, and load suites.
