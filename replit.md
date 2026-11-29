# Wrldify

A fan-built catalog and music player for browsing Juice WRLD's albums, eras, songs, lyrics, and personal listening library.

## Run & operate

- The web preview runs `pnpm --filter @workspace/juice-wrld-vault run dev`.
- `pnpm --filter @workspace/juice-wrld-vault run typecheck` checks the app.
- `pnpm --filter @workspace/juice-wrld-vault run test` runs the app tests.
- `pnpm --filter @workspace/juice-wrld-vault run build` creates the production build.
- The app reads from the public Juice WRLD API at `https://juicewrldapi.com/juicewrld`.

## Where things live

- `artifacts/juice-wrld-vault/src/routes/` — home and music destination pages; route files generate `src/routeTree.gen.ts`.
- `artifacts/juice-wrld-vault/src/lib/api.ts` — API client and the app's normalized music data types.
- `artifacts/juice-wrld-vault/src/lib/catalog.ts` — curated era/category display metadata.
- `artifacts/juice-wrld-vault/src/player/` — audio queue, playback state, liked songs, and recent contexts.
- `artifacts/juice-wrld-vault/src/components/layout/` — responsive app shell and player surfaces.
- `artifacts/juice-wrld-vault/src/components/music/` — reusable albums, covers, and track-list components.

## Architecture

- Catalog and audio data come from a public, read-only API in the browser.
- Clerk handles account sign-in; the app database stores each account's profile name, liked tracks, recent listening contexts, and playback volume, keyed by Clerk user ID.
- Guests can browse and play without an account; guest likes and recents remain in browser storage and merge into the account at first sign-in.
- Album artwork uses source URLs from the public API directly, with no image-proxy dependency.
- Keep route definitions in `src/routes/`; the TanStack Router Vite plugin generates the route tree.

## Product

The app includes a searchable catalog, album/era/category collections, song details and lyrics, a responsive player, a queue, and a synced personal library for signed-in accounts.

## Gotchas

- Do not edit `src/routeTree.gen.ts` by hand; run the app or build after adding routes.
- The external API may rate-limit or omit audio/lyrics for individual songs. Show those states clearly and don't invent replacement data.
- No credentials are required for the public API.
