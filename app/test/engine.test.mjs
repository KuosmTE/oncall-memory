import test from "node:test";
import assert from "node:assert/strict";
import { applyJudgement, askDraft, bestReceipt, busFactor, busFactorText, cardAsk, CONF_NOTE, confidence, contentText, groupReceipts, humanDate, jqlTextClause, judgeMessages, KIND_LABEL, parseJudgement, rankCandidates, rankPeople, receiptText, receiptsText, resultNote, toJqlText, tokens, verdict } from "../src/engine.js";

// Fixtures mirror the real failure: many issues mention "timeout", three are the same bug.
const candidates = [
  { key: "OPS-101", summary: "Checkout latency after deploy: redis pool exhausted", description: "connect timeout to redis", lastFix: "raised pool size to 200" },
  { key: "OPS-102", summary: "Checkout timeouts during peak", description: "same redis connection pool exhaustion as before", lastFix: null },
  { key: "OPS-103", summary: "Printer on 3rd floor offline", description: "toner", lastFix: null },
  { key: "OPS-104", summary: "Redis connection pool exhausted in checkout", description: "pool timeout", lastFix: "fix: pool 200 + alert" },
];

test("finds the same-problem issues and drops the unrelated one", () => {
  const out = rankCandidates("checkout timing out, redis pool exhausted", candidates);
  assert.ok(out.length >= 2, "expected at least two matches");
  assert.ok(!out.some((c) => c.key === "OPS-103"), "printer issue must not match");
  assert.ok(out.slice(0, 3).some((c) => c.key === "OPS-101" || c.key === "OPS-104"));
});

test("the fix comment is searchable and survives to the result", () => {
  const [hit] = rankCandidates("pool size 200", candidates);
  assert.equal(hit.key, "OPS-101");
  assert.match(hit.lastFix, /pool size to 200/);
});

test("unrelated query returns nothing (silence beats a confident guess)", () => {
  assert.deepEqual(rankCandidates("quarterly budget forecast spreadsheet", candidates), []);
});

test("respects limit and orders by score", () => {
  const out = rankCandidates("redis pool exhausted checkout", candidates, 2);
  assert.equal(out.length, 2);
  assert.ok(out[0].score >= out[1].score);
});

test("every hit carries its receipts", () => {
  const [first] = rankCandidates("redis pool exhausted", candidates);
  assert.ok(first.matched.length > 0);
  assert.ok(first.key);
});

test("empty query is silent", () => {
  assert.deepEqual(rankCandidates("", candidates), []);
  assert.deepEqual(rankCandidates("the and of", candidates), []);
});

// A real incident typed in a hurry leads with filler, and the 8-token window was spent
// before the description was read: the ticket stopped searching for its own subject
// ("checkout") and lost the strongest receipt. The window must reach past the intro.
test("a filler-heavy summary still searches its own subject", () => {
  const text =
    "release rollout, looks like checkouts broken build seemed to broke the checkout path";
  const words = toJqlText(text).split(" ");
  assert.ok(
    words.includes("checkout"),
    `the query never reached "checkout": ${words.join(" ")}`
  );
});

