# Demo filming protocol — On-Call Memory

The video is 20% of the score and it is **assembled last, directed from day one**.
A beat that can't be filmed is a feature that isn't finished.

## Rule

At the end of every phase, record **one unscripted take, 30–60s**, of the thing that
just started working. No intro, no talking, no editing. Name it `raw-P<n>-<what>.mp4`
and drop it in `~/Videos/oncall-raw/`. These are B-roll and proof; most will be cut.

Total raw footage by submission time: ~5 minutes. Final cut: **2:40–2:55**.

## Beats (from SPEC §9)

| Time | Shot | Must be visible |
|---|---|---|
| 0:00 | The pain | A Jira search over ONE realistic project (~40–60 issues, 6–8 people, ~18 months) returning many near-identical issues; every one has an owner and none says who fixed it |
| 0:14 | **Card 1 — what it is** | `On-Call Memory` over one line: "A Forge app that reads the Jira history you already have." 8 s, dark, type only |
| 0:22 | The panel | Issue opened, panel loads "Ask these three" — a name, a claim, a date |
| 0:42 | The receipt | Click one person → the exact issue that proves it |
| 1:07 | The radar | New ticket created → comment arrives with the previous fix |
| 1:45 | The agent | Rovo chat: "who should I ask about PROJ-123" → it calls our tool and cites keys |
| 2:10 | Outside Atlassian | Terminal: same question from Claude Code / Cursor / any MCP client — **show the admin toggle first** (one cut, 3s), never say "zero config" |
| 2:28 | **Card 2 — verified, not claimed** | `53/53 tests` · `10 of 10 top-3` · `0 of 3 false positives` — 8 s, same card style |
| 2:36 | The line | "Read-only except one comment. One admin toggle. Install link in the description." |

## Shot continuity

The 0:00 pain shot and the 0:22 panel shot must be **the same project**. Five seeded
tickets in one shot and the same five in the next reads as staged. Seed once, film both
from that one project.

## Hard constraints

- **≤ 5 min total, and judges are not required to watch beyond five minutes.** Front-load.
- **Public on YouTube.** Upload one throwaway 10s clip **unlisted** in week 4 — that
  proves the channel and the upload path work before deadline week.
- **No third-party trademarks, no copyrighted music.** Silence or a generated bed only.
- **Screen recording, 16:9, 1080p minimum.** No webcam, no PPT-style slides. **Two type cards
  only** — 0:14 and 2:28, 8 s each, same dark type as the end card. A card restates a claim the
  footage already proved; it never lists features.
- **Fix nothing while filming.** If it breaks on camera, that is the bug list for the
  next phase — film it again after the fix.

## Weekend run book (one sitting, ~2 h)

Ordered so the cheapest failure comes first. The app side is already verified and live
(v4.6.0); everything below is a human or browser action.

1. **5 min — preflight.** `node tools/demo-preflight.mjs` must print `6/6 PASS`. It checks the
   badge, the draft, the empty state, the 30-incident corpus, that no eval batch is waiting, and
   that both demo issues are still open. Red means fix it before the camera comes out.
2. **10 min — the panel, in a browser.** Log into `one-atlas-boys.atlassian.net`, open MOBL-122,
   then **View app actions** → **On-Call Memory** (it is a menu item, not a sidebar section). Three
   people, the `Single owner: …` line, and
   the **Draft the ask** button must all be there. If you want a later session to see this
   without asking you again, save the login with `browser_vault`.
3. **10 min — the MCP toggle.** Admin → Apps → Sites → one-atlas-boys → Connected apps → On-Call
   Memory → **Authorization** tab → **TOOLS** → one switch, **"Expose tools to MCP-compatible apps"**
   → `Enabled`. Then make one client connection **now**. Never debug MCP on camera.
4. **40 min — record the beats** into `~/Videos/oncall-raw/`, one file per beat, as in "The beats"
   below: pain, panel, receipt, ask, radar. The radar beat needs a ticket created **by hand** —
   a script-created ticket with a radar comment looks staged.
5. **0 min — the agent clip.** Already recorded (`raw-P5-agent.mp4` ✅). Re-recording it to show the
   badge in one take is not worth the risk.
6. **30 min — cut and upload.** 2:40–2:55, 16:9 1080p, public on YouTube, title + description written.
7. **15 min — Devpost.** Paste from `docs/devpost.md`, fill its two `TBD`s (video URL, access path),
   and flip the repo from private to public — the checklist there carries both.

**One decision is still yours:** a Forge *development* install cannot be installed by a judge from a
link, so "ask for access and I will add you" only works if you watch the submission comments during
judging. The alternatives are inviting a named judge account to the demo site, or accepting that the
video and the repo carry the demo. Pick one before you hit submit — see `docs/devpost.md` → Try it.

