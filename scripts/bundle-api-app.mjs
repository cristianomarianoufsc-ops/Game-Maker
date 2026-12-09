import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Bundles the Express API app (artifacts/api-server/src/app.ts) into a
// plain .mjs file so Vercel's function file (api/index.ts) can import it
// without pulling the whole TypeScript source tree into Vercel's own
// function typecheck (which uses node16 resolution and fails on the
// api-server sources). Same esbuild + pino setup as
// artifacts/api-server/build.mjs. Run by vercel.json's buildCommand
// before the typechecks.
globalThis.require = createRequire(import.meta.url);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const apiServerRequire = createRequire(
  path.join(repoRoot, "artifacts/api-server/package.json"),
);
const { build: esbuild } = apiServerRequire("esbuild");
const esbuildPluginPino = apiServerRequire("esbuild-plugin-pino").default;

await esbuild({
  entryPoints: [path.join(repoRoot, "artifacts/api-server/src/app.ts")],
  platform: "node",
  bundle: true,
  format: "esm",
  outfile: undefined,
  outdir: path.join(repoRoot, "server-bundle"),
  outExtension: { ".js": ".mjs" },
  logLevel: "info",
  banner: {
    js: "import { createRequire } from 'node:module'; globalThis.require = createRequire(import.meta.url);",
  },
  plugins: [esbuildPluginPino({})],
});
console.log("api bundle written to server-bundle/app.mjs");
