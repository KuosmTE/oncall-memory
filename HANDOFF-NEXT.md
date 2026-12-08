# HANDOFF — On-Call Memory, state at 2026-11-26

Read this, then `HANDOFF.md` (the long one) and `docs/week-plan.md`. Everything below was verified on
the box, not remembered.

## Where it stands

| Thing | Value |
|---|---|
| Repo | `/opt/workspace/codegeist`, branch `main`, HEAD **`18cef8e`**, working tree clean, pushed |
| Tests | **46/46**, `npm run check` clean |
| Eval (deployed build) | **10/10 top-3 · 0/3 controls** (`tools/eval-20261126.json`) |
| Development | default env, **major 6**, deployed 2026-11-26 06:05Z |
| Production | **major 2**, deployed 2026-11-26 06:07Z — this is what judges install |
| Demo site | `one-atlas-boys.atlassian.net` — development install, shows a `DEV` chip |
| Judge site | `bittisorvi.atlassian.net` — **production** install, verified 2026-11-25 |
| Developer Space | renamed to **`bittisorvi`** (console rejects dots; forms still say `bittisorvi.org`) |
| Repo visibility | **public** since 2026-11-25, history scanned for secrets first |
| Install link | live in `JUDGES.md` and `docs/devpost.md`, anonymous GET 200 |
| Preflight | `node tools/demo-preflight.mjs` → **6/6 PASS** |

## What shipped since the last handoff

- **P6a** (badge + draft) proven on a live panel, not just probe JSON.
- **Architect review round 2** (`t_94fbf920`) fixed: the dead receipt links (`router.open`), joint-ownership badge misfire, top-3 coverage union, note scope for free-text searches, MCP demo question.
- **Drafted ask inside the radar comment** — `cardAsk(card)` is the single builder for panel and comment.
- **Dark-mode surfaces** (`--ds-surface` etc.) and **clickable issue keys** in the radar comment (`adfInline`).
- **P6b (Teamwork Graph load) parked** on branch `feat/twg-workload` — it works (probe: `edges=4`, `errors=0`) but every assigned item in the corpus is Done, so it rendered `0 open items`. `main` carries no graph scopes.

## The five things a fresh session must not get wrong

1. **The panel is not a sidebar section.** It opens from **View app actions → On-Call Memory**, and only then does the resolver run. Every "panel is proven" claim before 2026-11-24 was probe JSON.
2. **Do not re-save the Distribution page.** Each save regenerates the install signature and kills the link inside the submission.
3. **`tools/demo-preflight.mjs` needs the `.env` on this box.** It is in `/opt/workspace/codegeist/.env` (chmod 600, gitignored). Teemu's laptop has no Jira token and should not get one; run the preflight here.
4. **The probe and the live panel disagree by design.** The probe takes the token-ranking fallback (5 of 5), the live panel runs the LLM judge (3 of 3). Quote whichever path you are showing.
5. **`forge deploy list` prints major versions only.** Do not read "2" as an old build; check dates.

## What is left

All of it is human/browser work. No code tasks are open.

1. **Film** the beats in `DEMO.md` (~45 min). Script to read: `docs/vo-script.md` (297 words, one idea per line).
2. **Upload** to YouTube, public. Title/description/chapters in `DEMO.md` → *Upload copy*.
3. **Submit** on Devpost from `docs/devpost.md`: category **Apps for Software Teams**, bonuses **Best Agents + Best app with Atlassian MCP**, Access field = the install link, testing instructions = `JUDGES.md`.
4. Hard stop **2026-12-22 12:00 pm PT (22:00 EET)**. Intended submit date: **2026-12-15**.

## Useful commands (only these)

```bash
cd /opt/workspace/codegeist && set -a && . ./.env && set +a
node tools/demo-preflight.mjs                 # 6/6 = the demo state is intact
node tools/panel-probe.mjs MOBL-122           # the panel's real resolver JSON
cd app && npm test                            # 46 tests, no network
npm run check                                 # test + forge lint
npm run forge:deploy -- -e production         # builds the panel first; never bare `forge deploy`
cd app && npx --yes @forge/cli@15 install list # which site runs which environment
python3 tools/eval-recall.py                  # 10/10 · 0/3, DELETES every oncall-eval issue first
```

## Facts worth not rediscovering

- MOBL-122 = the demo question, MOBL-127 = the honest-empty control. **Neither carries the `oncall-eval` label** — an eval run would delete them.
- 27 seeded incidents carry `oncall-seed`.
- `/opt/workspace/tmp/` holds throwaway probes: `eval-cleanup.py` (counts badge occurrences then deletes the batch), `radar-read.py <KEY>` (prints a radar comment as text), `eval-guard.py` (detaches/restores the demo issues' label).
- The parked TWG branch lives in a worktree at `/opt/workspace/tmp/cg-twg` and still contains temporary `panel diag` / `twg raw` log lines.
