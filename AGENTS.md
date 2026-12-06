# Taipei Trash Collection Map

Static React + Vite + MapLibre PWA showing garbage-truck collection points for Taipei, New Taipei, Taichung and Kaohsiung. Hosted on **GitHub Pages** at https://garbage.yukai.dev (see `.github/workflows/deploy.yml`). Data lives on the orphan `data` branch (city files, `meta.json`, `geocode/` caches, `migrations/` ID maps); `main` holds code only. `bun run dump-data` copies what the site needs into `public/` at build time.

## Commands

- `bun install` — install (lockfile is `bun.lock`; CI should use `--frozen-lockfile`)
- `bun run dev` — Vite dev server
- `bun run typecheck` — `tsc --noEmit` over `src/` and `vite.config.ts`
- `bun run lint` — Biome (lint only; formatter off). Bug-class rules are errors, a11y and `any` are warnings to burn down
- `bun run test` — `bun test` over `src/` and `scripts/` (the MCP has its own in `mcp/`)
- `COMPILER_REPORT=1 bun run build` — also lists which components/hooks React Compiler compiled or skipped
- `bun run build` — Vite production build, then `scripts/prerender.ts` writes static city/district schedules and a dated sitemap into `dist/` (requires `bun run dump-data` first)
- `bun run perf` — measure initial bundle sizes and mobile Lighthouse Web Vitals (`scripts/perf/measure.ts`, run in `.github/workflows/perf.yml`; history tracked in `data:perf/history.json`)

## Data pipeline

`.github/workflows/update-data.yml` runs weekly: one matrix job per city runs `scripts/data/update.ts <city>` (`bun run update-data <city>` locally), which fetches every page, joins Taichung/Kaohsiung addresses to the geocode caches on the data branch (`geocode/<city>.json`), and refuses to write if validation fails (record floor, >20% shrink vs. the published file, coordinates outside Taiwan, bad times). A publish job commits the cities that passed, plus `meta.json` (per-city `updatedAt`/`checkedAt`, via `scripts/data/record-meta.ts`), to the `data` branch and dispatches `deploy.yml` only when data files changed. Any failure opens or comments on a `data-pipeline` issue; the next clean run closes it. `data.kcg.gov.tw` only answers Taiwan networks (GitHub runners and Vercel US/HK can't connect), so the `download-kaohsiung` job runs on a self-hosted runner labelled `taiwan` (an Orange Pi) and only downloads the raw file; the GitHub-hosted Kaohsiung job reads it via `KAOHSIUNG_SOURCE_URL=file://…`. Locally the portal is fetched directly. The repo requires approval for workflow runs from outside contributors, since a public repo's self-hosted runner could otherwise run fork PR code. Data-branch files keep upstream shapes; at deploy `scripts/data/publish.ts` compacts them (Taichung: one row per truck visit with compact weekday strings, ~47 → 8 MB), and the adapters accept both shapes, so change them together. `dump-data` also copies the Valhalla route geometries from the data branch to `public/routes/`, minified by `scripts/data/export-routes.ts` (108 → 31 MB); the app fetches them same-origin, and `build-routes-valhalla.yml` dispatches a deploy after rebuilding them. `dump-data` writes `public/data-meta.json` for the site's "資料更新於" label.

## Point IDs

Point IDs are stored by users (starred stops, `?point=` links), so they must stay stable across data refreshes: build them with `stablePointId()` (`src/cities/pointId.ts`) from identifying fields, never from row numbers or ranks (portals renumber every import). `pointId.test.ts` freezes the hash; don't update that snapshot. IDs saved before Nov 2026 are upgraded once on load by `src/utils/legacyPointIds.ts` using `point-ids-v1-*.json` maps stored on the data branch under `migrations/` and copied to `public/migrations/` by `dump-data` (generated once by `scripts/generate-id-migrations.ts`; don't regenerate).

## Street trash bins

