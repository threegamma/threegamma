import type { Kysely } from "kysely";
import { createAuth } from "../../api/src/auth";
import type { Database } from "../src";
import { UserRepository } from "../src/repositories/UserRepository";

export async function seed(db: Kysely<Database>): Promise<void> {
  // Create test users for authentication testing
  // Email: test@fifthdoor.com, Password: Test@123
  // Email: test2@fifthdoor.com, Password: Test@123

  const auth = createAuth(db, new UserRepository(db));

  const testUsers = [
    {
      name: "Test User",
      email: "test@fifthdoor.com",
      password: "Test@123",
      email_verified: true,
      admin: true,
      username: "test-user",
    },
    {
      name: "Test User 2",
      email: "test2@fifthdoor.com",
      password: "Test@123",
      email_verified: true,
      admin: true,
      username: "test-user-2",
    },
  ];

  for (const testUser of testUsers) {
    // Check if user already exists
    const existingUser = await db
      .selectFrom("user")
      .select("id")
      .where("email", "=", testUser.email)
      .executeTakeFirst();

    if (existingUser) {
      console.log(`✅ Test user ${testUser.email} already exists, skipping creation`);
      continue;
    }

    try {
      // Use Better Auth's signUpEmail API to create user with proper password hashing
      const result = await auth.api.signUpEmail({
        body: testUser,
      });

      if (result.user) {
        // Manually set emailVerified to true since Better Auth doesn't respect it during signup
        await db
          .updateTable("user")
          .set({ emailVerified: true })
          .where("id", "=", result.user.id)
          .execute();

        console.log("✅ Test user created successfully:", result.user.email);
      } else {
        console.error(`❌ Failed to create test user: ${testUser.email}`);
      }
    } catch (error) {
      console.error(`❌ Error creating test user ${testUser.email}:`, error);
    }
  }
}
