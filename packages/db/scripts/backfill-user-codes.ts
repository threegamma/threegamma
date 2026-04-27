#!/usr/bin/env tsx
/**
 * Backfill unique 6-character codes for existing users.
 * Usage: DATABASE_URL=<url> bunx tsx scripts/backfill-user-codes.ts
 */
import { createDatabase } from "../src/database";
import { UserRepository } from "../src/repositories/UserRepository";

const databaseUrl =
  process.env.DATABASE_URL || "postgres://conduit:conduit@localhost:65432/conduit";
const db = createDatabase(databaseUrl);
const userRepo = new UserRepository(db);

const users = await db.selectFrom("user").select("id").where("code", "is", null).execute();

console.log(`Found ${users.length} users without codes`);

let assigned = 0;
for (const user of users) {
  await userRepo.assignCode(user.id);
  assigned++;
  if (assigned % 100 === 0) {
    console.log(`Assigned ${assigned}/${users.length} codes`);
  }
}

console.log(`Done. Assigned codes to ${assigned} users.`);
await db.destroy();
