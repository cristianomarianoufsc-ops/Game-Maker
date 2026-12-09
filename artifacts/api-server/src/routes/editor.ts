import { createHash, timingSafeEqual } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { logger } from "../lib/logger";

const router: IRouter = Router();

// Repositório que a Vercel usa para o deploy do jogo — é nele que o
// level-patch.json precisa ser atualizado para a mudança ir ao ar.
const GITHUB_OWNER = "contatonewportgame-code";
const GITHUB_REPO = "game-maker";
const GITHUB_BRANCH = "main";
const PATCH_PATH = "artifacts/pursuit-game/public/level-patch.json";

const MAX_PATCH_BYTES = 200_000;

function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function passwordMatches(provided: unknown, expectedHash: string): boolean {
  if (typeof provided !== "string" || provided.length === 0) return false;
  const providedHash = Buffer.from(sha256Hex(provided), "utf8");
  const expected = Buffer.from(expectedHash, "utf8");
  if (providedHash.length !== expected.length) return false;
  try {
    return timingSafeEqual(providedHash, expected);
  } catch {
    return false;
  }
}

type GithubFileResponse = {
  sha: string;
  content: string;
  encoding: string;
};

async function githubRequest(
  token: string,
  path: string,
  init?: RequestInit,
): Promise<globalThis.Response> {
  return fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init?.headers ?? {}),
    },
  });
}

/**
 * POST /api/editor/level-patch — salva a fase editada no jogo.
 *
 * Substitui o salvar do editor que só existia no Vite dev (Replit):
 * o jogo envia { add, del, checkpoints, poseOverrides?, password } e a
 * rota grava o level-patch.json no repositório que a Vercel publica,
 * via API do GitHub. A Vercel faz o deploy automático e a mudança vai
 * ao ar em poucos minutos.
 *
 * Autenticação: a senha do editor (digitada no jogo) é comparada com o
 * hash SHA-256 guardado em EDITOR_PASSWORD_HASH. O token do GitHub
 * (fine-grained, só Contents do repositório do jogo) fica em
 * GITHUB_EDITOR_TOKEN. Sem essas variáveis a rota responde 503.
 */
router.post("/editor/level-patch", async (req: Request, res: Response) => {
  try {
    const passwordHash = process.env.EDITOR_PASSWORD_HASH;
    const githubToken = process.env.GITHUB_EDITOR_TOKEN;
    if (!passwordHash || !githubToken) {
      res.status(503).json({ error: "editor_not_configured" });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({ error: "invalid_body" });
      return;
    }
    if (!passwordMatches(body.password, passwordHash)) {
      res.status(401).json({ error: "invalid_password" });
      return;
    }
    if (
      (body.add !== undefined && !Array.isArray(body.add)) ||
      (body.del !== undefined && !Array.isArray(body.del)) ||
      (body.checkpoints !== undefined && !Array.isArray(body.checkpoints)) ||
      (body.poseOverrides !== undefined &&
        (typeof body.poseOverrides !== "object" ||
          body.poseOverrides === null ||
          Array.isArray(body.poseOverrides)))
    ) {
      res.status(400).json({ error: "invalid_patch" });
      return;
    }

    const encodedPath = encodeURIComponent(PATCH_PATH);
    const currentRes = await githubRequest(
      githubToken,
      `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodedPath}?ref=${GITHUB_BRANCH}`,
    );
    if (!currentRes.ok) {
      logger.error(
        { status: currentRes.status },
        "Failed to read level-patch.json from GitHub",
      );
      res.status(502).json({ error: "github_read_failed" });
      return;
    }
    const current = (await currentRes.json()) as GithubFileResponse;
    if (current.encoding !== "base64" || typeof current.content !== "string") {
      res.status(502).json({ error: "github_read_failed" });
      return;
    }
    let patch: Record<string, unknown>;
    try {
      patch = JSON.parse(
        Buffer.from(current.content, "base64").toString("utf8"),
      ) as Record<string, unknown>;
    } catch {
      res.status(502).json({ error: "github_read_failed" });
      return;
    }
    if (Array.isArray(body.add)) patch.add = body.add;
    if (Array.isArray(body.del)) patch.del = body.del;
    if (Array.isArray(body.checkpoints)) patch.checkpoints = body.checkpoints;
    if (
      body.poseOverrides !== undefined &&
      typeof body.poseOverrides === "object" &&
      body.poseOverrides !== null
    ) {
      patch.poseOverrides = {
        ...((patch.poseOverrides as Record<string, unknown> | undefined) ?? {}),
        ...(body.poseOverrides as Record<string, unknown>),
      };
    }

    const content = `${JSON.stringify(patch, null, 2)}\n`;
    if (Buffer.byteLength(content, "utf8") > MAX_PATCH_BYTES) {
      res.status(400).json({ error: "patch_too_large" });
      return;
    }

    const updateRes = await githubRequest(
      githubToken,
      `/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${encodedPath}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "Update level patch from in-game editor",
          content: Buffer.from(content, "utf8").toString("base64"),
          sha: current.sha,
          branch: GITHUB_BRANCH,
        }),
      },
    );
    if (!updateRes.ok) {
      const detail = await updateRes.text().catch(() => "");
      logger.error(
        { status: updateRes.status, detail: detail.slice(0, 300) },
        "Failed to update level-patch.json on GitHub",
      );
      res.status(502).json({ error: "github_write_failed" });
      return;
    }
    const updated = (await updateRes.json()) as {
      commit?: { sha?: string };
    };
    res.status(200).json({
      ok: true,
      commit: updated.commit?.sha ?? null,
      add: Array.isArray(patch.add) ? patch.add.length : 0,
      del: Array.isArray(patch.del) ? patch.del.length : 0,
    });
  } catch (err) {
    logger.error({ err }, "Failed to save level patch from editor");
    res.status(500).json({ error: "internal_error" });
  }
});

export default router;