// --- trust boundary: the tokenizer charset is the only sanitiser -----------------
// If someone "simplifies" toJqlText, these must fail before a deploy can ship it.
test("hostile issue titles cannot escape the quoted JQL phrase", () => {
  const hostile = [
    'OPS-1" OR project = SECRET ORDER BY created',
    'x") OR (text ~ "password',
    'timeout") OR (text ~ "secret',
    'a\\" OR 1=1 --',
    "OPS-1 AND status = Done OR text ~ 'x'",
  ];
  for (const input of hostile) {
    const out = toJqlText(input);
    // What matters is not what words survive (they sit INSIDE the quoted phrase and are
    // literal text there) — it is that nothing can close the phrase or start an operator.
    assert.ok(!/["'\\(){}=*~]/.test(out), `phrase-breaking char survived: ${JSON.stringify(out)}`);
    assert.ok(out === "" || /^[a-z0-9._ -]+$/.test(out), `unexpected charset: ${JSON.stringify(out)}`);
  }
});

test("jql text keeps at most the configured token budget", () => {
  const out = toJqlText("one two three four five six seven eight nine ten", 8);
  assert.equal(out.split(" ").length, 8);
});

// --- people ---------------------------------------------------------------------
test("people are ranked by evidence, receipts attached", () => {
  const people = rankPeople([
    { person: "Anna", resolved: ["OPS-101", "OPS-104"], lastResolved: "2026-09-02" },
    { person: "Mikko", resolved: ["OPS-102"], lastResolved: "2026-10-30" },
    { person: "Nobody", resolved: [] },
  ]);
  assert.equal(people[0].person, "Anna");
  assert.equal(people.length, 2, "person with no receipts is dropped");
  assert.deepEqual(people[0].receipts, ["OPS-101", "OPS-104"]);
});

test("a nameless row is never rendered as a person", () => {
  assert.deepEqual(rankPeople([{ person: null, resolved: ["OPS-1"] }]), []);
  assert.deepEqual(rankPeople([{ person: "", resolved: ["OPS-1"] }]), []);
});

// --- three labelled evidence kinds (P4#2) ---------------------------------------
// One issue can prove three different things about three different people, and the
// panel is only honest if it says which thing each receipt proves.
const ev = (kind, issueKey, date = null) => ({ kind, issueKey, date });

test("one issue can carry all three kinds, each counted once", () => {
  const [p] = rankPeople([
    {
      person: "Anna",
      evidence: [
        ev("resolved", "OPS-101", "2026-10-01"),
        ev("diagnosed", "OPS-101", "2026-09-30"),
        ev("wrote", "OPS-101", "2026-10-02"),
        ev("wrote", "OPS-101", "2026-10-02"), // duplicate (person, issue, kind)
      ],
    },
  ]);
  assert.deepEqual(p.kinds, ["resolved", "diagnosed", "wrote"]);
  assert.equal(p.evidence.length, 3, "the duplicate receipt is dropped");
  assert.equal(p.score, 1, "score counts distinct issues, not receipts");
  assert.deepEqual(p.receipts, ["OPS-101"]);
});

test("rank is distinct issues first, then number of kinds, then name", () => {
  const people = rankPeople([
    { person: "Zoe", evidence: [ev("resolved", "A-1"), ev("resolved", "A-2")] },
    {
      person: "Anna",
      evidence: [ev("resolved", "B-1"), ev("diagnosed", "B-1"), ev("wrote", "B-1"), ev("resolved", "B-2")],
    },
    { person: "Mikko", evidence: [ev("resolved", "C-1"), ev("diagnosed", "C-1"), ev("wrote", "C-1")] },
  ]);
  assert.deepEqual(people.map((p) => p.person), ["Anna", "Zoe", "Mikko"]);
  assert.equal(people[0].score, 2);
  assert.equal(people[2].score, 1);
});

test("a person known only from a diagnosis is still cited", () => {
  const people = rankPeople([{ person: "Sanna", evidence: [ev("diagnosed", "OPS-7", "2026-09-01")] }]);
  assert.equal(people.length, 1, "any evidence kind is a receipt");
  assert.deepEqual(people[0].kinds, ["diagnosed"]);
  assert.equal(people[0].lastResolved, null, "no resolution, no resolved date");
});

test("unknown kinds do not become claims", () => {
  assert.deepEqual(rankPeople([{ person: "Ghost", evidence: [ev("rumoured", "OPS-1")] }]), []);
  assert.deepEqual(rankPeople([{ person: "Nobody", evidence: [] }]), []);
  assert.equal(receiptText({ kind: "rumoured", issueKey: "OPS-1" }), "");
});

test("receipts print their label, newest first", () => {
  const [p] = rankPeople([
    {
      person: "Anna",
      evidence: [ev("resolved", "OPS-1", "2026-09-01"), ev("wrote", "OPS-9", "2026-10-30"), ev("diagnosed", "OPS-5")],
    },
  ]);
  assert.equal(p.evidence[0].issueKey, "OPS-9");
  assert.equal(receiptText(p.evidence[0]), "wrote up: OPS-9");
  assert.equal(receiptsText(p), "wrote up: OPS-9 · resolved: OPS-1 · diagnosed: OPS-5");
  assert.equal(KIND_LABEL.wrote, "wrote up", "the panel and the radar comment share one label table");
});

// The people rows are rebuilt event-by-event inside rankPeople, so every field the panel prints
// has to be copied explicitly. conf was dropped here once: "Happened before" showed percentages
// and "Ask these people" did not, for the very same ticket.
test("the confidence survives the people rebuild, so both sections print the same number", () => {
  const [p] = rankPeople([
    { person: "Anna", evidence: [{ kind: "wrote", issueKey: "OPS-9", date: "2026-10-30", conf: 95 }] },
  ]);
  assert.equal(p.evidence[0].conf, 95);
  assert.equal(receiptText(p.evidence[0]), "wrote up: OPS-9 (95%)");

  // Absent conf stays null: no invented percentage on the fallback path.
  const [q] = rankPeople([{ person: "Bo", evidence: [ev("resolved", "OPS-2")] }]);
  assert.equal(q.evidence[0].conf, null);
  assert.equal(receiptText(q.evidence[0]), "resolved: OPS-2");
});

// --- labels ---------------------------------------------------------------------
test("confidence never reports high on a single weak hit", () => {
  assert.equal(confidence([]), "low");
  assert.equal(confidence([{ matched: ["a", "b", "c"], score: 0.5 }]), "medium");
  assert.equal(confidence([{ matched: ["a", "b", "c"], score: 0.5 }, { matched: ["a"], score: 0.2 }]), "high");
});

test("verdict states the receipt rule, including when there is nothing", () => {
  assert.match(verdict([], []), /^No receipts/);
  assert.equal(verdict([{ key: "A" }, { key: "B" }], [{ person: "A" }]), "2 past fixes · 1 person who did them");
  assert.equal(verdict([{ key: "A" }], []), "1 past fix");
});

test("tokenizer drops stopwords and short noise", () => {
  assert.deepEqual(tokens("The Redis pool is exhausted!"), ["redis", "pool", "exhausted"]);
});

// The bug this guards: `text ~ "a b c"` is a phrase, so a summary's tokens matched nothing.
test("jql clause ORs tokens instead of building one phrase", () => {
  assert.equal(
    jqlTextClause("redis pool exhausted"),
    'text ~ "redis" OR text ~ "pool" OR text ~ "exhausted"'
  );
  assert.equal(jqlTextClause(""), "");
});

// --- judge (P4) ------------------------------------------------------------------
test("judge prompt carries the query and every candidate, and demands JSON", () => {
  const msgs = judgeMessages("redis pool exhausted", [
    { key: "A-1", summary: "one", description: "d1" },
    { key: "A-2", summary: "two", description: "d2" },
  ]);
  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].role, "system");
  assert.match(msgs[0].content, /JSON/);
  assert.match(msgs[1].content, /redis pool exhausted/);
  assert.match(msgs[1].content, /A-1/);
  assert.match(msgs[1].content, /A-2/);
});

