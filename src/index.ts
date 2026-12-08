import express from "express";
import apiApp from "../artifacts/api-server/src/app";

/**
 * Vercel entrypoint for the Game-Maker API.
 *
 * Vercel turns an Express app into a single serverless Function when a file
 * that imports `express` lives at `src/index.ts` (or `app`/`server`) and
 * exports the app as its default export — see
 * https://vercel.com/docs/frameworks/backend/express (the official example
 * keeps the whole app in `src/index.ts`; here the app already exists in
 * artifacts/api-server/src/app.ts, so this file only mounts it).
 *
 * The existing routes (/api/healthz, /api/race-runs, /api/leaderboard) are
 * unchanged, and the game itself is served as static files from the Vite
 * build output (vercel.json `outputDirectory`). The `express` import is
 * used to create the outer app that mounts the existing one.
 */
const app = express();
app.use(apiApp);

export default app;
