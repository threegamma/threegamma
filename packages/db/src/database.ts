import { logger } from "@fifth-door/logger";
import type { GameManifestDb } from "@fifth-door/schemas";
import { CamelCasePlugin, type ColumnType, Kysely, PostgresDialect } from "kysely";
import { Pool, types } from "pg";
import type { DB } from "./types";

// Parse "timestamp without time zone" as UTC instead of local time
// OID 1114 = TIMESTAMP (without time zone)
types.setTypeParser(1114, (val) => (val === null ? null : new Date(`${val}Z`)));

// Override codegen types: pg parses JSONB into objects, so manifest is GameManifestDb at select time
export type Database = Omit<DB, "games"> & {
  games: Omit<DB["games"], "manifest"> & {
    manifest: ColumnType<GameManifestDb, string, string>;
  };
};
export type KyselyDatabase = Kysely<Database>;

export function createDatabase(connectionString: string): KyselyDatabase {
  const pool = new Pool({
    connectionString,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

  pool.on("error", (err) => {
    logger.error("Database pool error", { error: err });
  });

  return new Kysely<Database>({
    dialect: new PostgresDialect({ pool }),
    plugins: [new CamelCasePlugin()],
  });
}
