import express from "express";
import apiApp from "../artifacts/api-server/src/app";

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
 * The middleware params use minimal structural types on purpose: Vercel's
 * function typecheck resolves Express's own Request/NextFunction types
 * inconsistently (it reported `url` as missing on Request), so this file
 * must not depend on them.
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
