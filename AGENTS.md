## Agent skills

### Issue tracker

Issues live in GitHub Issues for `coldaa/currency-converter`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles use matching label names: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Research run

A research run is a branch in the checkout that is open. See `.cursor/skills/research-city/SKILL.md`.

### Search Console

A weekly workflow commits Search Console snapshots to `research/search-console/`. Read the newest `.md` digest before choosing what to research or write. See `docs/search-console.md`.

### Browser checks

`.mcp.json` starts Google's Chrome DevTools MCP through `scripts/chrome-devtools-mcp.sh`. Use it for performance traces, Lighthouse audits, network and console checks against `npm run build && npm start` on port 3000. Behaviour that must not break gets a Playwright test in `e2e/`, which CI runs.