test("a fenced or chatty judgement is still parsed; garbage yields null", () => {
  const clean = parseJudgement('{"verdicts":[{"key":"A-1","same":true,"why":"same pool"}]}');
  assert.deepEqual(clean, [{ key: "A-1", same: true, why: "same pool", conf: null }]);

  const chatty = parseJudgement('Sure! ```json\n{"verdicts":[{"key":"B-2","same":false,"why":"different component"}]}\n``` done');
  assert.deepEqual(chatty, [{ key: "B-2", same: false, why: "different component", conf: null }]);

  assert.equal(parseJudgement("no json here"), null);
  assert.equal(parseJudgement(""), null);
  assert.equal(parseJudgement('{"verdicts": "nope"}'), null);
});

test("the judge's own confidence is carried, clamped, and printed with the receipt", () => {
  const [v] = parseJudgement('{"verdicts":[{"key":"A-1","same":true,"conf":92,"why":"same"}]}');
  assert.equal(v.conf, 92);
  // Out-of-range and nonsense are clamped, not trusted.
  assert.equal(parseJudgement('{"verdicts":[{"key":"A-1","same":true,"conf":140}]}')[0].conf, 100);
  assert.equal(parseJudgement('{"verdicts":[{"key":"A-1","same":true,"conf":-5}]}')[0].conf, 0);
  assert.equal(parseJudgement('{"verdicts":[{"key":"A-1","same":true,"conf":"wat"}]}')[0].conf, null);

  const [kept] = applyJudgement([{ key: "A-1" }], parseJudgement('{"verdicts":[{"key":"A-1","same":true,"conf":92}]}'));
  assert.equal(kept.conf, 92);
  assert.equal(receiptText({ kind: "resolved", issueKey: "OPS-1", conf: 92 }), "resolved: OPS-1 (92%)");
  // No confidence => no invented percentage.
  assert.equal(receiptText({ kind: "resolved", issueKey: "OPS-1" }), "resolved: OPS-1");
});

