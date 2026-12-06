# Taiwan Garbage Truck Map — MCP Server

Read-only [Model Context Protocol](https://modelcontextprotocol.io) server for the garbage-truck dataset powering [garbage.yukai.dev](https://garbage.yukai.dev). Built on `mcp-handler` 2.x and `@modelcontextprotocol/server` 2.x, exposing a single stateless Streamable HTTP endpoint supporting MCP protocol versions `2025-11-25`, `2025-06-18`, and `2025-03-26`.

The server reuses the web app's city adapters (`../src/cities`), keeping field mappings identical across the site and MCP responses. Data is fetched from the published JSON files (`DATA_BASE_URL`, defaulting to `https://garbage.yukai.dev`) and cached in memory for one hour per warm instance. Cities load lazily on demand (Taichung's compacted dataset is ~8 MB raw / ~0.64 MB gzipped).

## Tools

| Tool | Purpose |
|---|---|
| `list_cities` | List supported cities, their IDs, and geographic bounding boxes |
| `find_nearby_points` | Find stops within 50–2,000 m of a coordinate, sorted nearest first |
| `search_points` | Search stops in a city by district, village, road, or route keyword (`台`/`臺` normalized) |
| `get_schedule` | Retrieve a stop along with stops on its route in order (paginated via `limit`/`offset`, centered on the target stop by default) |
| `get_live_trucks` | Live truck positions for New Taipei or Taichung, optionally nearest a coordinate |
| `find_street_bins` | Public trash cans (Taipei's pedestrian street bins and MRT/park venues) within 50–2,000 m of a coordinate, nearest first |

All tools are annotated read-only and return `structuredContent` alongside a compact plain-text summary. All times are in `Asia/Taipei`.

Each stop includes a weekly `schedule` (`collectionType` → ISO weekdays, `1`=Mon … `7`=Sun) and a `servesToday` boolean computed in Taiwan time. **New Taipei**, **Keelung**, **Taoyuan**, **Hsinchu City**, **Taichung**, **Changhua**, and **Yunlin** carry per-stop weekday schedules from published government data; **Taipei** and **Kaohsiung** apply the citywide rule (no collection on Wednesday or Sunday). Unlike the web app's default "today only" view for Taichung, the MCP server loads adapters in `allDays` mode so agents can answer questions about any day of the week.

## Live truck positions (`/live/<city>`)

The same Vercel project serves `GET /live/new-taipei` and `GET /live/taichung` (`live.ts`, bundled to `dist/live.js` and re-exported by the committed `api/live.js`). It fetches the city's open-data GPS feed (`src/live/feeds.ts`, shared with the web app so the join keys can't drift), keeps trucks that reported in the last 10 minutes, and answers with `Cache-Control: s-maxage=30, stale-while-revalidate=30` and `Access-Control-Allow-Origin: *`. The CDN therefore asks each city about twice a minute however many people have the map open. New Taipei's feed can't be called from browsers (CORS allows only `data.ntpc.gov.tw`, and its firewall rejects foreign `Origin` headers), which is why a proxy exists at all. Upstream failures return a 502 cached for 10 s; the map then falls back to timetable estimates.

Kaohsiung also publishes a feed (`openapi.kcg.gov.tw/Api/Service/Get/aaf4ce4b-4ca8-43de-bfaf-6dc97e89cac0`, every minute), but it only answers Taiwan IP addresses, so it needs a proxy hosted in Taiwan (e.g. Cloud Run in `asia-east1`) before it can be added to `LIVE_CITIES`.

## Development

```bash
cd mcp
bun install
bun test            # query logic + adapter schedule tests
bun run typecheck
bun dev.ts          # http://localhost:3939/api/mcp and /live/<city>
```

Test interactively with MCP Inspector:
```bash
npx @modelcontextprotocol/inspector
```
Then connect to `http://localhost:3939/api/mcp`.

## Deployment (Vercel)

This directory is deployed as a standalone Vercel project (`taipei-trash-mcp`), separate from the GitHub Pages web app. The serverless function is bundled with esbuild at build time (`bun run build` → `dist/handler.js`, re-exported by the committed `api/mcp.js`, which must exist in Git because Vercel validates `functions` before building) so that extensionless TypeScript imports in `../src/cities` resolve cleanly in Node ESM. Pushes to `main` deploy production through Vercel's Git integration; the ignore step (`scripts/should-build.mjs`) skips builds when nothing the server uses changed. It checks GitHub's compare API rather than `git diff`, since the build has no `.git`, and builds whenever it can't tell. The `data` branch disables Vercel deployments with its own `mcp/vercel.json`. Manual fallback: `vercel deploy --prod` from the repo root.

To deploy from the **repository root** (`.vercelignore` keeps the upload minimal):

1. Import the repository in Vercel and set **Root Directory** to `mcp`.
2. Leave **Include source files outside of the Root Directory** enabled (default) so the build can import `../src/cities`.
3. Add the custom domain (`vercel api /v10/projects/<id>/domains -X POST -F name=mcp.garbage.yukai.dev`) and configure the `CNAME` and `_vercel` `TXT` records at your DNS provider.
4. Optional environment variables: `DATA_BASE_URL`, `MCP_ALLOWED_ORIGINS` (comma-separated allowlist for browser clients).
5. Rate limiting is enforced via a Vercel Firewall rule (`mcp-rate-limit`: 60 requests/min per IP on `/api/mcp` and `/mcp`).

Production endpoint: **https://mcp.garbage.yukai.dev/mcp** (also accessible at `/api/mcp`; fallback `https://taipei-trash-mcp.vercel.app`). For stdio-only clients, use `npx mcp-remote https://mcp.garbage.yukai.dev/mcp`.

## Discovery Endpoints

- `/mcp/server-card` — [MCP Server Card](https://github.com/modelcontextprotocol/experimental-ext-server-card) (SEP-2127), served as `application/mcp-server-card+json` from `public/server-card.json`.
- `/.well-known/ai-catalog.json` — [AI Catalog](https://github.com/Agent-Card/ai-catalog) entry pointing to the Server Card (also hosted on `https://garbage.yukai.dev`).
- `/llms.txt` — plain-text guide for LLMs.

## Directory Listings

- `server.json` — the [official MCP Registry](https://registry.modelcontextprotocol.io) manifest for this remote-only server. It mirrors `public/server-card.json` (same `name`, `version`, `title`, `description`, repository and remote URL) so the two never disagree.
- Publish it with the official CLI (namespace `dev.yukai/*` requires DNS or HTTP verification of `yukai.dev` — GitHub OAuth only grants `io.github.*/*`):

  ```bash
  mcp-publisher validate server.json
  mcp-publisher login dns --domain yukai.dev --private-key "$PRIVATE_KEY"
  mcp-publisher publish server.json
  ```

- Step-by-step submission notes for the official registry, Smithery, Glama, PulseMCP, mcp.so and awesome-remote-mcp-servers (including the copy to paste and the manual account/DNS steps) live in [`docs/mcp-directory-submission.md`](../docs/mcp-directory-submission.md).

## Security Notes

- **No authentication**: all underlying data is public government open data and every tool is strictly read-only.
- **Origin check**: requests carrying an `Origin` header are rejected with `403` unless the origin is listed in `MCP_ALLOWED_ORIGINS`, per the MCP transport specification. Native and server-side clients do not send an `Origin` header.
