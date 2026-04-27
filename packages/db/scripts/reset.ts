#!/usr/bin/env tsx
import { $ } from "zx";

await $`psql $DATABASE_URL -c 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;'`;
await $`kysely migrate latest`;
await $`kysely seed run`;
await $`kysely-codegen`;
