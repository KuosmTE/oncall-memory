// Custom UI panel. Plain DOM, no framework: the resolver already shaped the data.
import { invoke, router } from "@forge/bridge";
import { CONF_NOTE, KIND_LABEL } from "../../../engine.js";

const app = document.getElementById("app");

function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (k === "class") node.className = v;
    else if (k === "href") node.href = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c?.nodeType ? c : document.createTextNode(String(c)));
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

function peopleRow(p) {
  // Receipts are labelled links: "wrote up: MOBL-61 (90%)". The label is the whole point — a name
  // without the kind of evidence is a guess dressed as a receipt. Two lines: name, receipts.
  const evidence = p.evidence?.length
    ? p.evidence
    : (p.receipts || []).map((k) => ({ kind: "resolved", issueKey: k }));
  const line = h("span", { class: "why" });
  evidence.forEach((e, i) => {
    line.append(h("span", { class: "kind" }, KIND_LABEL[e.kind] || e.kind));
    line.append(document.createTextNode(": "));
    line.append(issueLink(e.issueKey));
    if (Number.isFinite(e.conf)) line.append(h("span", { class: "conf" }, ` (${e.conf}%)`));
    if (i < evidence.length - 1) line.append(document.createTextNode(" · "));
  });
  if (p.lastResolved) line.append(document.createTextNode(` · last resolved ${p.lastResolved}`));

  return h("div", { class: "row" }, h("span", { class: "name" }, p.person), " ", line);
}

function fixRow(f) {
  const detail = [
    f.why || null,
    f.fix ? `fix: ${f.fix}` : null,
  ].filter(Boolean).join(" · ");
  const conf = Number.isFinite(f.conf) ? h("span", { class: "conf" }, ` (${f.conf}%)`) : null;
  return h(
    "div",
    { class: "row" },
    issueLink(f.key),
    conf || "",
    " ",
    h("span", { class: "what" }, f.summary),
    " ",
    h("span", { class: "why" }, detail || `${f.assignee || "no assignee recorded"}${f.resolvedAt ? ` · resolved ${f.resolvedAt}` : ""}`)
  );
}

function draftBlock(text) {
  // The Custom UI iframe may refuse navigator.clipboard, so the block is revealed first and
  // the copy is a bonus. The fallback has to work on camera without any permission.
  const out = h("pre", { class: "drafttext", hidden: "hidden" }, text);
  const btn = h("button", { type: "button", class: "btn" }, "Draft the ask");
  btn.addEventListener("click", async () => {
    out.removeAttribute("hidden");
    try {
      await navigator.clipboard.writeText(text);
      btn.textContent = "Copied";
    } catch {
      btn.textContent = "Select the text below";
    }
  });
  return h("div", { class: "draft" }, btn, out);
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
    const rows = [];
    data.people.forEach((p, i) => {
      rows.push(peopleRow(p));
      if (i === 0 && data.draft) rows.push(draftBlock(data.draft)); // under the top person
    });
    if (data.singleOwner) rows.push(h("p", { class: "owner" }, data.singleOwner));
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
