import express from "express";
import path from "node:path";
import apiApp from "../artifacts/api-server/src/app";

/**
 * Vercel entrypoint for the Game-Maker (Express framework).
 *
 * Vercel detects the `express` framework and turns this file into a single
 * serverless Function. It searches for the entrypoint inside the build
 * output directory, so this project sets NO `outputDirectory` in
 * vercel.json (otherwise Vercel only looks inside the static dist folder
 * and fails with "No entrypoint found in output directory").
 *
 * The Function serves everything on the same origin:
 * - the existing API (`/api/healthz`, `/api/race-runs`, `/api/leaderboard`)
 *   via the app in artifacts/api-server/src/app.ts;
 * - the Vite-built game as static files from
 *   artifacts/pursuit-game/dist/public (built by the buildCommand), with
 *   an index.html fallback for non-API paths.
 */
const app = express();

app.use(apiApp);

const publicDir = path.join(
  process.cwd(),
  "artifacts/pursuit-game/dist/public",
);
app.use(express.static(publicDir));
app.use((req, res) => {
  if (req.path.startsWith("/api")) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  res.sendFile(path.join(publicDir, "index.html"));
});

export default app;
