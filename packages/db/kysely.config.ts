import { CamelCasePlugin, Kysely, PostgresDialect } from "kysely";
import { defineConfig } from "kysely-ctl";
import { Pool } from "pg";

const kysely = new Kysely({
  dialect: new PostgresDialect({
    pool: new Pool({
      connectionString:
        process.env.DATABASE_URL || "postgres://conduit:conduit@localhost:65432/conduit",
    }),
  }),
  plugins: [new CamelCasePlugin()],
});

export default defineConfig({
  kysely,
  migrations: {
    migrationFolder: "./migrations",
  },
  seeds: {
    seedFolder: "./seeds",
  },
});
