// Pure logic: ranking, query text, confidence, the verdict line. No Forge, no network.
// Everything here is unit-tested; src/handlers.js only does I/O.

const STOP = new Set(
  "the a an and or of for to in on with is was were be been it this that from at as by not no you your we our when then there here".split(" ")
);

export function tokens(text) {
  return (text || "")
    .toLowerCase()
    .split(/[^a-z0-9._-]+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

/**
 * Text → the value that goes inside a quoted JQL `text ~ "…"`.
 * SECURITY: the tokenizer charset ([a-z0-9._-]) is the sanitiser — it cannot emit a
 * quote, a backslash or a JQL operator, so nothing here can close the quoted phrase.
 * Do not widen the charset; tests/engine.test.mjs holds the hostile-title table.
 *
 * The window. Eight tokens was too few: a summary that opens with filler
 * ("release rollout, looks like ...") spent the whole window before the description was
 * read, so the query never contained the ticket's own subject. Twelve reaches the
 * description's first real words without letting the OR clause run away.
 * ponytail: a fixed window is still blunt — it spends slots on filler like "looks"/"seemed".
 * Upgrade path = drop tokens that no resolved ticket in the project contains, which costs one
 * extra count query and makes the window adaptive.
 */
export function toJqlText(text, limit = 12) {
  return tokens(text).slice(0, limit).join(" ");
}

/**
 * JQL `text ~ "a b c"` is a PHRASE query — it only matches those words adjacent, which for
 * tokens pulled out of a ticket summary matches nothing. What we want is a dumb OR over the
 * tokens; rankCandidates does the real judging. Tokens are already charset-sanitised by tokens().
 */
export function jqlTextClause(words) {
  return words
    .split(" ")
    .filter(Boolean)
    .map((w) => `text ~ "${w}"`)
    .join(" OR ");
}

/**
 * Re-rank Jira search hits against the query they were searched for.
 * JQL `text ~` is a dumb OR; this decides which hits actually describe the same problem.
 * ponytail: token overlap, not embeddings. Upgrade path = Forge LLM judge on the top 5.
 */
export function rankCandidates(query, candidates, limit = 5) {
  const q = new Set(tokens(query));
  if (q.size === 0) return [];

  return candidates
    .map((c) => {
      const text = [c.summary, c.description, c.lastFix].filter(Boolean).join(" ");
      const t = new Set(tokens(text));
      let hits = 0;
      const matched = [];
      for (const w of q) if (t.has(w)) { hits++; matched.push(w); }
      const score = hits ? hits / Math.sqrt(q.size * Math.max(t.size, 1)) : 0;
      return { ...c, score: Number(score.toFixed(3)), matched };
    })
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score || String(a.key).localeCompare(String(b.key)))
    .slice(0, limit);
}

/**
 * Rank people by evidence, not by title. Every row carries its receipts.
 *
 * Three evidence kinds exist, and each one proves a different thing:
 *   resolved  — assignee on a matched resolved issue (all we could cite before)
 *   diagnosed — author of the fix comment we already fetch for lastFix
 *   wrote     — actor of the resolution transition in the issue changelog (who closed it)
 *
 * Input rows: { person, evidence: [{ kind, issueKey, date }] }, or the older
 * { person, resolved: [key], lastResolved } shape (treated as "resolved" receipts).
 * Dedupe by (person, issueKey, kind); rank by number of distinct issues, then by how many
 * kinds the person covers, then by name. A name with no receipt is dropped: it is a guess.
 */
export const EVIDENCE_KINDS = ["resolved", "diagnosed", "wrote"];
export const KIND_LABEL = { resolved: "resolved", diagnosed: "diagnosed", wrote: "wrote up" };

/** One receipt, as the panel and the radar comment both print it: "wrote up: OPS-12 (90%)". */
export function receiptText(e) {
  const label = KIND_LABEL[e?.kind];
  if (!label || !e?.issueKey) return "";
  const pct = Number.isFinite(e?.conf) ? ` (${e.conf}%)` : "";
  return `${label}: ${e.issueKey}${pct}`;
}

/** All of a person's receipts on one line, newest first. */
export function receiptsText(person) {
  return (person?.evidence || []).map(receiptText).filter(Boolean).join(" · ");
}

// --- panel formatting -------------------------------------------------------------
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * An ISO timestamp as a person reads it: "4 Nov", with the year only when it is not this year
 * ("12 Mar 2023"). Jira sends `2026-11-04T03:35:46.288-0500`; the panel is one column wide, so
 * the raw string wrapped into fragments that read like a rendering bug, and the ask draft pasted
 * it into a message a human sends to a colleague.
 *
 * The calendar date is taken from the string itself — what Jira showed whoever closed the ticket
 * — not from a timezone conversion that can move it by a day. Anything absent, malformed or
 * impossible (`2026-02-30`) is `null`, and every caller drops its clause rather than printing
 * "null" or "Invalid Date".
 */
export function humanDate(iso) {
  if (typeof iso !== "string" && typeof iso !== "number") return null;
  const raw = String(iso).trim();
  if (!raw) return null;

  let year;
  let month;
  let day;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (m) {
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  } else {
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return null;
    year = d.getUTCFullYear();
    month = d.getUTCMonth() + 1;
    day = d.getUTCDate();
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  // Reject dates the calendar does not have (30 Feb, 31 Apr): a receipt with a wrong date is worse
  // than a receipt with no date.
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return null;
  }

  const stamp = `${day} ${MONTHS[month - 1]}`;
  return year === new Date().getFullYear() ? stamp : `${stamp} ${year}`;
}

/**
 * A person's evidence read as one row per issue instead of one row per evidence kind.
 * `rankPeople` keeps a receipt per (issue, kind) — right for counting owners, wrong for the
 * panel: the same ticket printed twice on one line and the strongest match was buried mid-line.
 * Group by issueKey, fold the kinds in, order by confidence (then recency, then key) and cap the
 * list so a row stays readable. `more` is how many issues did not fit; `rest` holds them, so the
 * panel can reveal them without a second grouping.
 * Returns { receipts, rest, more }.
 */
export function groupReceipts(evidence, limit = 3) {
  const byIssue = new Map();
  for (const e of evidence || []) {
    if (!e?.issueKey) continue;
    const row = byIssue.get(e.issueKey) || { issueKey: e.issueKey, conf: null, kinds: [], date: null };
    if (Number.isFinite(e.conf) && (row.conf === null || e.conf > row.conf)) row.conf = e.conf;
    if (KIND_LABEL[e.kind] && !row.kinds.includes(e.kind)) row.kinds.push(e.kind);
    if (e.date && (!row.date || e.date > row.date)) row.date = e.date;
    byIssue.set(e.issueKey, row);
  }

  const all = [...byIssue.values()].sort(
    (a, b) =>
      (b.conf ?? -1) - (a.conf ?? -1) ||
      String(b.date || "").localeCompare(String(a.date || "")) ||
      a.issueKey.localeCompare(b.issueKey)
  );
  const keep = Math.max(0, limit);
  return { receipts: all.slice(0, keep), rest: all.slice(keep), more: Math.max(0, all.length - keep) };
}

/** Newest receipt first; receipts without a date go last. Deterministic, so tests can pin it. */
function byRecency(a, b) {
  return (
    String(b.date || "").localeCompare(String(a.date || "")) ||
    String(a.issueKey).localeCompare(String(b.issueKey)) ||
    EVIDENCE_KINDS.indexOf(a.kind) - EVIDENCE_KINDS.indexOf(b.kind)
  );
}

export function rankPeople(rows, limit = 3) {
  const people = new Map();

  for (const row of rows || []) {
    // "unassigned" is a state, not a person, and a nameless row is never a receipt.
    if (!row?.person || /^unassigned$/i.test(row.person)) continue;

    const events = [...(row.evidence || [])];
    for (const key of row.resolved || []) {
      events.push({ kind: "resolved", issueKey: key, date: row.lastResolved || null });
    }

    for (const e of events) {
      if (!KIND_LABEL[e?.kind] || !e.issueKey) continue; // a kind we cannot prove is not a claim
      const p = people.get(row.person) || {
        person: row.person,
        seen: new Set(),
        evidence: [],
        kinds: new Set(),
        issues: new Set(),
        lastResolved: null,
      };
      const id = `${e.kind}|${e.issueKey}`;
      if (p.seen.has(id)) continue;
      p.seen.add(id);
      p.evidence.push({
        kind: e.kind,
        issueKey: e.issueKey,
        date: e.date || null,
        // The judge's confidence travels with the receipt: "Happened before" prints it on the
        // matched row, so the same ticket must print the same number here. Dropping it in this
        // rebuild is invisible in tests and only shows on screen as a bare key.
        conf: Number.isFinite(e?.conf) ? e.conf : null,
      });
      p.kinds.add(e.kind);
      p.issues.add(e.issueKey);
      if (e.kind === "resolved" && e.date && (!p.lastResolved || e.date > p.lastResolved)) {
        p.lastResolved = e.date;
      }
      people.set(row.person, p);
    }
  }

  return [...people.values()]
    .map((p) => ({
      person: p.person,
      score: p.issues.size,
      kinds: EVIDENCE_KINDS.filter((k) => p.kinds.has(k)),
      receipts: [...p.issues],
      evidence: p.evidence.slice().sort(byRecency),
      lastResolved: p.lastResolved,
    }))
    .sort((a, b) => b.score - a.score || b.kinds.length - a.kinds.length || a.person.localeCompare(b.person))
    .slice(0, limit);
}

/** Confidence from the shape of the result, not a magic score threshold. */
export function confidence(matches) {
  if (!matches.length) return "low";
  if (matches.length >= 2 && matches[0].matched.length >= 3) return "high";
  return "medium";
}

/** The one line that makes the claim readable in five seconds. */
export function verdict(fixes, people) {
  if (!fixes.length && !people.length) {
    return "No receipts: nothing resolved looks like this ticket.";
  }
  const parts = [];
  if (fixes.length) parts.push(`${fixes.length} past fix${fixes.length === 1 ? "" : "es"}`);
  if (people.length) parts.push(`${people.length} ${people.length === 1 ? "person" : "people"} who did them`);
  return parts.join(" · ");
}

// --- judge (P4) ------------------------------------------------------------------
// The model call lives in handlers.js; the prompt and the parsing live here so they are
// testable without network. A judge that cannot be parsed must fall back, never invent.

/** Messages for "is this the same problem?" over the top candidates. */
export function judgeMessages(query, items) {
  const candidates = items.map((c, i) => ({
    n: i + 1,
    key: c.key,
    summary: c.summary,
    text: (c.description || "").slice(0, 400),
  }));
  return [
    {
      role: "system",
      content:
        "You judge whether Jira issues describe the SAME underlying problem, not merely the same words. " +
        'Reply with JSON only: {"verdicts":[{"key":"ABC-1","same":true,"conf":85,"why":"no more than 15 words"}]}. ' +
        "`conf` is your own confidence, 0-100, that it is the same failure mode on the same component. " +
        "Use same=true only when the failure mode AND the affected component match; a shared word like redis, " +
        "timeout or deploy is not enough. Judge every candidate given.",
    },
    {
      role: "user",
      content: `NEW ISSUE:\n${String(query).slice(0, 1200)}\n\nCANDIDATES:\n${JSON.stringify(candidates)}`,
    },
  ];
}

/** @forge/llm content is string | ContentPart[]; the text lives in the parts, not in JSON. */
export function contentText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((p) => (typeof p === "string" ? p : p?.text || "")).join("");
  }
  return "";
}

