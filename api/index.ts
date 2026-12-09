import express from "express";
import apiApp from "../server-bundle/app.mjs";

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
 * arrives unchanged. The middleware below also tolerates a stripped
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
 */
const app = express();

app.use((req: { url?: string }, _res: unknown, next: () => void) => {
  const url = req.url ?? "/";
  if (url === "/api" || url.startsWith("/api/")) {
    next();
    return;
  }
  req.url = `/api${url.startsWith("/") ? url : `/${url}`}`;
  next();
});
app.use(apiApp);

export default app;
