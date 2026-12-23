# Architecture

One Cloudflare Worker serves both the page and the data behind it. There is no database: everything comes from the NHL's public servers when it is asked for.

```
Browser ──► workers/app.ts
              ├─ /nhl/*  ──► workers/nhl-api.ts ──► workers/nhl/ ──► the NHL's servers
              └─ the rest ─► React Router, which renders app/routes/player.tsx
```

The page itself is rendered empty on the server. Searching and showing players happens in the browser, which asks the Worker for JSON.

## Where things are

| Place | What it does |
|-------|--------------|
| `shared/player.ts` | What the Worker tells the page about players. Both sides use these types. |
| `workers/app.ts` | Entry point: sends each request to the data side or to the page. |
| `workers/nhl-api.ts` | The web side of `/nhl/*`: addresses, status codes, CORS, the limit per visitor. |
| `workers/nhl/search.ts` | Finds the players who match what was typed. |
| `workers/nhl/player.ts` | Turns the NHL's landing page into a profile and statistics. Adds up seasons split by trades. |
| `workers/nhl/teams.ts` | Team names and abbreviations, remembered for a day. |
| `workers/nhl/servers.ts` | The only file that knows the NHL's addresses and answers. |
| `app/routes/player.tsx` | The page. |
| `app/player-client.ts` | How the page asks the Worker, and which names it accepts. |
| `app/components/` | Search form, card, statistics, loading screen. |

## The Worker's answers

| Request | Answer |
|---------|--------|
| `GET /nhl/search-player?name=hughes` | `{ candidates: Candidate[] }`, or 404 when nobody matches |
| `GET /nhl/player-data?playerId=8478402` | `Player`, or 404 when there is no such player |

Each visitor can ask 60 times a minute (`NHL_LIMIT` in `wrangler.json`); after that the answer is 429.

## The NHL's servers

They are public but undocumented, so they can change without notice.

| Server | Used for |
|--------|----------|
| `search.d3.nhle.com` | The search behind NHL.com. Knows who is active, and doesn't mind missing accents. |
| `api-web.nhle.com` | A player's landing page, described in [nhl-api-landing-endpoint.md](nhl-api-landing-endpoint.md). |
| `api.nhle.com` | The list of teams, earlier names included. |
| `assets.nhle.com` | Headshots and logos, which the browser loads directly. |

If the team list can't be reached, the app shows abbreviations or nothing in its place. The rest still works.

## Tests

`npm test` replaces only the NHL's servers, with real answers recorded in `test/fixtures/`:

- `test/nhl-api.test.ts` asks the Worker, the way the page does.
- `test/page.test.tsx` uses the page, the way a visitor does, with the real Worker code behind it.

## Settings

`wrangler.json` holds them. `CLIENT_ORIGIN` says which other websites may use `/nhl/*` from a browser; `*` means all of them. After changing the file, run `npm run cf-typegen`.