/** Tolerant parse: models wrap JSON in prose or fences. null = unusable, caller falls back. */
export function parseJudgement(text) {
  if (!text) return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const data = JSON.parse(text.slice(start, end + 1));
    const list = Array.isArray(data) ? data : data.verdicts;
    if (!Array.isArray(list)) return null;
    return list
      .filter((v) => v && typeof v.key === "string")
      .map((v) => ({
        key: v.key,
        same: v.same === true,
        why: String(v.why || "").slice(0, 160),
        // The judge's own confidence, clamped. null when absent/unparsable — the panel then
        // prints no percentage rather than inventing one.
        conf: Number.isFinite(Number(v.conf)) ? Math.max(0, Math.min(100, Math.round(Number(v.conf)))) : null,
      }));
  } catch {
    return null;
  }
}

/**
 * The one sentence that says what the percentage is. Printed once, under the list, by every
 * front door — the number is a model's self-report, and a reader who assumes "probability" is
 * being misled by us, not by their own optimism.
 */
export const CONF_NOTE =
  "Percentages are the judge's own confidence that two tickets share a failure mode and a component — an opinion, not a measured probability.";

/** Annotate ranked items with the verdict; drop the ones the judge says are different. */
export function applyJudgement(items, verdicts) {
  if (!verdicts || !verdicts.length) return items;
  const byKey = new Map(verdicts.map((v) => [v.key, v]));
  return items
    .map((i) => {
      const v = byKey.get(i.key);
      return v ? { ...i, same: v.same, why: v.why, conf: v.conf } : i;
    })
    .filter((i) => i.same !== false)
    // Ordered by the number the panel prints, so the list cannot look unsorted against its own
    // labels. Ties (and the no-confidence fallback path) keep token-rank order — sort is stable.
    .sort((a, b) => (Number.isFinite(b.conf) ? b.conf : -1) - (Number.isFinite(a.conf) ? a.conf : -1));
}

