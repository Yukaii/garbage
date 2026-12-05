// Vercel function entry for /live/<city>. Bundled by `npm run build` (esbuild → dist/live.js) for the
// same reason as api/mcp.js, and committed for the same reason: Vercel validates `functions` before building.
export { GET, OPTIONS } from '../dist/live.js';