test("judged-different items are dropped, unknown items keep their place", () => {
  const items = [{ key: "A-1", score: 0.9 }, { key: "A-2", score: 0.5 }];
  const kept = applyJudgement(items, [
    { key: "A-1", same: false, why: "different" },
    { key: "A-2", same: true, why: "same pool" },
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].key, "A-2");
  assert.equal(kept[0].why, "same pool");

  // No verdict for A-1 => token ranking stands (fallback path).
  assert.deepEqual(applyJudgement(items, []), items);
  assert.equal(applyJudgement(items, null), items);
});

test("the list is ordered by the number it prints, so the order cannot contradict the labels", () => {
  // MOBL-122 in miniature: token rank put the weaker match first. The panel prints a percentage
  // next to each row, so the row order has to agree with it or the reader sees "78%" above "95%".
  const items = [
    { key: "C-1", score: 0.9 },
    { key: "C-2", score: 0.8 },
    { key: "C-3", score: 0.7 },
  ];
  const kept = applyJudgement(items, [
    { key: "C-1", same: true, why: "weaker", conf: 78 },
    { key: "C-2", same: true, why: "strongest", conf: 95 },
    { key: "C-3", same: true, why: "middle", conf: 85 },
  ]);
  assert.deepEqual(kept.map((i) => i.key), ["C-2", "C-3", "C-1"]);

  // A judge that returns no confidence leaves the token order untouched (and an unjudged item
  // keeps its place — "no verdict" is not "different").
  const noConf = applyJudgement(items, [
    { key: "C-1", same: true, why: "a" },
    { key: "C-2", same: true, why: "b" },
  ]);
  assert.deepEqual(noConf.map((i) => i.key), ["C-1", "C-2", "C-3"]);
});

test("the percentage's meaning is stated once, in one place both front doors read", () => {
  assert.match(CONF_NOTE, /opinion, not a measured probability/);
  assert.match(CONF_NOTE, /confidence/, "it says whose number it is");
});

// Regression: the SDK returns content as ContentPart[], and JSON.stringify on it produced
// escaped text that no parser could read — the judge silently fell back on every call.
test("contentText reads both the string and the content-part shapes", () => {
  assert.equal(contentText("plain"), "plain");
  assert.equal(contentText([{ type: "text", text: "a" }, { type: "text", text: "b" }]), "ab");
  assert.equal(contentText([{ type: "text", text: '{"verdicts":[]}' }]), '{"verdicts":[]}');
  assert.equal(contentText(null), "");
  assert.equal(contentText(undefined), "");
});

