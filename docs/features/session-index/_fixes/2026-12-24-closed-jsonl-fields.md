# Fix: closed JSONL field parsing

- **Date:** 2026-12-24
- **Finding:** security review found that full session JSONL lines were JSON-parsed, including conversation payload fields.
- **Accepted boundary:** parse only title/type/timestamp/cwd, answer id/model/usage fields.
- **RED:** existing source-level and privacy tests did not assert absence of full-line JSON parsing.
- **Fix:** added targeted JSON field extraction in `lib/sessions/index.js` and a sentinel payload regression test.
- **GREEN:** `npm run verify` passed 30/30 at commit `89104cccc52fafad30252a76e0946c1ecdc32410`.