A separate map layer for Taipei's pedestrian bins ([data.gov.tw/dataset/121355](https://data.gov.tw/dataset/121355)); other cities: issue #52.

- **Data**: refreshed like a city: `taipei-bins` in `scripts/data/sources.ts` (parsing in `scripts/data/streetBins.ts`: Big5 CSVs, repairs swapped lng/lat and stray parentheses; validation skips the HHMM check via `hasTimes: false`) writes `taipei-street-bins.json` to the data branch, and `dump-data` copies it to `public/`. `kind: "street"` rows are exact kerbside bins (violet dots); `kind: "venue"` rows are MRT stations/parks with a count and approximate position (violet rings).
- **App**: off by default; the choice is saved in `localStorage['layers.streetBins']`, and `?bins=1` turns it on for one visit without saving (toggling drops the param). `src/hooks/useStreetBins.ts` fetches the file only when Taipei is in view and the layer is on, or to count bins for the one-time discovery callout (first-time visitors at zoom ≥ 14). `layers.streetBins.guided` retires all first-time guidance (discovery offer, bin-card tip, re-enable callout) once the toggle or the offer is used. Map glyphs for trucks and bins share the single missing-image resolver in `src/utils/mapIcons.ts`.
- **SEO**: `scripts/prerender.ts` writes `/bins/`, `/bins/taipei/` and `/bins/taipei/<district-slug>/` (skipped if the file isn't published), cross-linked from the Taipei schedule pages, the static and app footers and the homepage `<noscript>`; `/welcome/` has a multilingual "where are the trash cans" section. Map links from these pages use `?bins=1`.
- **MCP**: `find_street_bins` (`mcp/src/bins.ts`) imports `src/utils/streetBins.ts`, which must stay dependency-free.

## MCP server

`mcp/` is a separate Vercel project (Root Directory `mcp`) exposing the data as a read-only MCP server; the web app itself stays on GitHub Pages. It imports the adapters from `src/cities`, so keep adapter changes compatible with both (`setDataBaseUrl` in `BaseAdapter.ts` resolves their root-relative URLs outside the browser; `fetchData({ allDays: true })` skips Taichung's today-only filter). Weekly schedules live in the optional `schedule` field; New Taipei's and Taichung's come from the compact `*Days` fields that `scripts/data/publish.ts` writes into the published JSON; Taipei and Kaohsiung carry the citywide Wed/Sun-off rule. Live at https://mcp.garbage.yukai.dev/mcp. Deploys through Vercel's Git integration: pushes to `main` deploy production and PRs get previews, but the ignore step (`mcp/scripts/should-build.mjs`, which asks GitHub's compare API what changed because the build has no `.git`) skips the build unless `mcp/`, `src/cities`, `src/live`, `src/types.ts`, `src/utils/taipeiTime.ts`, `src/utils/streetBins.ts` or `.vercelignore` changed. It also serves the live-truck proxy (`/live/<city>`, see below). Anything new the MCP imports from `src/` must be added to its `RELEVANT` list, to the root `.vercelignore` allowlist and to `mcp-ci.yml`'s paths. The `data` branch carries `mcp/vercel.json` with `git.deploymentEnabled: false` so its pushes don't trigger (failing) MCP builds. See `mcp/README.md`.

## Live truck positions

New Taipei and Taichung publish live GPS for their trucks; `src/live/feeds.ts` holds the upstream URLs, parsers (drop positions older than 10 minutes) and the join key. The web app can't call New Taipei's feed itself (CORS and a firewall that rejects foreign `Origin`), so `mcp/live.ts` proxies both at `https://mcp.garbage.yukai.dev/live/<city>` with a 30 s CDN cache; the MCP's `get_live_trucks` tool uses the same fetch. Stops carry `vehicleKey` (New Taipei `lineid`, Taichung plate via `normalizePlate`), set by the adapters; `src/live/join.ts` matches trucks to routes and works out which stop a truck is at. `useLiveTrucks` polls every 30 s while the page is visible (`VITE_LIVE_API` overrides the proxy URL for local dev: `bun mcp/dev.ts`). Every other city, and any route whose truck isn't reporting, gets the timetable estimate (`src/live/estimate.ts`), which is always drawn hollow/dashed and labelled 班表預估, never as live. Kaohsiung's feed answers Taiwan IPs only, so it waits for a Taiwan-hosted proxy; Taipei, Changhua and Yunlin publish none.

## Agent discovery metadata

Keep these in sync when tools, cities, data fields or URLs change:

- `public/llms.txt` (site guide + data-file schemas) and `mcp/public/llms.txt` (MCP guide).
- Static schedules live at `/<city>/` and `/<city>/<district-slug>/` (e.g. `/taipei/da-an/`), and the live-GPS vs. timetable-estimate overview lives at `/live/`. Keep stable ASCII district URLs in `scripts/district-slugs.ts`; missing mappings fail the build. City indexes link to full district tables; repeated weekday/type rows are aggregated. The homepage's `<noscript>` links expose the indexes. PWA navigation fallback excludes these static paths. `dist/sitemap.xml` is generated after Vite; do not edit a source sitemap.
- `mcp/server.json` (official MCP Registry manifest) and `mcp/public/server-card.json` (Server Card) must agree on `name`, `version` and `description`; the registry manifest mirrors the card and only adds `remotes`/`icons`/`_meta`. Directory submission steps are in `docs/mcp-directory-submission.md`.
- `public/.well-known/ai-catalog.json` → Server Card at `https://mcp.garbage.yukai.dev/mcp/server-card` (`mcp/public/server-card.json`, served with `application/mcp-server-card+json` by `mcp/vercel.json`). Card fields must agree with the `initialize` response (`serverInfo.name` is `dev.yukai/taipei-trash`; supported protocols are `2025-11-25`, `2025-06-18`, and `2025-03-26`). The current handler does not implement `server/discover`.
- `/welcome/` is a separate Vite entry (`welcome/index.html`, `src/welcome/`): a multilingual landing page. `scripts/prerender.ts` renders `WelcomeApp` to HTML (`react-dom/server`) for `/welcome/` and `/welcome/{zh-tw,en,ja,ko}/` with localized `<html lang>`, title, canonical, OG meta, `og:site_name`, `og:locale:alternate` and JSON-LD (the hreflang targets); the browser hydrates it, so `WelcomeApp`'s first render must not read browser-only state (theme, reduced motion and the browser language are picked up after mount). `/welcome/` is the browser-language x-default: built in zh-TW, it switches after loading. Its "what you'll see" demo (`ProductShowcase.tsx`) draws the stop card and route view with the app's own messages. Copy lives in `src/welcome/i18n.ts`; its city list is tested against the registry, so add new cities there too.
- The site's JSON-LD `SearchAction` targets `?q=`, which `App.tsx` reads and writes; don't advertise URL parameters the app doesn't handle.
- GitHub Pages deploy passes `include-hidden-files: true` so `/.well-known/` ships (artifact action v4+ drops dotfiles by default).

## Languages

The map app and `/welcome/` share `src/i18n/locales.ts` (zh-TW, en, ja, ko). App copy lives in `src/i18n/messages/<locale>.ts`; `zh-TW.ts` is the source and defines the `Messages` type the others must match, so a missing key is a type error. Components read it with `useI18n()`; non-React helpers take the messages as a parameter (`sharePoint`, `truckSummary`). The app's language comes from `?lang=`, then the saved choice (`localStorage.locale`, also written by `/welcome/`'s switcher), then the browser, then zh-TW; crawlers always get zh-TW so search results stay Chinese. Stop data is translated at build time: `scripts/data/translate-stops.ts` (run by `dump-data`) writes `public/i18n/<city>.json` with English for locations, villages, districts and Taipei's route names, using Chunghwa Post's official road and district tables (`scripts/i18n/post-tables.json`, open data) plus address rules (`scripts/i18n/translateLocation.ts`: No./Aly./Ln./Sec., position words) and Pinyin (`pinyin-pro`) for villages. Anything not fully understood (landmarks, temples, descriptive route names) is left out and stays Chinese; there is no machine translation. en/ko show the English with the Chinese underneath (`useStopText`, `StopTextLine`); ja shows the Chinese in Japanese kanji forms (`src/i18n/jpKanji.ts`, generated from OpenCC by `scripts/i18n/generate-jp-kanji.ts`). Search matches the Chinese, English and kanji forms. The footer's city-schedule links stay Chinese because those static pages are Chinese-only. Base-map labels follow the language via `src/utils/mapLabels.ts` (CARTO tiles carry `name:zh-Hant/en/ja/ko`); the satellite view's Esri labels can't be translated. `src/cities/schedule.ts`'s `COLLECTION_TYPE_LABELS` and `weekdayLabel` stay Chinese for the MCP and prerendered pages.

## React Compiler

`vite.config.ts` runs React Compiler 1.0 (stable Babel build) over the app, so new code doesn't need `useMemo`/`useCallback`/`React.memo` for performance; existing ones stay (the compiler respects them) and can go when code is touched. Keep `@babel/core` on ^7: with Babel 8 the compiler (1.0) fails on ordinary destructuring defaults (`.github/dependabot.yml` ignores Babel major bumps; lift that when the compiler supports Babel 8). `@rolldown/plugin-babel` ^0.3 works with Babel 7 and is within plugin-react 6.3's peer range. Code the compiler can't analyze is left unmemoized, silently; check `COMPILER_REPORT=1 bun run build` after big component changes (currently 37 compiled, 3 skipped: `AdSense`, `InstallPrompt`, `useFavorites`; keep `localStorage` try/catch in plain functions outside hooks, as `useStreetBins` does).

## Tooling conventions

Default to using Bun instead of Node.js for scripts and package management. The web app itself is built with **Vite** (not `Bun.serve()` HTML imports).

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.

```ts#index.test.ts
import { test, expect } from "bun:test";

test("hello world", () => {
  expect(1).toBe(1);
});
```

## Cities

`src/cities/cityRegistry.ts` is the single source of truth. Each city is a `CityDataAdapter` subclass in `src/cities/adapters/` that declares `cityId`, `displayName`, `dataUrl`, `bounds` (north/south/east/west) and implements `fetchRawData()` / `mapToUnified()` returning `UnifiedTrashCollectionPoint` (`src/types.ts`). Viewport-based loading (`getCitiesInViewport` in `src/api.ts`) derives from registry bounds, so there is no per-city `if` to edit.

Current adapters: `taipei`, `new-taipei`, `keelung`, `taoyuan`, `hsinchu`, `taichung`, `kaohsiung`, `changhua`, `yunlin`.

### Adding a city

1. Create `src/cities/adapters/<City>Adapter.ts` extending `CityDataAdapter` (bounds can be derived from Taiwan.TopoJSON `topojson/counties.json`, https://github.com/jason2506/Taiwan.TopoJSON).
2. Export it from `src/cities/adapters/index.ts`.
3. Add the id to the `City` union and register it in `src/cities/cityRegistry.ts`.
4. Add the fetch step to `.github/workflows/update-data.yml` and the file to `scripts/dump-data.sh`.
   Add district slugs in `scripts/district-slugs.ts`, a homepage `<noscript>` city link, and a PWA navigation fallback exclusion in `vite.config.ts` for the static schedules.
5. Verify: bounds on the map, data loads when the viewport intersects the city, multi-city loading, and the `MIN_DATA_LOAD_ZOOM` restriction.

More detail: `src/cities/README.md`, `docs/adding-new-city-data.md`, `docs/data-fetching-mechanism.md`, `docs/EXTENDING-ROUTES-TO-NEW-CITIES.md`.
