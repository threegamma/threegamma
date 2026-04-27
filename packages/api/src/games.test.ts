import { describe, expect } from "vitest";
import { integrationTest } from "./test-utils";

describe("Games API", () => {
  integrationTest("should return empty games list initially", async ({ app }) => {
    // Make a request to the games list endpoint
    const response = await app.request("/rpc/games/list", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(Array.isArray(data.json)).toBe(true);
    expect(data.json).toHaveLength(0);
  });

  integrationTest("should create and retrieve a game", async ({ app, createTestGame }) => {
    // Insert a game through the repository (proper abstraction layer)
    await createTestGame();

    // Assert through the HTTP API to test full integration
    const response = await app.request("/rpc/games/list", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(Array.isArray(data.json)).toBe(true);
    expect(data.json).toHaveLength(1);
    expect(data.json[0].slug).toBe("test-game-1");
    expect(data.json[0].title).toBe("Test Game 1");
    expect(data.json[0].minPlayers).toBe(2);
    expect(data.json[0].maxPlayers).toBe(4);
    expect(data.json[0].rulebook).toBe("Test rulebook 1");
  });
});
