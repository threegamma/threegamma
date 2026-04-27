import type { Kysely } from "kysely";

export async function seed(db: Kysely<any>): Promise<void> {
  // Seed 5 days before and 5 days after today (11 days total)
  const today = new Date();
  const passwords = [];

  const sampleWords = [
    "PLANET",
    "CASTLE",
    "ROCKET",
    "GARDEN",
    "WISDOM", // 5 days before
    "BRIDGE", // today
    "MOUNTAIN",
    "GUITAR",
    "LIBRARY",
    "THUNDER",
    "OCEAN", // 5 days after
  ];

  for (let i = -5; i <= 5; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    passwords.push({
      date: date.toISOString().split("T")[0],
      password_word: sampleWords[i + 5], // offset by 5 to start at index 0
    });
  }

  await db
    .insertInto("game_passworddaily_passwords")
    .values(passwords)
    .onConflict((oc) => oc.column("date").doNothing())
    .execute();

  console.log(`Seeded ${passwords.length} passwords for Password Daily`);
}
