#!/usr/bin/env python3
"""Render the panel outside Jira, in light and dark, for screenshots and for measuring styles.

Why this exists: the panel is a Custom UI page whose bundle calls `invoke("panelData")` through
@forge/bridge, and the real panel lives behind a site login. So the bundle is built with
@forge/bridge aliased to a stub that returns a payload produced by tools/panel-probe.mjs (the
real resolver output, off Forge), and the page is then opened as a static file.

Nothing about the panel changes: same index.html, same main.js, the same esbuild step as
`npm run build:panel`.

Usage:
  node tools/panel-probe.mjs MOBL-122 > /tmp/mobl122.json     # needs a Jira session
  python3 tools/panel-render.py --data /tmp/mobl122.json --out /tmp/p7b
  # then open /tmp/p7b/after-light/index.html at a 380px viewport, or screenshot it:
  #   chrome --headless --window-size=380,1200 --screenshot=panel.png file://...

Variants written under --out:
  before-<ref>/   index.html + main.js at --base (default: origin/main), light tokens
  after-light/    this worktree, Jira light --ds-* values injected
  after-dark/     this worktree, Jira dark --ds-* values injected
  after-dark-fb/  this worktree, `prefers-color-scheme: dark`, no --ds-* values injected.
                  This is the fallback path the panel uses where the host supplies no tokens,
                  so it is the one that catches a light-only palette.

Confidences: the probe runs outside Forge, where @forge/llm does not exist, so it takes the
documented token-ranking fallback and every `conf` is null. Pass --conf KEY=NN to graft the
ones a deploy-path judge produced, e.g. --conf MOBL-74=95 --conf MOBL-71=85.
"""
import argparse
import json
import pathlib
import shutil
import subprocess
import sys

APP = pathlib.Path(__file__).resolve().parent.parent / "app"
STUB = """// Stand-in for @forge/bridge inside the render page.
export const invoke = async () => window.__PANEL_DATA__;
export const router = { open: (url) => { window.__opened = url; } };
"""

# Atlassian's own values, so the injected pages look like the panel inside Jira.
DS_LIGHT = {
    "--ds-text": "#172B4D", "--ds-text-subtle": "#44546F", "--ds-border": "#091E4224",
    "--ds-surface": "#FFFFFF", "--ds-surface-sunken": "#F4F5F7", "--ds-link": "#0052CC",
}
DS_DARK = {
    "--ds-text": "#B6C2CF", "--ds-text-subtle": "#9FADBC", "--ds-border": "#A6C5E229",
    "--ds-surface": "#1D2125", "--ds-surface-sunken": "#22272B", "--ds-link": "#579DFF",
}


def page(src_html, dest, tokens):
    html = pathlib.Path(src_html).read_text()
    html = html.replace(
        '<script src="app.js"></script>',
        '<script src="data.js"></script>\n    <script src="app.js"></script>',
    )
    if tokens:
        css = ":root{" + "".join(f"{k}:{v};" for k, v in tokens.items()) + "}"
        html = html.replace("</head>", f"    <style>{css}</style>\n  </head>")
    pathlib.Path(dest).write_text(html)


def bundle(main_js, stub, out_js):
    esbuild = APP / "node_modules/.bin/esbuild"
    if not esbuild.exists():
        sys.exit("esbuild missing: run `npm install` in app/ first")
    subprocess.run(
        [str(esbuild), str(main_js), "--bundle", "--format=iife", "--target=es2020",
         f"--alias:@forge/bridge={stub}", f"--outfile={str(out_js)}", "--log-level=warning"],
        check=True,
    )


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="panel payload JSON (from tools/panel-probe.mjs)")
    ap.add_argument("--out", default="/tmp/panel-render", help="output directory")
    ap.add_argument("--base", default="origin/main", help="git ref for the before-* variant")
    ap.add_argument("--skip-before", action="store_true", help="only render this worktree")
    ap.add_argument("--conf", action="append", default=[], metavar="KEY=NN",
                    help="graft a judge confidence onto a ticket key")
    args = ap.parse_args()

    out = pathlib.Path(args.out)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    data = json.loads(pathlib.Path(args.data).read_text())
    conf = {}
    for item in args.conf:
        key, _, value = item.partition("=")
        conf[key] = int(value)
    if conf:
        for fix in data.get("fixes", []):
            fix["conf"] = conf.get(fix["key"])
        for person in data.get("people", []):
            for ev in person.get("evidence", []):
                ev["conf"] = conf.get(ev.get("issueKey"))
    (out / "data.js").write_text("window.__PANEL_DATA__ = " + json.dumps(data, ensure_ascii=False) + ";\n")

    stub = out / "stub-bridge.mjs"
    stub.write_text(STUB)

    variants = [
        ("after-light", APP / "src/frontend/panel/index.html", APP / "src/frontend/panel/src/main.js", DS_LIGHT),
        ("after-dark", APP / "src/frontend/panel/index.html", APP / "src/frontend/panel/src/main.js", DS_DARK),
        ("after-dark-fb", APP / "src/frontend/panel/index.html", APP / "src/frontend/panel/src/main.js", None),
    ]

    if not args.skip_before:
        before = out / "before-src"
        for rel in ("app/src/frontend/panel/src/main.js", "app/src/engine.js", "app/src/frontend/panel/index.html"):
            dest = before / rel
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(subprocess.run(
                ["git", "-C", str(APP.parent), "show", f"{args.base}:{rel}"],
                check=True, capture_output=True).stdout)
        variants.insert(0, (
            "before-light",
            before / "app/src/frontend/panel/index.html",
            before / "app/src/frontend/panel/src/main.js",
            DS_LIGHT,
        ))

    for name, src_html, src_js, tokens in variants:
        d = out / name
        d.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(out / "data.js", d / "data.js")
        page(src_html, d / "index.html", tokens)
        bundle(src_js, stub, d / "app.js")
        print(f"{name:16} {d / 'index.html'}")


if __name__ == "__main__":
    main()
