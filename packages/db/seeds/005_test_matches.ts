import type { Kysely } from "kysely";

export async function seed(db: Kysely<any>): Promise<void> {
  console.log("🎮 Seeding test matches and match results...");

  // Get test user IDs
  const users = await db.selectFrom("user").select(["id", "username"]).limit(5).execute();

  if (users.length < 2) {
    console.warn("Not enough users found for match results seed. Skipping...");
    return;
  }

  // Get some published games with game versions
  const games = await db
    .selectFrom("games")
    .innerJoin("gameVersions", "games.id", "gameVersions.gameId")
    .select(["games.id as gameId", "games.slug", "games.manifest", "gameVersions.id as versionId"])
    .where("games.publishedGameVersionId", "is not", null)
    .where("gameVersions.isActive", "=", true)
    .limit(3)
    .execute();

  if (games.length === 0) {
    console.warn("No published games found for match results seed. Skipping...");
    return;
  }

  let matchCount = 0;
  let resultCount = 0;

  // Create matches for each game with different outcomes
  for (const game of games) {
    // Parse manifest to get game config
    const manifest =
      typeof game.manifest === "string" ? JSON.parse(game.manifest) : game.manifest || {};
    const playerCount = manifest.minPlayers ?? 2;

    // Create 5 completed matches for this game
    for (let i = 0; i < 5; i++) {
      // Create a lobby for this match
      const lobby = await db
        .insertInto("lobbies")
        .values({
          gameId: game.gameId,
          creatorUserId: users[0].id,
          password: "test123",
          status: "ready",
          maxPlayers: playerCount,
          minPlayers: playerCount,
        })
        .returning(["id"])
        .executeTakeFirstOrThrow();

      // Add players to lobby - use real users up to available count, then bots
      for (let p = 0; p < playerCount; p++) {
        const isHumanPlayer = p < users.length;

        if (isHumanPlayer) {
          // Use real user
          const user = users[p];
          await db
            .insertInto("lobbyPlayers")
            .values({
              lobbyId: lobby.id,
              userId: user.id,
              playerSlot: p + 1,
              playerType: "human",
              isReady: true,
            })
            .execute();
        } else {
          // Use bot for remaining slots
          await db
            .insertInto("lobbyPlayers")
            .values({
              lobbyId: lobby.id,
              userId: null,
              playerSlot: p + 1,
              playerType: "bot",
              isReady: true,
              botUsername: `Bot ${p + 1}`,
            })
            .execute();
        }
      }

      // Create completed match
      const match = await db
        .insertInto("matches")
        .values({
          gameVersionId: game.versionId,
          playerCount,
          status: "completed",
          completedAt: new Date(Date.now() - i * 86400000),
        })
        .returning(["id"])
        .executeTakeFirstOrThrow();

      // Link lobby to match
      await db
        .updateTable("lobbies")
        .set({ matchId: match.id })
        .where("id", "=", lobby.id)
        .execute();

      matchCount++;

      // Create match_results based on leaderboard mode
      const mode = manifest.leaderboardMode || "none";

      if (mode === "competitive") {
        // Multiplayer competitive game - only track human players in results
        for (let p = 0; p < playerCount; p++) {
          const isHumanPlayer = p < users.length;
          const isWinner = p === 0;
          const score = Math.floor(Math.random() * 50) + (isWinner ? 50 : 0);

          await db
            .insertInto("matchResults")
            .values({
              matchId: match.id,
              gameId: game.gameId,
              userId: isHumanPlayer ? users[p].id : null,
              playerSlot: p + 1,
              isBot: !isHumanPlayer,
              outcome: isWinner ? "win" : "loss",
              score,
              placement: p + 1,
              createdAt: new Date(Date.now() - i * 86400000),
            })
            .execute();

          resultCount++;
        }
      } else if (mode === "high_score") {
        // Single-player scoring game
        const user = users[i % users.length];
        const score = Math.floor(Math.random() * 5000) + 1000;

        await db
          .insertInto("matchResults")
          .values({
            matchId: match.id,
            gameId: game.gameId,
            userId: user.id,
            playerSlot: 1,
            isBot: false,
            outcome: "complete",
            score,
            placement: null,
            createdAt: new Date(Date.now() - i * 86400000),
          })
          .execute();

        resultCount++;
      } else if (mode === "win_loss") {
        // Single-player challenge game
        const user = users[i % users.length];
        const didWin = Math.random() > 0.3;
        const score = Math.floor(Math.random() * 20) + 5;

        await db
          .insertInto("matchResults")
          .values({
            matchId: match.id,
            gameId: game.gameId,
            userId: user.id,
            playerSlot: 1,
            isBot: false,
            outcome: didWin ? "win" : "loss",
            score,
            placement: null,
            createdAt: new Date(Date.now() - i * 86400000),
          })
          .execute();

        resultCount++;
      }
    }
  }

  console.log(`✅ Created ${matchCount} test matches with ${resultCount} match results`);
}