/**
 * The line under the card. The empty state is the most-screenshotted thing in the demo,
 * so "among the 0 most recent matches" is not allowed to exist.
 * `inProject` matters: a free-text search has no project scope, and the note is the app's
 * own statement of what it searched — it must not claim a narrower scope than it used.
 */
export function resultNote(items, scanned, inProject = true) {
  const where = inProject ? " in this project" : "";
  if (items.length) return `Checked the ${scanned} most recent resolved match${scanned === 1 ? "" : "es"}${where}.`;
  if (scanned === 0) return `No resolved issue${where} shares vocabulary with this ticket.`;
  return `Checked the ${scanned} most recent resolved matches — none looked like this.`;
}

// --- P6a: single-owner badge + the ask draft (presentation only) -------------------

/**
 * The same receipts, read as a risk. When exactly ONE person's evidence covers every matched
 * issue that carries any receipt, say so — from 2 matched issues up, and only at 100 % coverage.
 * Owners are counted across everyone, not just the top row: if two people jointly hold every
 * receipt there is no single owner, and a badge that fires everywhere is noise (SPEC §13).
 * Returns { person, issues, of } or null.
 */
export function busFactor(items, people) {
  const all = new Set();
  for (const p of people || []) {
    for (const e of p?.evidence || []) if (e?.issueKey) all.add(e.issueKey);
  }
  // Only items that carry a receipt are counted; an issue nobody touched proves nothing.
  const covered = (items || []).filter((i) => i?.key && all.has(i.key)).map((i) => i.key);
  if (covered.length < 2) return null;

  const keysOf = (p) => new Set((p?.evidence || []).map((e) => e?.issueKey).filter(Boolean));
  const owners = (people || []).filter((p) => p?.person && covered.every((k) => keysOf(p).has(k)));
  if (owners.length !== 1) return null;
  return { person: owners[0].person, issues: covered.length, of: covered.length };
}

