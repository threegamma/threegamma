import { Hono } from "hono";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { externalRoutes } from "./routes";

describe("Iconify proxy", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          prefix: "mdi",
          icons: { home: { body: '<path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>' } },
        }),
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns icon data without requiring an API key", async () => {
    const app = new Hono();
    app.route("/api/external", externalRoutes);

    const res = await app.request("/api/external/iconify/mdi.json?icons=home");
    // Must be 200 — 401 means the auth middleware is incorrectly blocking iframe fetches
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.prefix).toBe("mdi");
  });

  it("returns 401 for other external routes without an API key", async () => {
    const app = new Hono();
    app.route("/api/external", externalRoutes);

    const res = await app.request("/api/external/users", { method: "POST" });
    expect(res.status).toBe(401);
  });
});