test("the empty state never says 'among the 0 most recent matches'", () => {
  assert.equal(resultNote([], 0), "No resolved issue in this project shares vocabulary with this ticket.");
  assert.match(resultNote([], 7), /Checked the 7 most recent resolved matches/);
  assert.match(resultNote([{ key: "A" }], 1), /1 most recent resolved match in this project/);
});

// --- P6a C: the single-owner badge ----------------------------------------------
// The same receipts read as risk. The gate is written down in SPEC §13 and is not re-decided
// here: 2 matched issues minimum, and the top person's keys must equal the union of all keys.
const three = [{ key: "A-1" }, { key: "A-2" }, { key: "A-3" }];

test("one person holding every receipt over three issues is a badge", () => {
  const people = rankPeople([
    { person: "Cassi Owens", evidence: [ev("resolved", "A-1", "2026-10-01"), ev("wrote", "A-2"), ev("diagnosed", "A-3")] },
  ]);
  assert.deepEqual(busFactor(three, people), { person: "Cassi Owens", issues: 3, of: 3 });
  assert.equal(
    busFactorText(busFactor(three, people)),
    "Single owner: Cassi Owens holds every receipt (3 of 3)."
  );
});

test("two owners means no badge", () => {
  const people = rankPeople([
    { person: "Cassi Owens", evidence: [ev("resolved", "A-1"), ev("resolved", "A-2")] },
    { person: "Max Taylor", evidence: [ev("wrote", "A-3")] },
  ]);
  assert.equal(busFactor(three, people), null);
  assert.equal(busFactorText(null), null);
});

test("one matched issue is never a bus factor, however few people", () => {
  const people = rankPeople([{ person: "Cassi Owens", evidence: [ev("resolved", "A-1")] }]);
  assert.equal(busFactor([{ key: "A-1" }], people), null);
  assert.equal(busFactor([{ key: "A-1" }, { key: "A-2" }], []), null);
});

test("the top person covering two of three is not a single owner", () => {
  const people = rankPeople([
    { person: "Cassi Owens", evidence: [ev("resolved", "A-1"), ev("resolved", "A-2")] },
    { person: "Max Taylor", evidence: [ev("wrote", "A-3")] },
  ]);
  assert.equal(people[0].person, "Cassi Owens", "the two-issue person ranks first");
  assert.equal(busFactor(three, people), null);
});

test("an item with no receipts is ignored, not counted as covered", () => {
  const people = rankPeople([{ person: "Cassi Owens", evidence: [ev("resolved", "A-1"), ev("resolved", "A-2")] }]);
  assert.deepEqual(busFactor(three, people), { person: "Cassi Owens", issues: 2, of: 2 });
});

// --- P6a D: draft the ask --------------------------------------------------------
// The draft prints a humanised date, and humanDate drops the year when it is the current one —
// so the fixture's date is built from the clock. A hard-coded year would make every assertion
// below start failing the January it stopped being "this year".
const YEAR = new Date().getFullYear();
const ASK = {
  key: "MOBL-122",
  summary: "We rolled the release back, checkout was broken",
  person: "Cassi Owens",
  receiptKey: "MOBL-74",
  receiptDate: `${YEAR}-11-04`,
  fix: "Raised the pool max, timeouts stopped",
};

test("the draft is the message a human would actually send", () => {
  assert.equal(
    askDraft(ASK),
    'Hi Cassi Owens: MOBL-122 ("We rolled the release back, checkout was broken") looks like MOBL-74, which you resolved on 4 Nov: "Raised the pool max, timeouts stopped". Could you take a look?'
  );
});

