#!/usr/bin/env python3
"""Set the On-Call Memory panel state on a Jira issue, so a take starts from a known frame.

    tools/panel-state.py MOBL-122            # show current state
    tools/panel-state.py MOBL-122 absent     # panel not on the issue at all (chip can add it)
    tools/panel-state.py MOBL-122 collapsed  # thin bar, no body
    tools/panel-state.py MOBL-122 open        # expanded, body visible

The panel's presence and its collapsed flag are an **issue property**, not a user
preference: whatever we write here is what every viewer sees on that issue. Jira's own
UI writes that property when someone uses the app-actions chip (adds the panel) or the
panel's ... menu (Expand / Collapse), so this is the same state the browser toggles.

Dev site only (one-atlas-boys). The property key embeds the Forge environment id, so a
different environment needs its own id -- override with PANEL_PROP_KEY.

Ponytail: hardcoded ids for the one site we film on; discover the key per issue if this
ever has to run against production.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import uuid

APP_ID = "d0c1b623-3512-4219-8760-0b15e2bd80b2"
ENV_ID = "55d58a1a-8c56-4e4f-93d1-db6da6b1fde9"
MODULE_KEY = "oncall-memory-panel"
PROP = os.environ.get(
    "PANEL_PROP_KEY",
    f"ari:cloud:ecosystem::extension/{APP_ID}/{ENV_ID}/static/{MODULE_KEY}",
)
STATES = ("absent", "collapsed", "open")


def load_env():
    """.env next to the repo root; os.environ wins."""
    path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
    if os.path.exists(path):
        for line in open(path, encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def call(method, issue, body=None):
    base = os.environ["JIRA_BASE"].rstrip("/")
    url = f"{base}/rest/api/3/issue/{issue}/properties/{urllib.parse.quote(PROP, safe='')}"
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    token = f"{os.environ['JIRA_EMAIL']}:{os.environ['JIRA_API_TOKEN']}"
    req.add_header("Authorization", "Basic " + __import__("base64").b64encode(token.encode()).decode())
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            raw = r.read().decode() or "{}"
            return r.status, json.loads(raw) if raw.strip() else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        return e.code, (json.loads(raw) if raw.strip().startswith("{") else raw)


def read(issue):
    """-> (status, list_of_panel_entries). 404 = panel absent, which is a valid state."""
    status, body = call("GET", issue)
    if status == 404:
        return 404, []
    if status != 200:
        raise SystemExit(f"GET failed {status}: {body}")
    value = body.get("value") or []
    return status, value if isinstance(value, list) else []


def show(issue):
    status, entries = read(issue)
    if status == 404 or not entries:
        print(f"{issue}: absent  (no panel on the issue -- the app-actions chip can add it)")
        return
    for e in entries:
        flag = "collapsed" if e.get("collapsed") else "open"
        pin = " pinnedToProject" if e.get("pinnedToProject") else ""
        print(f"{issue}: {flag}{pin}  added={e.get('added')} id={e.get('id')}")


def set_state(issue, state):
    status, entries = read(issue)
    if state == "absent":
        if status == 404 or not entries:
            print(f"{issue}: already absent")
            return
        code, body = call("DELETE", issue)
        if code not in (200, 204):
            raise SystemExit(f"DELETE failed {code}: {body}")
        print(f"{issue}: absent")
        return

    collapsed = state == "collapsed"
    if status == 404 or not entries:
        # Same shape Jira writes when a user adds the panel from the chip.
        entries = [{"added": int(__import__("time").time() * 1000), "id": uuid.uuid4().hex, "collapsed": collapsed}]
        print(f"{issue}: absent -> {'collapsed' if collapsed else 'open'} (adding)")
    else:
        for e in entries:
            e["collapsed"] = collapsed
        print(f"{issue}: -> {'collapsed' if collapsed else 'open'}")
    code, body = call("PUT", issue, entries)
    if code not in (200, 201, 204):
        raise SystemExit(f"PUT failed {code}: {body}")
    show(issue)


def demo():
    # The key is the whole point: a wrong one 404s and looks like 'absent'.
    assert PROP.startswith("ari:cloud:ecosystem::extension/"), PROP
    assert PROP.endswith("/static/" + MODULE_KEY), PROP
    assert urllib.parse.quote(PROP, safe="") .startswith("ari%3Acloud%3A"), "must be percent-encoded"
    assert set(STATES) == {"absent", "collapsed", "open"}
    print("self-check ok ::", PROP)


if __name__ == "__main__":
    load_env()
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    if sys.argv[1] == "--self-check":
        demo()
    elif len(sys.argv) == 2:
        show(sys.argv[1])
    elif sys.argv[2] in STATES:
        set_state(sys.argv[1], sys.argv[2])
    else:
        raise SystemExit(f"state must be one of {STATES}")
