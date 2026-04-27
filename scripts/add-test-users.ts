import { createAuth } from "../packages/api/src/auth";
import { createDatabase } from "../packages/db/src";
import { UserRepository } from "../packages/db/src/repositories/UserRepository";

async function main() {
  const db = createDatabase(process.env.DATABASE_URL!);
  const auth = createAuth(db, new UserRepository(db));

  const testUsers = [
    {
      name: "Nicole Test",
      email: "nicoletest@fifthdoor.com",
      password: "asdfasdf",
      email_verified: true,
    },
    {
      name: "YC Test",
      email: "yctest@fifthdoor.com",
      password: "asdfasdf",
      email_verified: true,
    },
    {
      name: "Chris Test",
      email: "christest@fifthdoor.com",
      password: "asdfasdf",
      email_verified: true,
    },
  ];

  for (const testUser of testUsers) {
    const existingUser = await db
      .selectFrom("user")
      .select("id")
      .where("email", "=", testUser.email)
      .executeTakeFirst();

    if (existingUser) {
      console.log(`✅ User ${testUser.email} already exists, skipping`);
      continue;
    }

    try {
      const result = await auth.api.signUpEmail({
        body: testUser,
      });

      if (result.user) {
        // Manually set email_verified to true since Better Auth doesn't respect it during signup
        await db
          .updateTable("user")
          .set({ email_verified: true })
          .where("id", "=", result.user.id)
          .execute();

        console.log("✅ User created successfully:", result.user.email);
      } else {
        console.error(`❌ Failed to create user: ${testUser.email}`);
      }
    } catch (error) {
      console.error(`❌ Error creating user ${testUser.email}:`, error);
    }
  }

  await db.destroy();
}

main();