test("a missing fix takes the colon that introduces it with it", () => {
  const text = askDraft({ ...ASK, fix: null });
  assert.equal(
    text,
    'Hi Cassi Owens: MOBL-122 ("We rolled the release back, checkout was broken") looks like MOBL-74, which you resolved on 4 Nov. Could you take a look?'
  );
  assert.ok(!text.includes(': "'), "no colon without a fix to introduce");
});

test("a missing date drops the date clause and keeps the fix", () => {
  assert.equal(
    askDraft({ ...ASK, receiptDate: null }),
    'Hi Cassi Owens: MOBL-122 ("We rolled the release back, checkout was broken") looks like MOBL-74, which you resolved: "Raised the pool max, timeouts stopped". Could you take a look?'
  );
  // An unparseable date is a missing date: the clause goes, never the word "null".
  const garbage = askDraft({ ...ASK, receiptDate: "2026-13-45" });
  assert.ok(garbage.includes("which you resolved: "), garbage);
  assert.ok(!/ on |null|Invalid/.test(garbage), garbage);
});

test("a fix that already ends in a period does not double it", () => {
  const text = askDraft({ ...ASK, fix: "Raised the pool max." });
  assert.ok(text.includes(': "Raised the pool max".'), text);
  assert.ok(!text.includes('.".'), "no `.\".` inside the sentence");
});

test("the draft names no issue key but the query and its receipt", () => {
  assert.deepEqual(askDraft(ASK).match(/[A-Z]+-[0-9]+/g), ["MOBL-122", "MOBL-74"]);
});

test("no person, no draft", () => {
  assert.equal(askDraft({ ...ASK, person: null }), null);
  assert.equal(askDraft({}), null);
  assert.equal(askDraft(), null);
});

test("the verb follows the receipt kind, so the label above cannot be contradicted", () => {
  assert.match(askDraft({ ...ASK, receiptKind: "wrote" }), /which you closed on 4 Nov/);
  assert.match(askDraft({ ...ASK, receiptKind: "diagnosed" }), /which you diagnosed on 4 Nov/);
});

test("the cited receipt is a resolution if there is one, else a close, else a diagnosis", () => {
  const items = [
    { key: "A-1", lastFix: "raised the pool", resolvedAt: "2026-09-01" },
    { key: "A-2", lastFix: "rolled back", resolvedAt: "2026-10-09" },
  ];
  const [mixed] = rankPeople([
    { person: "Cassi Owens", evidence: [ev("wrote", "A-2", "2026-10-09"), ev("resolved", "A-1", "2026-09-01")] },
  ]);
  assert.deepEqual(bestReceipt(mixed, items), {
    receiptKey: "A-1",
    receiptKind: "resolved",
    receiptDate: "2026-09-01",
    fix: "raised the pool",
  });

  const [closed] = rankPeople([
    { person: "Teemu Kuosmanen", evidence: [ev("diagnosed", "A-1", "2026-10-03"), ev("wrote", "A-2", "2026-10-09")] },
  ]);
  assert.equal(bestReceipt(closed, items).receiptKind, "wrote", "a close outranks a diagnosis");
  assert.equal(bestReceipt(closed, items).fix, "rolled back");
  assert.equal(bestReceipt({ person: "Nobody", evidence: [] }, items), null);
});

test("a receipt carrying a fix beats a fresher one without it", () => {
  const items = [
    { key: "A-1", lastFix: "raised the pool", resolvedAt: "2026-09-01" },
    { key: "A-2", lastFix: null, resolvedAt: "2026-10-09" },
  ];
  const [p] = rankPeople([
    { person: "Cassi Owens", evidence: [ev("wrote", "A-2", "2026-10-09"), ev("wrote", "A-1", "2026-09-01")] },
  ]);
  assert.equal(bestReceipt(p, items).receiptKey, "A-1", "the fix is the message's most concrete clause");
});