## Film-day run sheet (2026-11-05)

Record the beats as **separate files**, one per beat, in `~/Videos/oncall-raw/`. Separate takes
make the cut trivial and let one bad beat be redone without losing the rest.

### Before the camera rolls

1. `oncall-eval` fixtures out of the way: there are none right now, and if a fresh eval left a
   batch, delete it (`project = MOBL AND labels = oncall-eval`) — MOBL-122/127 no longer carry the
   label, so they cannot be swept by mistake.
2. **Panel**: open MOBL-122, then **View app actions** (the button on the row above **Activity**)
   → **On-Call Memory**. The panel renders above Activity with a `DEV` badge; it must show three
   people with labelled receipts, the `Single owner: …` line and the **Draft the ask** button.
   *Jira does not embed app panels in the right column: until someone clicks that menu item the
   app's resolver never runs and no log line appears. If the card is missing after clicking, that
   is a bug to fix before filming, not a filming problem.*
3. **Agent**: Rovo chat → **Change agent** → search `On-Call` → **On-Call Memory**; dismiss the
   "Try Rovo on your phone" promo card (it covers the answer).
4. **MCP**: admin toggle ON — Atlassian Admin → Apps → Sites → one-atlas-boys → Connected apps →
   On-Call Memory → **Authorization** → **TOOLS** → the single switch **"Expose tools to MCP-compatible
   apps"** showing `Enabled` — and one successful client connection **tested before recording** —
   never debug the MCP beat on camera.
5. Browser: 1920×1080 (or 2560×1440), zoom 100 %, notifications off, bookmark bar hidden,
   one tab only.

### The beats

| Beat | File | Do exactly this | Must be on screen |
|---|---|---|---|
| 0:00 pain | `raw-P6-pain.mp4` ✅ | **Recorded 2026-12-13.** `project = MOBL AND status = Done ORDER BY created DESC` → List view, 33 results. **The Assignee and Reporter columns are populated** — so the shot never says "no names"; the VO carries the real gap (an owner, not a solver) | 33 near-identical titles in four families (disk full, expired token, checkout, bad deploy), one slow scroll, no menu flicker |
| 0:14 card 1 | — | Not recorded. Built in the edit: title + one line, 8 s, dark | *A Forge app that reads the Jira history you already have.* |
| 0:22 panel | `raw-P6-panel-receipt.mp4` ✅ | **Recorded 2026-12-13** (one continuous take with 0:42 — see below). Use **0:00–0:23.6**: collapsed bar → panel **••• → Expand** → three names. `Hide from all work items` in that menu is admin-only, don't touch it | Three names, each with `resolved: KEY (NN%)` receipts — the judge's own confidence per matched ticket — then the `Single owner: …` line |
| 0:42 receipt | `raw-P6-panel-receipt.mp4` ✅ | Same file, **0:23.6–0:41.2**: click **MOBL-74 (95%)** on the top person, land, and **do not scroll** — the panel on MOBL-74 is collapsed so title, Assignee and the fix comment share one frame | The issue that proves it: summary `Had to roll back this morning's build, checkout was broken`, `Assignee Cassi Owens`, and Teemu Kuosmanen's fix comment — all three together. Verified in the cut |
| 0:57 ask (after P6a) | `raw-P6-ask.mp4` ✅ | **Recorded 2026-12-13** in the same take as 0:00 — cut 14.2–39.4 s of that file. Panel opens on MOBL-122, **Draft the ask** clicked, draft appears with a `Copied` button | Verified in the cut: `Hi Teemu Kuosmanen: MOBL-122 ("We rolled the release back, checkout was broken") looks like MOBL-74, which you closed on …` — person, query key, receipt key and the fix, ready to send |
| 1:07 radar | `raw-P6-radar.mp4` ✅ | **Recorded 2026-12-13** as MOBL-211, created by hand: summary *"release rollout, looks like checkouts broken"*, description *"build seemed to broke the checkout path / Reverted it with rollback, investigate whats going on."*. Comment landed **10 s** after create — no waiting needed | The radar comment arriving with the previous fix, who to ask, and **the drafted message as its last line**. Verified on the live issue: 1 comment, author `On-Call Memory` |
| 1:37 empty state | `raw-P6-empty.mp4` ✅ | **Recorded 2026-12-13** from MOBL-127 (*App icon looks blurry on the iPad launcher*, `To Do`, assignee Mitch Davis). Cut 5.0–20.4 s to skip a page reload at 3 s | `No receipts: nothing resolved looks like this ticket. · low` then `Happened before` / `Nothing to cite.` / `No resolved issue in this project shares vocabulary with this ticket.` — it says what it searched **and why** it found nothing. This is the pool-0 wording; after the window deploy it becomes `Checked the 1 most recent resolved match…`, so the shot is locked to the pre-deploy app |
| 1:45 agent | `raw-P5-agent.mp4` ✅ | Already recorded | Agent name, question, cited MOBL-70/71/74 |
| 2:10 outside | `raw-P6-mcp-launch.mp4` + `raw-P6-mcp.mp4` ✅ | **Filmed 2026-12-14 as two shots** — terminal launch, then the Inspector. The 3 s admin toggle is `raw-P6-toggle.mp4` ✅ — filmed 2026-12-14: **Authorization** tab → **TOOLS** → one switch, **"Expose tools to MCP-compatible apps"**, `Enabled`. There is **one** toggle, not two. Otherwise: 3 s on the admin toggle (**Atlassian Admin → Apps → Sites → `one-atlas-boys` → Connected apps → On-Call Memory → Authorization → TOOLS**, `Enabled`), then the client. `claude` is **not installed** on the Hermes host — use **MCP Inspector** (`npx -y @modelcontextprotocol/inspector`, web UI on `127.0.0.1:6274`, use the full URL it prints including `?MCP_INSPECTOR_API_TOKEN=`). Transport **Streamable HTTP**, URL `https://mcp.atlassian.com/forge/d0c1b623-3512-4219-8760-0b15e2bd80b2`, Connect → OAuth (done **before** recording). Tool `who-knows`, argument `issueKey` = `MOBL-122` | The same answer from outside Atlassian, with the tool call visible. **Pre-flight passed 2026-12-13** (Inspector v2.13.0): 3 people, Teemu first, receipts `MOBL-74` 95 · `MOBL-71` 85 · `MOBL-191` 78 · `MOBL-70` 72, `confidence: high`, `note: "Checked the 12 most recent resolved matches in this project."` — identical to the 0:22 panel, because both paths call the same `buildCard`. **As filmed:** tool is `who-knows_development` and the Inspector header reads `integrations-service` — Atlassian exposes Forge *actions* as tools on its shared MCP infrastructure rather than one server per app, so the environment suffix is expected on a dev install. Argument `MOBL-122` is visible; the result is legible at 1920 (`conf 95` on `MOBL-74`, `confidence: high`, note `12`) |
| 2:28 card 2 | — | Not recorded. Built in the edit: three numbers, 8 s, same card | `53/53 tests` · `10 of 10 top-3` · `0 of 3 false positives` |
| 2:36 line | — | Text card or VO only | "Read-only except one comment. One admin toggle. Install link in the description." |

