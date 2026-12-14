# P7 — Panel presentation + "Draft the ask"

Written 2026-12-14. Nothing here is built. This is the plan; fixes come after Teemu picks a lane.

---

## 0. The constraint that shapes everything

Four filmed beats show this panel: **0:22**, **0:42**, **0:57**, **1:37**. Any change to
`frontend/panel/` makes those takes stop matching the live app. The cuts stay internally
truthful (they show a state that really existed), but a judge who opens the dev site will see
something different from the video.

Two consequences:

- The deploy gate in DEMO.md already accepts that for the search-window change.
- **The empty-state beat cannot be re-filmed after the window deploy without new wording.**
  It currently prints the pool-0 branch ("No resolved issue in this project shares vocabulary
  with this ticket"). At window 12 MOBL-127 has a pool of 1, so it prints
  "Checked the 1 most recent resolved match…". Both are honest; they are not the same shot.

Timeline: intended submit 2026-12-15, hard stop 2026-12-22 12:00 PT. There is slack.

---

## 1. Defects (not enhancements — these are wrong, not plain)

### D1. Raw ISO timestamps in three places

| Where | Code | What it prints |
|---|---|---|
| Person row | `frontend/panel/src/main.js:49` | `· last resolved 2026-12-12T04:16:06.746-0500` |
| Match row | `frontend/panel/src/main.js:68` | `resolved 2026-11-04T03:35:46.262-0500` |
| The draft | `engine.js:356` | `which you closed on 2026-11-04T03:35:46.288-0500` |

In the narrow panel these wrap and clip, so the filmed panel shows fragments reading
`last resolved 2026-12-11-04` — which looks like a rendering bug, because it is one.

**Fix:** one `humanDate()` helper → `12 Dec` (with the year only when it is not this year).
Three call sites. The draft keeps a readable date, which is also better prose for something
you are about to paste to a colleague.

`XS` — one helper, three call sites, two tests (ISO → short, and a non-current year).

### D2. The top person's row is unreadable

As filmed, Teemu's row is **seven receipts on one line**:

```
Teemu Kuosmanen  diagnosed: MOBL-74 (95%) · diagnosed: MOBL-191 (78%) · wrote up: MOBL-191 (78%)
· diagnosed: MOBL-70 (72%) · wrote up: MOBL-74 (95%) · wrote up: MOBL-71 (85%) · wrote up: MOBL-70 (72%)
```

The same issue appears twice (once diagnosed, once wrote up), so the list reads as noise and
the 95% that matters is buried mid-line.

**Fix:** group by issue, not by evidence kind. One receipt per issue with its kinds folded in:

```
MOBL-74 (95%)  diagnosed · wrote up
MOBL-71 (85%)  wrote up
MOBL-191 (78%) wrote up · diagnosed
MOBL-70 (72%)  wrote up · diagnosed
```

and cap at three with `+1 more` for the rest. `engine.js` already groups evidence by person;
this is a reshape in `peopleRow` plus a small test.

`S`.

### D3. The fix is the least visible thing on screen

`fixRow` prints the summary in `.what` and puts the fix inside `.why` — grey, 12px, last. But
the fix is the whole payoff of the beat: "Rolled the release back to the previous tag within
minutes…". It is being presented as a footnote.

**Fix:** summary stays as the identifier, fix becomes the primary line (normal weight, own
row), metadata (assignee, date) drops to grey. No new data needed — `lastFix` is already on
the card.

`S`.

### D4. "Draft the ask" interrupts the people list

`main.js:108` inserts the button *after the first person's row*. The list reads: name → button
→ name → name. Its revealed `<pre>` then pushes "Happened before" below the fold, which is
why the filmed ask take ends with the draft and no "Happened before" in frame.

**Fix:** move it out of the row loop into a single action bar under the people section,
labelled with the person it addresses: **"Draft a message to Teemu"**. Reveal the draft in a
bounded block (max-height + scroll) so the rest of the panel keeps its position.

`S`.

### D5. No hierarchy at all

`.name` and `.why` differ only by weight and colour; every row looks equally important; the
first person — the one the whole feature exists to name — is formatted like the third.
Six CSS tokens, no layout opinion.

`M` (see §2).

---

## 2. Presentation — what actually helps a reader scan

Ranked by value per line of code. All of it is CSS plus a few class names; **no new data, no
new requests, no model calls.**

### E1. Confidence as a visual band (highest value)

The `(NN%)` numbers already exist per receipt. Give them a band so the eye sorts without
reading:

| Band | Rule | Treatment |
|---|---|---|
| strong | ≥ 85 | filled dot, text colour `--n900` |
| medium | 70–84 | half dot or ring, `--muted` |
| weak | < 70 | hollow dot, `--muted` |

**Never colour alone** — the `%` stays printed beside it, which is also the accessibility
answer (colour-blind safe, and it survives greyscale compression in video).

`XS`, pure CSS + one `confBand()` helper.

### E2. Kind as a pill

`resolved` / `diagnosed` / `wrote up` are already uppercase spans (`.kind`). Give them a
background and radius: they become scannable chips instead of running text. `XS`, CSS only.

### E3. The top person is marked

First `Ask these people` row gets a left accent border and slightly larger name, with a small
**"start here"** label. This is the one thing a reader most needs and currently cannot see.
`XS`.

### E4. The verdict line becomes a header strip

Today it is body text: `4 past fixes · 3 people who did them · high`. Make it the panel's
header: background `--n100`, the confidence as a chip at the right, the counts as the left
line. `XS`.

### E5. Initials avatar

A circle with the person's initials next to each name. No Jira avatar fetch (that would be an
extra API call and a permission surface for cosmetics) — pure initialised text. Makes rows
findable at a glance and costs six lines. Optional; `XS`.

