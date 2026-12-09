import express, { type NextFunction, type Request, type Response } from "express";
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
 */
const app = express();

app.use((req: Request, _res: Response, next: NextFunction) => {
  if (req.url === "/api" || req.url.startsWith("/api/")) {
    next();
    return;
  }
  req.url = `/api${req.url.startsWith("/") ? req.url : `/${req.url}`}`;
  next();
});
app.use(apiApp);

export default app;