/** The badge as one sentence; the panel and the radar comment print the same string. */
export function busFactorText(badge) {
  return badge ? `Single owner: ${badge.person} holds every receipt (${badge.issues} of ${badge.of}).` : null;
}

/** Which receipt a draft should cite: a resolution first, then a close, then a diagnosis. */
const KIND_PREFERENCE = { resolved: 0, wrote: 1, diagnosed: 2 };

/**
 * Pick the receipt the draft cites, and the fix text that belongs to it. Both come from the
 * same card: the receipt from the person's evidence, the fix from the matched issue.
 * A receipt whose issue has a fix beats one without, because the message's most concrete clause
 * is the fix (DEMO beat 0:55). Among equals, the strongest match wins — the message must cite the
 * ticket the panel itself ranks first, or the two surfaces disagree about which one proves it.
 */
export function bestReceipt(person, items) {
  const evidence = (person?.evidence || []).filter((e) => e?.issueKey);
  if (!evidence.length) return null;
  const byKey = new Map((items || []).filter((i) => i?.key).map((i) => [i.key, i]));
  const fixOf = (e) => byKey.get(e.issueKey)?.lastFix || null;
  const confOf = (e) => (Number.isFinite(e?.conf) ? e.conf : -1);
  const [pick] = evidence
    .slice()
    .sort(
      (a, b) =>
        Number(!fixOf(a)) - Number(!fixOf(b)) ||
        confOf(b) - confOf(a) ||
        (KIND_PREFERENCE[a.kind] ?? 9) - (KIND_PREFERENCE[b.kind] ?? 9) ||
        byRecency(a, b)
    );
  const item = byKey.get(pick.issueKey);
  return {
    receiptKey: pick.issueKey,
    receiptKind: pick.kind,
    receiptDate: pick.date || item?.resolvedAt || null,
    fix: item?.lastFix || null,
  };
}