### E6. Icons — recommend skipping

Beyond the avatar there is no icon that carries information the % and the kind pills do not.
A warning triangle, a lightbulb, a "best match" star: all decoration, all added vocabulary a
judge has to decode. **YAGNI.** Revisit only if someone using it asks for a specific one.

---

## 3. "Draft the ask" — what it is, and what it should become

### What it does today

`draftBlock` (`main.js:72-87`) reveals a `<pre>` containing `askDraft()`'s output, then tries
`navigator.clipboard.writeText`. `askDraft` (`engine.js:352`) is a **pure template, no model**:

> Hi Teemu Kuosmanen: MOBL-122 ("We rolled the release back, checkout was broken") looks like
> MOBL-74, which you closed on 2026-11-04T03:35:46.288-0500: "Rolled the release back to the
> previous tag within minutes…". Could you take a look?

So: **it writes the message you would otherwise write by hand** — the person, why you think
they know, the ticket that proves it, and what was actually done — and puts it on your
clipboard. It posts nothing. That is deliberate: the panel is read-only, which is what the
close of the video claims.

### What it should become

Two-stage, still opt-in:

1. **Draft a message to Teemu** (the button, moved per D4) → reveals the text with the date
   humanised.
2. Two actions under it: **Copy** (as today) and **Post to MOBL-122**.

Posting is a genuine improvement — it removes the paste step and puts the question where the
work happens. But it is a decision with real costs:

| | |
|---|---|
| **Scope** | None. `write:jira-work` is already granted for the radar comment. |
| **API** | `api.asUser().requestJira(route\`/rest/api/3/issue/${key}/comment\`, {method:'POST', body})` — comment authored by the human, not the app. |
| **@mention** | Requires an ADF `mention` node keyed by **accountId**, which the card does not carry (it has display names). Needs a `/rest/api/3/user/search` lookup — and display names are not unique, so an ambiguous match must fall back to plain text rather than ping the wrong person. |
| **Permission** | The user needs "Add comments" on that issue. Jira returns 403 otherwise; surface it verbatim, never a generic failure. |
| **Consent** | A mention sends a notification. The text must be shown in full, unchanged, immediately before posting — no silent send. |
| **Narrative** | **This breaks the filmed close**: "Read-only, apart from that one comment." A panel that can post comments makes that two write paths. Shipping it before submission makes the video inaccurate. |

**Recommendation:** yes, build it — **after** submission, with the confirm step and the
plain-text fallback. Not before, because the video is the deliverable and that claim is one of
the few the whole entry rests on.

---

## 4. Sequenced plan

**Lane A — defects only, ship before submission** (`XS`+`S`+`S`, all testable)
1. D1 `humanDate()` — 3 call sites, 2 tests
2. D2 receipts grouped by issue, capped, `+n more` — 1 test
3. D3 fix promoted in `fixRow`
4. D4 draft button moved to an action bar, bounded reveal

Result: the panel stops looking broken, and nothing about the video's claims changes.

**Lane B — presentation, needs a re-film**
5. E1–E5 (CSS + 1 helper), then **re-film 0:22+0:42 and 0:57**, and 1:37 if the window deploy
   has landed (its wording changes).

**Lane C — posting (post-submission)**
6. `postComment` resolver + ADF builder + accountId lookup + confirm UI + tests
7. Reword the close: *"Read-only, apart from a comment you choose to post."*

### Card split (kanban, lead-coder's lane)

| Card | Scope | Gate |
|---|---|---|
| P7a | D1–D4 + tests | `npm test` green, deploy to dev, hard-reload check on MOBL-122 |
| P7b | E1–E5 CSS/hierarchy | screenshots in light **and** dark theme; then re-film |
| P7c | posting | architect review first — it is a new write path |

Panel code is lead-coder's lane, not mine; these go out as cards rather than inline edits.

---

## 5. Decision needed

Which lane, and when?

- **A only, submit as filmed** — safest, ships today, video unchanged, panel still looks plain.
- **A + B, re-film 3 beats, submit ~12-18** — the panel in the video looks designed. Costs one
  re-film session and re-verification. Old cuts stay as fallback until new ones exist.
- **A + B + C** — strongest product, but the close line must change and be re-recorded.

My read: **A + B**. There is slack to the 22nd, the panel is the hero of half the video, and
D1/D2/D3 are things a judge will notice without being told to look.
