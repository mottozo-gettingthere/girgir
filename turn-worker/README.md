# Girgir 5G Worker (Cloudflare): meeting point and relay

A small Cloudflare Worker that Girgir 5G uses for two things. Both are
included in Cloudflare's free plans at family scale.

- **The meeting point.** Two paired phones leave each other sealed notes
  here, saying how to reach each other right now. This gives:
  - **one-link invites:** the other person opens the link and taps Join, with
    no reply to send back;
  - **calls that come back by themselves** after a phone moves between Wi-Fi
    and mobile data, goes through a tunnel or loses signal, on the same call
    with nothing to tap.

  The notes are encrypted on the phones with a key that only the invite link
  carries. The Worker sees a room number and unreadable text, keeps only the
  latest note from each side, and forgets the room a day after the last one.
  The voice never goes through it.

- **The relay.** Some mobile networks will not let two phones reach each other
  directly. For those the voice goes through a Cloudflare TURN relay, still
  encrypted end to end; the relay only forwards packets. The TURN key cannot
  go in the app, which is a public web page, so the Worker holds it as a
  secret and hands each pairing credentials that expire after 6 hours.

- **Household rooms.** Up to 8 phones of one household meet in a room of
  their own (`/house/<id>?id=<member>`): each note goes to one member or to
  everyone and is kept for whoever connects later, until 3 days after it was
  last sent, however often the room is visited. Sealed on the phones with
  the household's key, like the pair notes.

The relay is optional. Without its secrets, the meeting point still works and
phones use direct routes only.

- **Ringing a closed website app.** `POST /ring` also takes a browser's own
  address (`wp:...`: Apple, Google or Mozilla, nobody else) and seals the
  wake-up for that phone. `GET /wakekey` gives the public half of the signing
  key; the Worker makes that key itself on first use and keeps it, so there is
  nothing to set up.

## Set it up once (about 10 minutes, all in a browser)

GitHub deploys the Worker for you; nothing needs installing on a computer.

1. **Find your account ID.** In the Cloudflare dashboard, open **Workers &
   Pages**. The **Account ID** is on the right. Copy it.

2. **Make a deploy token.** Go to **My Profile → API Tokens → Create Token**,
   choose **Start from scratch**, your account only and no domains (zones),
   and just two permissions: **Workers Scripts: Edit** and **Account Settings:
   Read**. Not the *Edit Cloudflare Workers* template: it reaches your
   domains. Set it to end in a year, create it and copy it; it is shown only
   once.

3. **Optional, the relay: make a TURN key.** Open **Realtime** (named *Calls*
   on some accounts), then **TURN Server**, then **Create**, and name it
   `girgir-test`. Copy the **Turn Token ID** and the **API Token**.

4. **Add them to GitHub.** In this repository, open **Settings → Secrets and
   variables → Actions → New repository secret**, and add:
   - `CLOUDFLARE_ACCOUNT_ID`: from step 1
   - `CLOUDFLARE_API_TOKEN`: from step 2
   - `TURN_KEY_ID` and `TURN_KEY_API_TOKEN`: from step 3, if you made it

5. **Deploy.** Open **Actions → Worker → Run workflow**. When it finishes, the
   *Deploy* step's log shows the Worker's address, something like
   `https://girgir-turn.<your-subdomain>.workers.dev`.

6. **Point the app at it.** Set `RELAY_ENDPOINT` near the top of
   `src/app/01-start.js` to that address, `npm run build`, then push. (Or tell Claude the address.)

From then on, every change to this folder on `main` deploys by itself, and the
run turns red if it could not. To renew the token, make a new one (step 2),
replace the `CLOUDFLARE_API_TOKEN` secret, and run step 5 again.

### Optional extras

- **Your own test subdomain.** In the Worker's **Settings → Domains &
  Routes → Add → Custom domain**, enter for example
  `girgir-test.yourdomain.com` (the domain must be on the same account). Then
  use that address in step 6.
- **A rate limit.** In your domain's **Security → WAF → Rate limiting
  rules**, limit the Worker's address to about 60 requests a minute per IP.
  The Worker only answers pages from GitHub Pages and the apps (Android and
  iPhone/iPad), but a script can fake that header.

## Checking it

```
curl -X POST -H "Origin: https://mottozo-gettingthere.github.io" https://<worker address>/
```

- `{"iceServers":[...],"ttl":21600}`: the relay works.
- `503 relay not configured`: the meeting point is up, the relay secrets are not set.
- `502`: Cloudflare refused the TURN key.

## Deploying by hand instead

On a computer with Node: `cd turn-worker && npx wrangler deploy`, then
`npx wrangler secret put TURN_KEY_ID` and the same for `TURN_KEY_API_TOKEN`.
A Claude cloud session deploys with `CLOUDFLARE_API_TOKEN=proxy-injected`; that
stand-in works only there, not on a Mac.

## Testing from a computer

`npx wrangler dev --var EXTRA_ORIGINS:http://localhost:8777` runs it locally,
meeting point included, for a copy of the app served at
`http://localhost:8777` (`PORT=8777 npm run serve`). Point the page at it
with `window.GIRGIR_ENDPOINT = 'http://localhost:8787'` before `app.js` loads.

## Revoking

Delete the Worker, or the deploy token, in the dashboard. Delete or roll the
TURN key to stop the relay. Without the Worker, the app goes back to two-way
codes and direct routes only.

## Live

Deployed at `https://girgir-turn.mottozo.workers.dev` with the TURN key
`girgir-test`. Checked live: the relay hands out TURN credentials
(`turn:` and `turns:` on ports 3478, 5349, 443 and 80), a foreign origin gets
`403`, and the meeting point keeps, forwards and replays notes, answers
`ping` and refuses a foreign origin or a malformed room.

Girgir's pieces on Cloudflare are only this Worker (with its Durable Object
`Room`) and that TURN key. See the primary rule in `CLAUDE.md`.