### Panel state before a take

The panel's presence and its collapsed flag are an **issue property**, not a user preference —
whatever is written is what every viewer sees on that issue. So a take can start from a known
frame instead of from whatever the last take left behind:

```
python3 tools/panel-state.py MOBL-122            # what is on the issue right now
python3 tools/panel-state.py MOBL-122 absent     # no panel -- the chip has something to add
python3 tools/panel-state.py MOBL-122 collapsed  # thin bar only
python3 tools/panel-state.py MOBL-122 open       # expanded
```

What each control actually does, verified:

- The blue **View app actions** chip lists app panels by their manifest `title`, so its entry reads
  **On-Call Memory**. Choosing it **adds** the panel to that issue, expanded. Choosing it again
  removes the panel. It is a membership toggle — it does **not** expand a collapsed panel.
- Expanding a collapsed panel is the panel's own **••• → Expand**, or a click on the bar.
- **Show for all work items** / **Hide from all work items** in that ••• menu are admin-only and
  set `pinnedToProject`. Never touch them on camera: they change the issue for everyone.

After each take, leave the state the way the demo should look for a judge who opens the issue later.

### Deployed 2026-12-15 — development 6.16.0

**6.16.0** is live on the development environment, carrying:

- search window 8 → 12 (`c8f36ae`)
- P7a panel defects — humanised dates, receipts grouped by issue and capped, the fix promoted, one ask action
- P7b presentation — confidence dots, kind pills, the marked top person, the verdict header strip, initials
- P7c — the draft reveal is back in normal flow, so it pushes "Happened before" down instead of covering it
- **the CSP fix (`a66962d`)** — `permissions.content.styles: ["unsafe-inline"]`

#### The CSP trap (why every earlier take shows an unstyled panel)

Custom UI is served with `style-src 'self'`, which blocks the inline `<style>` block in
`index.html`. Inside Jira the panel rendered as plain text — initials jammed against the name
(`TKTeemu Kuosmanen`), the confidence chip running into the verdict (`themhigh`), no dots, no
pills, the draft on one unwrapped line. Opened locally the same file styled correctly, because a
`file://` page has no CSP — so the render screenshots (`docs/p7a`, `docs/p7b`) showed a design
that Jira never displayed. Atlassian's documented remedy is the manifest permission above.
**Every panel beat filmed before 6.16.0 shows the unstyled panel and must be re-taken.**

