import { Router, type IRouter, type Request, type Response } from "express";
import { and, asc, count, eq, lt, or } from "drizzle-orm";
import { db, raceRunsTable } from "@workspace/db";
import {
  CreateRaceRunBody,
  CreateRaceRunResponse,
  GetLeaderboardQueryParams,
  GetLeaderboardResponse,
} from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router: IRouter = Router();

function raceConfigFilter(input: {
  rounds: number;
  droneEnabled: boolean;
  checkpointsEnabled: boolean;
}) {
  return and(
    eq(raceRunsTable.rounds, input.rounds),
    eq(raceRunsTable.droneEnabled, input.droneEnabled),
    eq(raceRunsTable.checkpointsEnabled, input.checkpointsEnabled),
  );
}

/**
 * POST /api/race-runs — registra o tempo total de uma série de corrida
 * vencida no ranking assíncrono.
 *
 * Validação (além do schema gerado da spec): o apelido é aparado e não
 * pode ficar vazio, e timeMs precisa ser inteiro — a spec usa `number`
 * porque o codegen Orval/Zod do projeto só aceita zod v3, que não tem
 * `zod.int()`. O tempo vem do cliente, então isto é só uma sanidade
 * básica, não uma prova contra trapaça.
 */
router.post("/race-runs", async (req: Request, res: Response) => {
  try {
    const parsed = CreateRaceRunBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_body" });
      return;
    }
    const body = parsed.data;
    const nickname = body.nickname.trim();
    if (nickname.length === 0 || nickname.length > 20) {
      res.status(400).json({ error: "invalid_nickname" });
      return;
    }
    if (!Number.isInteger(body.timeMs)) {
      res.status(400).json({ error: "invalid_time" });
      return;
    }

    const [inserted] = await db
      .insert(raceRunsTable)
      .values({
        nickname,
        timeMs: body.timeMs,
        rounds: body.rounds,
        droneEnabled: body.droneEnabled,
        checkpointsEnabled: body.checkpointsEnabled,
      })
      .returning();
    if (!inserted) {
      res.status(500).json({ error: "internal_error" });
      return;
    }

    // Posição no ranking da mesma configuração: 1 + quantos tempos
    // melhores (ou iguais e enviados antes) já existem.
    const [{ value: better }] = await db
      .select({ value: count() })
      .from(raceRunsTable)
      .where(
        and(
          raceConfigFilter(body),
          or(
            lt(raceRunsTable.timeMs, body.timeMs),
            and(
              eq(raceRunsTable.timeMs, body.timeMs),
              lt(raceRunsTable.createdAt, inserted.createdAt),
            ),
          ),
        ),
      );

    const data = CreateRaceRunResponse.parse({
      ...inserted,
      rank: better + 1,
    });
    res.status(201).json(data);
  } catch (err) {
    logger.error({ err }, "Failed to create race run");
    res.status(500).json({ error: "internal_error" });
  }
});

/**
 * GET /api/leaderboard — tempos mais rápidos de uma configuração de
 * corrida, do mais rápido ao mais lento, com desempate pelo envio mais
 * antigo. Query: rounds (1|2|3, padrão 1), droneEnabled (padrão true),
 * checkpointsEnabled (padrão false), limit (1-50, padrão 10).
 *
 * Os booleanos da query são normalizados antes do schema gerado: o
 * `zod.coerce.boolean()` gerado converte a string "false" para `true`.
 */
router.get("/leaderboard", async (req: Request, res: Response) => {
  try {
    const parsed = GetLeaderboardQueryParams.safeParse({
      rounds:
        req.query.rounds === undefined ? undefined : Number(req.query.rounds),
      droneEnabled:
        req.query.droneEnabled === undefined
          ? undefined
          : req.query.droneEnabled === "true",
      checkpointsEnabled:
        req.query.checkpointsEnabled === undefined
          ? undefined
          : req.query.checkpointsEnabled === "true",
      limit:
        req.query.limit === undefined ? undefined : Number(req.query.limit),
    });
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_query" });
      return;
    }
    const query = parsed.data;
    const where = raceConfigFilter(query);

    const [rows, [{ value: total }]] = await Promise.all([
      db
        .select({
          nickname: raceRunsTable.nickname,
          timeMs: raceRunsTable.timeMs,
          createdAt: raceRunsTable.createdAt,
        })
        .from(raceRunsTable)
        .where(where)
        .orderBy(asc(raceRunsTable.timeMs), asc(raceRunsTable.createdAt))
        .limit(query.limit),
      db.select({ value: count() }).from(raceRunsTable).where(where),
    ]);

    const data = GetLeaderboardResponse.parse({
      entries: rows.map((row, index) => ({ rank: index + 1, ...row })),
      total,
    });
    res.json(data);
  } catch (err) {
    logger.error({ err }, "Failed to fetch leaderboard");
    res.status(500).json({ error: "internal_error" });
  }
});

export default router;
