# Online NHL Player Search

A full-stack web application for searching and viewing NHL player profiles and statistics, built with [React Router 7](https://reactrouter.com/) and deployed on [Cloudflare Workers](https://workers.cloudflare.com/). Original version was handbuilt, and this iteration is heavily AI-assisted by Cursor.

## Features

- 🏒 Search for any active NHL player by name, with or without accents
- 📊 See the current season, career totals and last 5 seasons, playoffs included
- 🃏 Collectible card in the team's colours, which flips over on phones
- 📱 Works on computers, tablets and phones

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 20 or later
- npm (comes with Node.js)

### Installation

Clone the repository and install dependencies:

```bash
git clone https://github.com/ouzei77/online-nhl-player-search.git
cd online-nhl-player-search
npm install
```

### Development

Start the local development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

The Cloudflare Workers environment is emulated locally by Miniflare (built into Wrangler), so no Cloudflare account is required to run the app locally.

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start the development server with HMR |
| `npm test` | Run the tests |
| `npm run typecheck` | Check the types |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build locally |
| `npm run deploy` | Build and deploy to Cloudflare Workers |
| `npm run cf-typegen` | Regenerate TypeScript types from `wrangler.json` bindings |
| `npm run check` | Type-check, test, build and dry-run deploy. GitHub runs this after every push. |

## Project Structure

```
online-nhl-player-search/
├── app/            # The page: React Router, components, styles
├── workers/        # The Worker: serves the page and the data under /nhl/
├── shared/         # Types both sides use
├── test/           # Tests, and recorded answers from the NHL
├── docs/           # Architecture, and the NHL's landing endpoint
├── public/         # Static files
├── GLOSSARY.md     # The words the project uses
└── wrangler.json   # Cloudflare Workers configuration
```

For a deeper explanation of how the pieces fit together, see [docs/architecture.md](docs/architecture.md).

## How It Works

1. You type a name, and the page asks the Worker for matching players.
2. The Worker asks the NHL's search and returns the active players who match.
3. You choose one. The Worker fetches the player's statistics from the NHL, adds up seasons split by trades, and returns them.
4. The page shows the statistics and the card.

## Deployment

The app is at https://online-nhl-player-search.a7f9c2d4.workers.dev. Cloudflare publishes a new version when `main` changes on GitHub. It runs `npm run check` first, and a failure leaves the old version online.

`npm run deploy` publishes from your own computer. It doesn't work in Claude's cloud sessions, where the file upload to Cloudflare fails. To publish your own copy, [create a free Cloudflare account](https://dash.cloudflare.com/sign-up) first.

To upload a preview version without promoting it to production:

```bash
npx wrangler versions upload
npx wrangler versions deploy
```

## Styling

The project uses [Tailwind CSS v4](https://tailwindcss.com/) via the `@tailwindcss/vite` plugin.

---

Built with ❤️ using React Router and Cloudflare Workers.