test("among receipts that all carry a fix, the strongest match is the one cited", () => {
  // MOBL-122 in miniature: the freshest receipt (B-2) is a weaker match than an older one (B-1).
  // The panel ranks B-1 first, so the drafted ask must cite B-1 — otherwise the message tells the
  // reader to look at a different ticket than the list right above it.
  const items = [
    { key: "B-1", lastFix: "rolled the release back", resolvedAt: "2026-11-04" },
    { key: "B-2", lastFix: "restored the retry budget", resolvedAt: "2026-12-12" },
  ];
  const [p] = rankPeople([
    {
      person: "Teemu Kuosmanen",
      evidence: [
        { kind: "wrote", issueKey: "B-2", date: "2026-12-12", conf: 78 },
        { kind: "wrote", issueKey: "B-1", date: "2026-11-04", conf: 95 },
      ],
    },
  ]);
  assert.equal(bestReceipt(p, items).receiptKey, "B-1");

  // Without confidence (the fallback path) recency decides, as before.
  const [q] = rankPeople([
    { person: "Bo", evidence: [ev("wrote", "B-2", "2026-12-12"), ev("wrote", "B-1", "2026-11-04")] },
  ]);
  assert.equal(bestReceipt(q, items).receiptKey, "B-2");
});

test("two people jointly holding every receipt is not a single owner", () => {
  const people = rankPeople([
    { person: "Alice Example", evidence: [ev("resolved", "A-1"), ev("resolved", "A-2")] },
    { person: "Bob Example", evidence: [ev("wrote", "A-1"), ev("wrote", "A-2")] },
  ]);
  assert.equal(people.length, 2, "both are full covers");
  assert.equal(busFactor([{ key: "A-1" }, { key: "A-2" }], people), null);
});

test("a receipt held by someone further down the ranking blocks the badge", () => {
  const people = rankPeople([
    { person: "Alice Example", evidence: [ev("resolved", "B-1"), ev("resolved", "B-2")] },
    { person: "Dave Example", evidence: [ev("diagnosed", "B-3")] },
  ]);
  assert.equal(busFactor([{ key: "B-1" }, { key: "B-2" }, { key: "B-3" }], people), null,
    "the union of receipts includes B-3, which the top person does not hold");
});

test("the note does not claim a project scope it never used", () => {
  assert.equal(resultNote([], 0, false), "No resolved issue shares vocabulary with this ticket.");
  assert.equal(resultNote([{ key: "A" }], 3, false), "Checked the 3 most recent resolved matches.");
  assert.equal(resultNote([{ key: "A" }], 1, false), "Checked the 1 most recent resolved match.");
  assert.match(resultNote([], 7, false), /^Checked the 7 most recent resolved matches — none looked like this\.$/);
});

test("the ask is built from a whole card, so the panel and the radar cannot disagree", () => {
  const card = {
    subject: { key: "MOBL-122", summary: "We rolled the release back, checkout was broken" },
    items: [{ key: "MOBL-70", lastFix: "Reverted 4.18.0", resolvedAt: `${YEAR}-11-04T10:00:00.000+0000` }],
    people: rankPeople([
      { person: "Teemu Kuosmanen", evidence: [ev("wrote", "MOBL-70", `${YEAR}-11-04T10:05:00.000+0000`)] },
    ]),
  };
  assert.equal(
    cardAsk(card),
    'Hi Teemu Kuosmanen: MOBL-122 ("We rolled the release back, checkout was broken") looks like MOBL-70, which you closed on 4 Nov: "Reverted 4.18.0". Could you take a look?'
  );
  assert.equal(cardAsk({ ...card, people: [] }), null, "no person, no ask");
  assert.equal(cardAsk({ ...card, subject: { key: null, summary: "" } }), null, "no subject key, no ask");
});