/** Verb that matches the receipt kind, so the message cannot claim "resolved" over a "wrote up". */
const DRAFT_VERB = { resolved: "resolved", wrote: "closed", diagnosed: "diagnosed" };

/**
 * The message a user would actually send. Pure template, no model. Every field comes from
 * the card, and the only issue key it can print besides the query key is the receipt key —
 * so it can never name a ticket the card does not cite.
 */
export function askDraft({ key, summary, person, receiptKey, receiptDate, fix, receiptKind } = {}) {
  if (!person || !key || !receiptKey) return null;
  const verb = DRAFT_VERB[receiptKind] || DRAFT_VERB.resolved;
  let clause = `${receiptKey}, which you ${verb}`;
  // The message is pasted into Jira by a person, so the date reads as a date: "on 4 Nov".
  const when = humanDate(receiptDate);
  if (when) clause += ` on ${when}`;
  // A fix that already ends in a period would render `.".` inside the quote — trim it.
  const quoted = fix ? String(fix).replace(/[.\s]+$/, "") : "";
  if (quoted) clause += `: "${quoted}"`;
  const about = summary ? `${key} ("${summary}")` : key;
  return `Hi ${person}: ${about} looks like ${clause}. Could you take a look?`;
}

/**
 * The ask for a whole card: the top person, their best receipt and the card's own subject.
 * One function so the panel button and the radar comment can never produce different messages.
 */
export function cardAsk(card) {
  const person = card?.people?.[0];
  const receipt = bestReceipt(person, card?.items);
  const key = card?.subject?.key;
  if (!person?.person || !receipt || !key) return null;
  return askDraft({
    key,
    summary: card.subject.summary || "",
    person: person.person,
    receiptKey: receipt.receiptKey,
    receiptDate: receipt.receiptDate ? String(receipt.receiptDate).slice(0, 10) : null,
    fix: receipt.fix,
    receiptKind: receipt.receiptKind,
  });
}
