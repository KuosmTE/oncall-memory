# P7b — panel presentation (E1–E5)

Screenshots for `docs/P7-visual-plan.md` §2, all of MOBL-122, all at **380px viewport** (the Jira
panel width) and DPR 2, so they are 760px wide at 100% zoom.

| file | what it is |
|---|---|
| `before-light.png` | the panel at P7a (`1305b37`), Jira light tokens — the state this card changes |
| `after-light.png` | this branch, Jira light tokens |
| `after-dark.png` | this branch, Jira dark tokens |
| `before-dark-fallback.png` | P7a in a dark context where the host supplies **no** `--ds-*` values — `#172b4d` on `#1d2125`, 1.15:1 |
| `after-dark-fallback.png` | this branch, same context, now 12.64:1 (the dark token fallbacks) |

Both themes are the real bundle built by esbuild from `index.html` + `main.js`. The panel calls
`invoke("panelData")` through `@forge/bridge` and lives behind a site login, so the bundle is
built with that one module aliased to a stub returning real resolver output
(`tools/panel-probe.mjs MOBL-122`), with the filmed take's judge confidences grafted on
(MOBL-74 95 · MOBL-71 85 · MOBL-191 78 · MOBL-70 72): the probe runs outside Forge, where
`@forge/llm` does not exist, so it takes the documented token-ranking fallback and carries none.

## Reproducing

```sh
node tools/panel-probe.mjs MOBL-122 > /tmp/mobl122.json        # needs a Jira session
python3 tools/panel-render.py --data /tmp/mobl122.json --out /tmp/p7b \
    --base 1305b37 --conf MOBL-74=95 --conf MOBL-71=85 \
    --conf MOBL-191=78 --conf MOBL-70=72
```

That writes `before-light/`, `after-light/`, `after-dark/` and `after-dark-fb/` (the last is the
no-host-tokens path — the one that catches a light-only palette). Open any `index.html` at 380px
wide with the browser's colour scheme set to match, or screenshot it headless:

```sh
chrome --headless --window-size=380,1200 --screenshot=/tmp/p7b/after-light.png \
       file:///tmp/p7b/after-light/index.html
```

The `<70` hollow dot does not occur on MOBL-122 (the weakest filmed receipt is 72%), so that band
was checked on a synthetic payload at 62 — see the PR body for the measured border/background
values of all three bands.
