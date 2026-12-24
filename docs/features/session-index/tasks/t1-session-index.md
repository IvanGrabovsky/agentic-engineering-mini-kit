---
id: T1
title: "Build the session metadata index"
layer: "infra"
deps: []
blocks: ["T2"]
acs: ["AC-14"]
files_hint: ["lib/claude/index.js", "lib/sessions/", "test/session-index.test.js"]
owner: "Maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T1 — Build the session metadata index

## Place in the sequence

- **Blocked by:** none · **Blocks:** T2 — Build period and project view model · **Wave:** 1, foundation for all aggregation.
- **Lane:** own lane; T1 reads Claude fixture metadata and creates `lib/sessions/`.

## Why (user story)

> **As a** розробник
> **I want** побачити ключові показники роботи за обраний період
> **So that** я розумію активність і обсяг використання без читання файлів сесій
>
> — `spec.md §4, US-01, verbatim` · full text: [spec.md](../spec.md)

This task supplies complete eligible metadata while counting unreadable records.

## Inlined context

> The key memo-cache invalidation uses path, size and mtime; cached state stays memory-only and contains no conversation text.
>
> — `adr/0002-build-in-memory-session-index.md, Decision outcome, abridged` · full text: [ADR-0002](../adr/0002-build-in-memory-session-index.md)

> Session ID is the UUID filename; project ID is the encoded project-directory path.
>
> — `sad.md §8, ID strategy, verbatim` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read [spec.md](../spec.md), [sad.md](../sad.md), and [ADR-0002](../adr/0002-build-in-memory-session-index.md). Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-14 — domain invariant

> **Given** читабельній сесії бракує метаданих, необхідних для визначення її належності до періоду або підрахунку показників дашборду
> **When** система формує дашборд
> **Then** вона пропускає цю сесію у списку й агрегатах та включає її в кількість пропущених сесій; відсутня назва журналу сама по собі не є причиною пропуску, бо для неї використовується ID сесії
>
> — `spec.md §5, AC-14, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [x] Add a synchronous session-index module under `lib/sessions/`.
- [x] Scan only `CLAUDE_HOME/projects/` metadata and approved journal fields; derive ID from the JSONL filename.
- [x] Memoize by project/session path, size, and mtime without persistence.
- [x] Count eligible-but-skipped sessions and unreadable projects separately.
- [x] Add fixture tests for missing required metadata and missing journal title fallback.

## Edge cases

| Case | Behaviour |
|---|---|
| JSONL has missing required metadata | Skip it and increment skipped-session count. |
| Journal title is missing | Keep the session and expose its filename UUID as title fallback. |
| Project directory is unreadable | Skip the project and increment unreadable-project count. |

## Definition of Done

- [x] Unit tests verify indexing, title fallback, memo invalidation, and skipped counts.
- [x] The source scan contains no conversation-message fields or write operation.
- [x] Every Hard Rule inlined above still holds.
