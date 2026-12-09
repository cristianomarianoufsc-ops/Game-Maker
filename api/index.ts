/**
 * Vercel Serverless Function for the Game-Maker API.
 *
 * Canonical Vercel layout for a static site + API: the Vite-built game is
 * served as static files from the build output (vercel.json
 * `outputDirectory`), and every `/api/*` request is rewritten to this
 * function (vercel.json `rewrites`), which runs the existing Express app
 * from artifacts/api-server/src/app.ts (routes `/api/healthz`,
 * `/api/race-runs`, `/api/leaderboard`).
 *
 * The function receives the original request path, so `/api/race-runs`
 * arrives unchanged. The handler below also tolerates a stripped
 * prefix (arriving as `/race-runs`), re-adding `/api` before the app.
 *
 * Requires DATABASE_URL (Postgres) at runtime: the bundled API app
 * throws on import without it, so the function (and the ranking) only
 * work once the database is connected.
 *
 * The API app itself is NOT imported from the TypeScript source: it is
 * pre-bundled into server-bundle/app.mjs by scripts/bundle-api-app.mjs
 * (run by the buildCommand). Vercel's function typecheck uses node16
 * resolution and fails on the api-server sources, so the function file
 * must only import the plain .mjs bundle.
 *
 * The bundle MUST be loaded with a dynamic import() below, not a static
 * import: Vercel compiles this file to CommonJS
 * (/var/task/api/index.js), and require() of an ES Module (.mjs) fails
 * at runtime with ERR_REQUIRE_ESM. The dynamic import keeps the bundle
 * as an ES Module and works from CommonJS. The loaded app is cached in
 * the module scope, so warm invocations reuse it.
 */

type MinimalRequest = { url?: string };
type MinimalResponse = unknown;
type RequestHandler = (req: unknown, res: unknown) => void;

let cachedApp: RequestHandler | null = null;

async function loadApp(): Promise<RequestHandler> {
  if (cachedApp !== null) {
    return cachedApp;
  }
  const mod = await import("../server-bundle/app.mjs");
  cachedApp = mod.default as RequestHandler;
  return cachedApp;
}

export default async function handler(
  req: MinimalRequest,
  res: MinimalResponse,
): Promise<void> {
  const app = await loadApp();
  const url = req.url ?? "/";
  if (url !== "/api" && !url.startsWith("/api/")) {
    req.url = `/api${url.startsWith("/") ? url : `/${url}`}`;
  }
  app(req, res);
}
