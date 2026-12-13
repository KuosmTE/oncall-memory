# Voice-over script: read it, don't perform it

Recorded after the cut. English, calm, a bit dry. One or two lines per beat, then silence while the
screen does the talking. Total speech is about 90 seconds across a 2:46 video, so most of it is quiet.

Two type cards carry the only non-footage claims: **0:14** (what it is) and **2:28** (verified, not
claimed). A card is 8 seconds, dark, type only, and its VO reads the card — nothing more.

Rules I used, worth keeping if you rewrite any line:

- Say "Jira", not "the platform". Say "tickets", not "issues" where it sounds more human.
- Numbers out loud: "ten out of ten", not "10/10".
- Never say "zero config". Say "one admin toggle".
- Don't say "AI powered". The judge is one sentence if you want it, and it's honest to leave it out.
- If a line feels long when you read it, cut it in half. Shorter always wins.
- Say the category once, at 0:14, in plain words — a judge who lands mid-video still has to know
  what this is.

## 0:00: the pain

> When something breaks, the first thing I do is search Jira.
>
> And I get this. Thirty-three tickets that all sound like mine.
>
> Every one of them has an owner. Not one of them says who fixed it, or what they actually did.
>
> So who do I ask?

## 0:14: card — what it is

> On-Call Memory is a Forge app. It reads the history Jira already has, and names the people who fixed this before.

## 0:22: the panel

> Same ticket, one click, and there are the names.
>
> Three people. Next to each one, the receipts: which ticket, what they did on it, and how sure the app is that it is the same problem.

## 0:42: the receipt

> Click one and you land on the ticket that proves it.
>
> Here's who it was assigned to, and here's the comment that says what was actually done. That's
> the whole claim. A name without a ticket is a guess, so the app doesn't print those.

## 0:57: draft the ask

> Then: draft the ask.
>
> It writes the message for me. Who I'm asking, the ticket I'm on, the ticket that proves the
> pattern, and the fix that worked. Copy it, send it. Nothing gets posted until I say so.

## 1:07: the radar

> It works the other way too. I open a new bug, and by the time I look, the comment is already
> there. The past fixes, who to ask, and the message written out.

## 1:37: the honest empty state

> And when there's nothing to cite, it says so, and tells you what it searched. No invented names.
> I'd rather it be quiet than confident.

## 1:45: the agent (existing clip)

> Same question in Rovo chat. Same names, same ticket keys.

## 2:10: outside Atlassian

> The same two tools come out over MCP, so Claude Code, Cursor, or my own agent asks that question
> from a terminal.
>
> One admin toggle first, one time per site. That part isn't magic, and I'm not going to pretend it is.

## 2:28: card — verified, not claimed

> Verified, not claimed. Fifty-three tests pass, ten out of ten true matches land in the top three, and three unrelated tickets produce zero false positives.

## 2:36: the close

> Read-only, apart from that one comment. Everything it says comes from Jira itself.
>
> Link's in the description.

## Optional: the one-sentence judge note

Use only if you want one technical line in the middle, and only after the radar beat:

> A small language model decides which old tickets are actually the same problem. If it fails, plain
> keyword ranking answers instead, so the card never goes blank.
