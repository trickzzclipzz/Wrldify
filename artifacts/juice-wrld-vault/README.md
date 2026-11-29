# Wrldify

A fan-built music catalog and player for exploring Juice WRLD's albums, eras, songs, lyrics, and vault tracks. Play surfaced audio, build a queue, shuffle, repeat, and save a personal library.

Catalog and audio data come from the public API at [juicewrldapi.com](https://juicewrldapi.com). Guest likes and listening history stay in browser storage. Signed-in accounts use Clerk, while profile name, liked tracks, recent listening contexts, and volume preference are stored in the app's PostgreSQL database and sync across sessions.

## Run

The Replit preview starts the app with:

```bash
pnpm --filter @workspace/juice-wrld-vault run dev
```

Other checks:

```bash
pnpm --filter @workspace/juice-wrld-vault run typecheck
pnpm --filter @workspace/juice-wrld-vault run test
pnpm --filter @workspace/juice-wrld-vault run build
```

## Project notes

- Routes live in `src/routes/`; the TanStack Router Vite plugin generates the route tree.
- API types and URL helpers live in `src/lib/api.ts`.
- App behavior and completed scope are tracked in [PLAN.md](PLAN.md).
- Album covers load directly from the public API; the app does not rely on an image-proxy service.
