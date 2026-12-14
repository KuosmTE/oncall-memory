// Custom UI panel. Plain DOM, no framework: the resolver already shaped the data.
import { invoke, router } from "@forge/bridge";
import { CONF_NOTE, groupReceipts, humanDate, KIND_LABEL } from "../../../engine.js";

// Three receipts fit a panel row; the fourth issue is behind "+N more" rather than printed.
const RECEIPT_LIMIT = 3;

const app = document.getElementById("app");

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (k === "class") node.className = v;
    else if (k === "href") node.href = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) {
    // A conditional child (`x ? node : null`) used to print the word "null": h() stringifies
    // anything that is not a node. Absent children are skipped instead.
    if (c === null || c === undefined) continue;
    node.append(c?.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

const issueLink = (key) => {
  // A plain <a href="/browse/KEY"> cannot work inside the Custom UI iframe: the sandbox has no
  // allow-popups (so target=_blank is blocked) and a relative href resolves against the CDN
  // origin, not the Jira site. router.open is the only route that lands on the issue.
  const a = h("a", { class: "key", href: `/browse/${key}` }, key);
  a.addEventListener("click", (e) => {
    e.preventDefault();
    router.open(`/browse/${key}`);
  });
  return a;
};

function section(title, rows) {
  return h("section", {}, h("h2", {}, title), ...rows);
}

function receiptLine(r) {
  // "MOBL-74 (95%)   diagnosed · wrote up" — one issue, every kind that proves it. The label
  // still matters: a name without the kind of evidence is a guess dressed as a receipt.
  const line = h("div", { class: "receipt" }, issueLink(r.issueKey));
  if (Number.isFinite(r.conf)) line.append(h("span", { class: "conf" }, ` (${r.conf}%)`));
  const kinds = r.kinds.map((k) => KIND_LABEL[k] || k).join(" · ");
  // A real space, not only a margin: the gap has to survive text selection and a screen reader.
  if (kinds) line.append(document.createTextNode(" "), h("span", { class: "kind" }, kinds));
  return line;
}

function peopleRow(p) {
  // rankPeople keeps one receipt per (issue, kind), so printing its evidence straight put the
  // same ticket on the line twice (seven receipts for the top person) and buried the strongest
  // match mid-line. One row per issue, capped, with the rest behind "+N more".
  const evidence = p.evidence?.length
    ? p.evidence
    : (p.receipts || []).map((k) => ({ kind: "resolved", issueKey: k }));
  const { receipts, rest, more } = groupReceipts(evidence, RECEIPT_LIMIT);

  const last = humanDate(p.lastResolved);
  const head = h(
    "div",
    { class: "person" },
    h("span", { class: "name" }, p.person),
    last ? h("span", { class: "when" }, ` · last resolved ${last}`) : null
  );

  const body = h("div", { class: "receipts" }, ...receipts.map(receiptLine));
  if (more) {
    const hidden = rest.map(receiptLine);
    const btn = h("button", { type: "button", class: "more" }, `+${more} more`);
    btn.addEventListener("click", () => {
      body.append(...hidden);
      btn.remove();
    });
    body.append(btn);
  }

  return h("div", { class: "row" }, head, body);
}

function fixRow(f) {
  // The fix is the payoff of the whole feature, so it gets its own normal-weight line. It used to
  // sit last inside `.why` — grey, 12px — which presented the reason the ticket matters as a
  // footnote. The summary stays as the identifier; assignee and date drop to grey metadata.
  const resolved = humanDate(f.resolvedAt);
  const meta = [
    f.assignee || "no assignee recorded",
    resolved ? `resolved ${resolved}` : null,
    f.why || null,
  ]
    .filter(Boolean)
    .join(" · ");
  const conf = Number.isFinite(f.conf) ? h("span", { class: "conf" }, ` (${f.conf}%)`) : null;

  return h(
    "div",
    { class: "row" },
    h("div", { class: "fixhead" }, issueLink(f.key), conf || "", " ", h("span", { class: "what" }, f.summary)),
    f.fix ? h("div", { class: "fix" }, f.fix) : null,
    h("div", { class: "why" }, meta)
  );
}

function draftBlock(text, person) {
  // The Custom UI iframe may refuse navigator.clipboard, so the block is revealed first and
  // the copy is a bonus. The fallback has to work on camera without any permission.
  // The block floats over what comes next (so revealing it moves nothing), which is why the
  // same button closes it again.
  const out = h("pre", { class: "drafttext", hidden: "hidden" }, text);
  const label = `Draft a message to ${person}`;
  const btn = h("button", { type: "button", class: "btn" }, label);
  btn.addEventListener("click", async () => {
    if (!out.hasAttribute("hidden")) {
      out.setAttribute("hidden", "hidden");
      btn.textContent = label;
      return;
    }
    out.removeAttribute("hidden");
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "Select the text below";
    }
  });
  return h("div", { class: "actionbar" }, btn, out);
}

function render(data) {
  app.replaceChildren();

  if (!data || !data.ok) {
    app.append(h("div", { class: "msg err" }, data?.message || "On-Call Memory could not load."));
    return;
  }

  // The claim, first: a judge should learn the rule before reading any row.
  app.append(
    h("div", { class: `verdict ${data.verdict.startsWith("No receipts") ? "empty" : ""}` },
      h("span", { class: "vtext" }, data.verdict),
      data.confidence ? h("span", { class: "conf" }, ` · ${data.confidence}`) : null)
  );

  if (data.people?.length) {
    const rows = data.people.map(peopleRow);
    if (data.singleOwner) rows.push(h("p", { class: "owner" }, data.singleOwner));
    // One action bar under the whole list, labelled with the person it addresses. Inside the loop
    // it cut the names in half (name → button → name → name), and its revealed text pushed
    // "Happened before" below the fold.
    if (data.draft) rows.push(draftBlock(data.draft, data.people[0].person));
    app.append(section("Ask these people", rows));
  }

  app.append(
    section(
      "Happened before",
      data.fixes?.length ? data.fixes.map(fixRow) : [h("p", { class: "note" }, "Nothing to cite.")]
    )
  );

  // What the number means, once, under the list it annotates. The panel prints `(95%)`; without
  // this a reader fills in "95% chance this is the bug", which is not what the judge said.
  if (data.fixes?.some((f) => Number.isFinite(f.conf))) {
    app.append(h("p", { class: "note" }, CONF_NOTE));
  }

  if (data.note) app.append(h("p", { class: "note" }, data.note));
}

invoke("panelData")
  .then(render)
  .catch((e) => render({ ok: false, message: String(e?.message || e) }));
