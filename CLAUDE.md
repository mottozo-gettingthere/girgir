# Rules for working on Girgir

## Primary rule: Girgir stays in its own lane

Nothing done for Girgir may affect the owner's other GitHub repositories or
the live domains and businesses on their Cloudflare account. This rule comes
before any task, request or convenience. When a step could touch anything
outside the lanes below, stop and ask the owner first.

**GitHub: only this repository.**
- Read and write only `mottozo-gettingthere/girgir`. Never create, change,
  push to, comment on, or change settings of any other repository,
  organization setting, GitHub App or account-wide setting.
- Workflows in this repository act only on this repository (its releases,
  artifacts and Pages site).

**Cloudflare: only Girgir's own pieces.**
- Allowed to create and change only:
  - the Worker named `girgir-turn` (on `*.workers.dev`), its secrets, and its
    Durable Object class `Room`;
  - the Realtime TURN key named `girgir-test`.
- Never touch zones, DNS records, routes, custom domains, SSL, WAF, rate
  limits, page rules, email, Pages projects, other Workers, KV, R2, D1,
  billing or account members. Never attach `girgir-turn` to one of the
  owner's domains unless the owner asks for that specific domain in their
  own words, and then only a new subdomain that is not already in use.
- The deploy token `girgir-deploy` is deliberately limited to Workers
  Scripts, Account Settings (read) and Realtime, with no zone access. Never
  ask for a broader token.
- Before deleting or replacing anything on Cloudflare, check it is one of
  Girgir's pieces listed above.

**Secrets.** Never put a token, key or password in a file, commit, log,
chat message or PR. Tokens go only into GitHub repository secrets, the
Worker's secrets, or the session's secure credential form.

## Where things are

- `/` Girgir (Wi-Fi mode), `/cell/` Girgir 5G, `android-app/` the Android
  app with both modes, `turn-worker/` the Cloudflare Worker (relay and
  meeting point). See `README.md` and each folder's README.
- The Worker is live at `https://girgir-turn.mottozo.workers.dev`
  (`RELAY_ENDPOINT` in `cell/app.js`).