Production stays on **2.11.0**.

**What the re-film shows (verified live on 6.16.0, 2026-12-15):**

- MOBL-122 verdict: `3 past fixes · 3 people who did them` with the `HIGH` chip on the right
  (the earlier guess of "5 past fixes" was a probe artefact — the judge settles on three)
- Teemu Kuosmanen — circle `TK`, `START HERE` pill: MOBL-74 (95%, filled dot) → MOBL-70 (82%) →
  MOBL-191 (78%), kinds `DIAGNOSED` / `WROTE UP`
- Ryan Lee — `RL`: MOBL-70 (82%) · MOBL-191 (78%) · `RESOLVED`; Cassi Owens — `CO`: MOBL-74 (95%)
- `Single owner: Teemu Kuosmanen holds every receipt (3 of 3).`
- note: `Checked the 13 most recent resolved matches in this project.`
- **the draft cites MOBL-74 (95%)** and quotes its fix comment — the tie-break question is
  settled, no need to hedge that beat
- MOBL-127's empty state wording changes: its pool goes 0 → 1, so instead of "No resolved issue
  in this project shares vocabulary with this ticket" it prints a "checked N" line

### app.rovo — deferred, with a date

Required from **2027-01-05** for any manifest defining `rovo:mcp` or `rovo:skill`. Held back
because the pinned Forge CLI is **15.0.0** and its manifest schema rejects the key outright:

```
app/manifest.yml 4:0  error  app should NOT have additional property 'rovo'
```

`npm run check` runs `forge lint`, so shipping it would have blocked this deploy. `app.rovo` sits
in `manifest.yml` as a comment with the exact values (tag `oncall`, the description, the three
keywords); lint emits a warning — 0 errors — that names the cutoff. Add it together with the CLI
upgrade, before 2027-01-05.

### Rules that keep it honest on camera

- The radar beat needs a **real new issue**; `ignoreSelf` means the app's own writes never fire it,
  and a radar comment that appears on a ticket created by a script looks staged.
- Do not fix, retry or edit anything mid-take. If a beat fails, stop the take, fix, start again —
  the footage is disposable, the honesty is not.
- Never say "zero config". The MCP beat exists precisely to show the one admin toggle.
- MOBL-211 (the radar take) is **not** a substitute for the 0:22 panel beat: its panel reads
  `1 past fix · 2 people who did them · medium`. The VO promises three names, and MOBL-122 is the
  ticket that delivers them — keep both takes.

## Upload copy

Title (≤100 chars) and the description below are ready to paste. **Fix the chapter times to the real
cut before publishing** — a chapter that points at the wrong beat is worse than no chapters.

**Title — 66 chars**

```
On-Call Memory — who to ask about this Jira issue (Codegeist 2026)
```

**Description**

```
Jira can tell you forty tickets look like yours. It cannot tell you who fixed them.

On-Call Memory reads what already happened in Jira — who was the assignee at resolution,
who wrote the comment explaining the fix, who moved it to Done — and names the people who
did it, each with the issue keys that prove it. Your skill matrix records what people
claim; this cites who was there when it was fixed. A name without a receipt is never
shown, and when nothing matches the panel says so and states what it searched.

Chapters
0:00 The pain — a wall of near-identical tickets and no name to ask
0:22 The panel — three people, each with labelled receipts
0:42 The receipt — the issue that proves it, fix comment included
1:07 The radar — a new ticket arrives with the previous fix already cited
1:45 The Rovo agent — the same answer inside Jira chat
2:10 Outside Atlassian — the same tools over MCP, after one admin toggle
2:36 What it writes — exactly one comment, on a newly created issue

Built with Forge: a Custom UI issue panel with a resolver, a product trigger that comments
as the app, Forge LLMs (Claude Haiku) as a judge that falls back to token ranking when the
call or the parse fails, two actions shared by a Rovo agent and two MCP tools. Scopes are
read:jira-work and write:jira-work; the only write in the code is that single comment.

Measured on the deployed path (trigger → judge → comment): ten hand-written paraphrase
pairs, the true match in the top three 10/10; three unrelated controls, 0/3 false positives.
53 tests pass locally.

Code: https://github.com/KuosmTE/oncall-memory
Demo site, access on request: https://one-atlas-boys.atlassian.net — project MOBL

Codegeist 2026 — Apps for Software Teams
```

The two cards (0:14, 2:28) get no chapter: YouTube needs ≥ 10 s between chapter marks and each
card runs 8 s, so a chapter there would make YouTube drop the whole list.

## Voice-over

Recorded in P6, after the cut exists. English, calm, one sentence per beat, no
adjectives you couldn't defend to a judge. Script lives in `docs/vo-script.md`.
The two cards are the only non-footage claims: 0:14 says what it is, 2:28 says what was measured.