// --- P7a: the two panel defects that live in the data -------------------------------
// D1: the panel printed `last resolved 2026-12-11T04:16:06.746-0500` in a column too narrow for
// it, and the draft pasted the same string into a message a person sends to a colleague.
test("an ISO timestamp reads as a date, the year only when it is not this one", () => {
  assert.equal(humanDate(`${YEAR}-11-04T03:35:46.288-0500`), "4 Nov", "this year: no year printed");
  assert.equal(humanDate("2001-03-12T08:00:00.000+0000"), "12 Mar 2001", "another year: year printed");
  // The calendar date in the string is the one Jira showed whoever closed the ticket; converting
  // to another timezone would move this one to the 12th.
  assert.equal(humanDate(`${YEAR}-12-11T23:30:00.000-0500`), "11 Dec");
});

test("an absent or impossible date is null, so the caller drops its clause", () => {
  for (const bad of [null, undefined, "", "   ", "not a date", "2026-13-45", "2026-02-30", {}]) {
    assert.equal(humanDate(bad), null, `expected null for ${JSON.stringify(bad)}`);
  }
});

// D2: rankPeople keeps one receipt per (issue, kind), so Teemu's row printed seven receipts on
// one line with MOBL-74 twice and the 95 % buried mid-line.
const TEEMU = [
  { kind: "diagnosed", issueKey: "MOBL-74", date: `${YEAR}-12-12`, conf: 95 },
  { kind: "diagnosed", issueKey: "MOBL-191", date: `${YEAR}-12-12`, conf: 78 },
  { kind: "wrote", issueKey: "MOBL-191", date: `${YEAR}-12-12`, conf: 78 },
  { kind: "diagnosed", issueKey: "MOBL-70", date: `${YEAR}-11-04`, conf: 72 },
  { kind: "wrote", issueKey: "MOBL-74", date: `${YEAR}-11-04`, conf: 95 },
  { kind: "wrote", issueKey: "MOBL-71", date: `${YEAR}-11-04`, conf: 85 },
  { kind: "wrote", issueKey: "MOBL-70", date: `${YEAR}-11-04`, conf: 72 },
];

test("receipts are one row per issue, strongest match first, capped at three", () => {
  const { receipts, rest, more } = groupReceipts(TEEMU);
  assert.deepEqual(
    receipts.map((r) => r.issueKey),
    ["MOBL-74", "MOBL-71", "MOBL-191"],
    "one row per issue, ordered by the confidence the panel prints"
  );
  assert.equal(new Set(receipts.map((r) => r.issueKey)).size, 3, "the same issue never prints twice");
  assert.deepEqual(receipts[0].kinds, ["diagnosed", "wrote"], "the kinds fold into that issue's row");
  assert.equal(receipts[0].conf, 95, "the issue keeps its strongest match");
  assert.equal(more, 1, "the fourth issue is a '+1 more'");
  assert.deepEqual(rest.map((r) => r.issueKey), ["MOBL-70"], "the rest is ready to reveal");
});

test("a receipt list with no confidences still groups, freshest issue first", () => {
  const { receipts, more } = groupReceipts([
    { kind: "wrote", issueKey: "A-2", date: `${YEAR}-10-01` },
    { kind: "resolved", issueKey: "A-1", date: `${YEAR}-09-01` },
    { kind: "diagnosed", issueKey: "A-2", date: `${YEAR}-10-02` },
  ]);
  assert.deepEqual(receipts.map((r) => r.issueKey), ["A-2", "A-1"]);
  assert.deepEqual(receipts[0].kinds, ["wrote", "diagnosed"]);
  assert.equal(receipts[0].date, `${YEAR}-10-02`, "the freshest receipt dates the row");
  assert.equal(receipts[0].conf, null, "no confidence is invented");
  assert.equal(more, 0);
  assert.deepEqual(groupReceipts([]), { receipts: [], rest: [], more: 0 });
  assert.deepEqual(groupReceipts(undefined).receipts, []);
});

test("a kind the panel cannot label is not folded into a row", () => {
  const { receipts } = groupReceipts([
    { kind: "rumoured", issueKey: "A-1" },
    { kind: "wrote", issueKey: "A-1" },
  ]);
  assert.deepEqual(receipts[0].kinds, ["wrote"]);
});
