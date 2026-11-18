# SDD Environment Adapter for Antigravity

- Read project settings from `.claude/sdd.local.md`.
- When an SDD skill refers to `AskUserQuestion`, use Antigravity's `ask_question` tool or interact directly in the chat.
- Execute unit and verification commands via `run_command` in standard sandbox mode (`npm run verify`).
- Strictly adhere to boundaries defined in root `AGENTS.md`.
