import {
  boolean,
  integer,
  pgTable,
  serial,
  smallint,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Um tempo enviado ao fim de uma corrida vencida, para o ranking
 * assíncrono. Não há login: o jogador se identifica só pelo apelido.
 * `rounds`, `droneEnabled` e `checkpointsEnabled` registram a
 * configuração da corrida, porque tempos de configurações diferentes
 * não são comparáveis — o leaderboard sempre filtra por elas.
 */
export const raceRunsTable = pgTable("race_runs", {
  id: serial("id").primaryKey(),
  nickname: text("nickname").notNull(),
  /** Tempo total da série (todos os rounds), em milissegundos. */
  timeMs: integer("time_ms").notNull(),
  /** Melhor de quantos rounds (1, 2 ou 3). */
  rounds: smallint("rounds").notNull(),
  droneEnabled: boolean("drone_enabled").notNull(),
  checkpointsEnabled: boolean("checkpoints_enabled").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const insertRaceRunSchema = createInsertSchema(raceRunsTable, {
  nickname: (schema) => schema.min(1).max(20),
  timeMs: (schema) => schema.min(1000).max(600000),
  rounds: (schema) => schema.min(1).max(3),
}).omit({ id: true, createdAt: true });

export type InsertRaceRun = z.infer<typeof insertRaceRunSchema>;
export type RaceRun = typeof raceRunsTable.$inferSelect;
