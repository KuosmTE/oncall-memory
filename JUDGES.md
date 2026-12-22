# On-Call Memory — judge instructions

This is the "instructions to get the app working in a judge's environment" the rules ask for. Expected
time: 2 minutes to install, 5 minutes to see everything.

Demo video (2:33): <https://youtu.be/x0sq5_aIQGs> · Devpost entry: <https://devpost.com/software/on-call-memory>

## 1. Install

1. Open the installation link: <https://developer.atlassian.com/console/install/d0c1b623-3512-4219-8760-0b15e2bd80b2?signature=AYABeFq1Aj9aU7JxnPDK%2Bb%2Byd2oAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBQDSyVvkl0DBHc9O6Pu52iAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMhNTQekLfpI28b1HAIBEIA7ekIBfFjEh198k9dCzzCMS5N5onSQhldAcDWzoZmCrV9ZwPoZhc01FdEuJ6%2BwLoLQ4HdvhOTHSFuhLXYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHq41yUIR268N5FuX6jNtVvAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQM1aZzZPO9G9VPNJWGAgEQgDvb2IKoLfnKj3P3q4pXeniaKAWK4UAe%2BOR16uA50RKnnCJBuaYqOTSye88PkKxhgfCuMrnfsHjWB8pMIAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVi2AV9NUJZ3IIqtaEtfD38AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwysmZPIAp8n6iPgAQCARCAO4jX8q9YMjJLeZpLMUlKi9nbFUU1WHAWh08xknTuIm0Rzx938dut%2F%2FASks2dirdydwb4P8dJLXGPWwV9AgAAAAAMAAAQAAAAAAAAAAAAAAAAAJyqQpsyi4XJPBFPYk0WqMf%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLfQeOkYIhUcrQfDgx8vWgTeLHdacrmayL1xpU4fkQlpT7JCWVByl8KkYehqCqTZYL2WooTkWqduVz6Z4R%2BEk6TlRo%3D&product=jira> — regenerate it in the
   [developer console](https://developer.atlassian.com/console/myapps/d0c1b623-3512-4219-8760-0b15e2bd80b2)
   → Distribution if it has expired; the link is invalidated each time sharing is re-saved.
2. Sign in as a site admin of any Jira Cloud site you can install apps on. A free developer site works.
3. Approve the scopes: `read:jira-work`, `write:jira-work`. The app reads issues and writes exactly one
   comment (the radar) on a newly created issue.
4. The app uses the Forge LLM API, billed to the vendor's Developer Space — nothing is billed to your
   site. Approve the AI consent if your site prompts for it.

## 2. See the panel

Open any Jira issue that has history — resolved issues in the same project, with assignees and
comments — then **View app actions** → **On-Call Memory**. The panel opens above Activity; it is a
menu item in the new issue view, not a right-hand-column section.

If your site is brand new and has no history, create a project with sample data first (Projects →
Create project → the "Mobile Dev" style sample): the app answers from *your* project's past, so a site
with nothing resolved can only show the empty state.

Expected: up to three people, each with `resolved: PROJECT-123 (90%)` style receipts — the kind, the key,
and the judge's own confidence that this is the same failure mode — an issue key
and a date. When one person's evidence covers every matched issue, a
`Single owner: … holds every receipt (n of n)` line appears, and a **Draft the ask** button sits under
the top person.

An issue with no matching history shows the empty state (what was searched, and that nothing matched).
That is the honest answer, not a broken panel.

## 3. See the radar

Create an issue in a project where similar issues were resolved before, with a summary that describes
the failure ("Checkout fails after the morning deploy"). The platform can lag up to three minutes.

Expected: one comment from the app, citing the previous issues with the person who resolved, diagnosed
or closed each, the people to ask with their receipts, and the single-owner line when it applies.

## 4. Ask it in chat

Jira → **Rovo** → agent switcher → **On-Call Memory** → "Who should I ask about PROJECT-123?"
Expected: names with issue keys, and a closing sentence about the scope of what was searched.

## 5. Use it from outside Atlassian

Needs a site admin for the toggle, once:

1. Admin → **Apps → Sites → your site → Connected apps → On-Call Memory → Tools**: enable both tools.
2. In any MCP client:

   ```
   claude mcp add --transport http oncall https://mcp.atlassian.com/forge/d0c1b623-3512-4219-8760-0b15e2bd80b2
   ```

3. Connect, approve OAuth, pick your site, then ask the same question. The two tools are `who-knows`
   and `has-happened-before`.

The app ships a `SKILL.md` for third-party agents that describes when to call which tool and how to
read the receipts.

## 6. What to expect, and what not to

- Nothing is stored; every answer is a fresh read of Jira.
- The radar comments once, on creation, and never edits, assigns or transitions anything.
- If the LLM judge is unavailable, token ranking answers instead and the card still renders — a
  fallback, not a failure.
- The public demo corpus is synthetic (30 seeded incidents); on your own project the answers are as
  good as your history, and every name carries a key you can click.

## Demo site (optional)

<https://one-atlas-boys.atlassian.net> → project **MOBL** → issue **MOBL-122** is the issue the video
opens. Access on request: comment on the Devpost submission with the Atlassian account email you will
use.
