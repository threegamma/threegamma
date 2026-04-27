import { isS3Url } from "@fifth-door/utils";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { DatabaseManager, Environment } from "../index.js";
import {
  type ContentItem,
  getDatabase,
  isErrorResponse,
  resolveSessionId,
  type ToolResponse,
  textResponse,
} from "./shared.js";

const API_URLS: Record<Environment, string> = {
  local: "http://localhost:4444",
  prod: "https://api.beta.fifthdoor.com",
};

type FetchResult = { data: string; mimeType: string } | { error: string };

async function signUrlViaApi(url: string, env: Environment): Promise<string | { error: string }> {
  try {
    const apiUrl = API_URLS[env];
    const response = await fetch(`${apiUrl}/rpc/games/signUrl`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ json: { url } }),
    });
    if (!response.ok) {
      return { error: `sign API returned ${response.status}` };
    }
    const data = await response.json();
    return data.json?.signedUrl ?? { error: "sign API returned no URL" };
  } catch (e) {
    return { error: `sign API error: ${e instanceof Error ? e.message : "unknown"}` };
  }
}

async function fetchImageAsBase64(url: string, env: Environment): Promise<FetchResult> {
  let fetchUrl = url;

  if (isS3Url(url)) {
    const signedUrl = await signUrlViaApi(url, env);
    if (typeof signedUrl !== "string") return signedUrl;
    fetchUrl = signedUrl;
  }

  try {
    const response = await fetch(fetchUrl);
    if (!response.ok) {
      return { error: `fetch returned ${response.status}` };
    }

    const buffer = await response.arrayBuffer();
    const data = Buffer.from(buffer).toString("base64");
    const mimeType = response.headers.get("content-type") || "image/png";
    return { data, mimeType };
  } catch (e) {
    return { error: `fetch error: ${e instanceof Error ? e.message : "unknown"}` };
  }
}

export function registerGetGameImages(server: McpServer, dbManager: DatabaseManager) {
  server.registerTool(
    "get_game_images",
    {
      description:
        "Get images (cover + in-game assets) for a game version. Returns image data inline so you can see them. Can look up by session ID, game ID, or version ID. Use the slug parameter to fetch a specific asset. Use metadataOnly=true to list asset slugs without fetching images.",
      inputSchema: {
        env: z.enum(["local", "prod"]).describe("Which environment to query (local or prod)"),
        versionId: z.number().optional().describe("The game_version ID to fetch"),
        sessionId: z
          .string()
          .optional()
          .describe("Session public ID - will fetch latest version for the linked game"),
        gameId: z
          .number()
          .optional()
          .describe("Game ID - will fetch latest version unless version specified"),
        version: z.number().optional().describe("Specific version number (use with gameId)"),
        slug: z.string().optional().describe("Filter to a specific asset by slug"),
        metadataOnly: z
          .boolean()
          .optional()
          .describe(
            "If true, return only asset metadata (slugs, categories) without fetching images",
          ),
      },
    },
    async ({ env, versionId, sessionId, gameId, version, slug, metadataOnly }) => {
      const database = getDatabase(dbManager, env);
      if (isErrorResponse(database)) return database;

      let resolvedGameId = gameId;
      let resolvedVersionId = versionId;

      if (!resolvedGameId && sessionId) {
        const result = await resolveSessionId(database, sessionId, env);
        if (isErrorResponse(result)) return result;
        if (!result.gameId) {
          return textResponse(`Session ${sessionId} is not linked to a game in ${env}`);
        }
        resolvedGameId = result.gameId;
      }

      if (!resolvedVersionId && resolvedGameId) {
        let query = database
          .selectFrom("gameVersions")
          .select(["id", "version"])
          .where("gameId", "=", resolvedGameId)
          .where("engine", "=", "loom");

        if (version) {
          query = query.where("version", "=", version);
        } else {
          query = query.orderBy("version", "desc").limit(1);
        }

        const gv = await query.executeTakeFirst();
        if (!gv) {
          return textResponse(`No Loom versions found for game ${resolvedGameId} in ${env}`);
        }
        resolvedVersionId = gv.id;
      }

      if (!resolvedVersionId) {
        return textResponse("Must provide one of: versionId, sessionId, or gameId");
      }

      const versionRow = await database
        .selectFrom("gameVersions")
        .select(["id", "gameId", "version"])
        .where("id", "=", resolvedVersionId)
        .executeTakeFirst();

      if (!versionRow) {
        return textResponse(`Version ${resolvedVersionId} not found in ${env}`);
      }

      const game = await database
        .selectFrom("games")
        .select(["id", "title", "coverImageUrl"])
        .where("id", "=", versionRow.gameId)
        .executeTakeFirst();

      if (!game) {
        return textResponse(`Game ${versionRow.gameId} not found in ${env}`);
      }

      let assetsQuery = database
        .selectFrom("gameAssets as ga")
        .innerJoin("gameVersions as gv", "ga.gameVersionId", "gv.id")
        .select([
          "ga.id",
          "ga.slug",
          "ga.url",
          "ga.mimeType",
          "ga.assetType",
          "ga.category",
          "ga.transparent",
        ])
        .where("ga.gameId", "=", game.id)
        .where("ga.assetType", "=", "image")
        .where("gv.version", "<=", versionRow.version)
        .orderBy("ga.slug")
        .orderBy("gv.version", "desc")
        .orderBy("ga.createdAt", "desc");

      if (slug) {
        assetsQuery = assetsQuery.where("ga.slug", "=", slug);
      }

      const rawAssets = await assetsQuery.execute();

      const assets = new Map<
        string,
        { slug: string; url: string; mimeType: string; category: string; transparent: boolean }
      >();
      for (const asset of rawAssets) {
        if (!assets.has(asset.slug)) {
          assets.set(asset.slug, {
            slug: asset.slug,
            url: asset.url,
            mimeType: asset.mimeType,
            category: asset.category,
            transparent: asset.transparent,
          });
        }
      }

      if (metadataOnly) {
        const assetList = [...assets.values()];
        const summary = [
          `Game: ${game.title} (ID: ${game.id})`,
          `Version: ${versionRow.version} (ID: ${versionRow.id})`,
          `Assets: ${assetList.length}`,
          game.coverImageUrl ? `Cover image: yes` : `Cover image: no`,
          "",
          "Asset slugs:",
          ...assetList.map(
            (a) => `  - ${a.slug} (${a.category}${a.transparent ? ", transparent" : ""})`,
          ),
        ];
        return textResponse(summary.join("\n"));
      }

      const content: ContentItem[] = [];
      const failedUrls: string[] = [];

      const imageResults = await Promise.all([
        ...(!slug && game.coverImageUrl
          ? [
              fetchImageAsBase64(game.coverImageUrl, env).then((r) => ({
                key: "cover",
                url: game.coverImageUrl!,
                result: r,
              })),
            ]
          : []),
        ...[...assets.values()].map((asset) =>
          fetchImageAsBase64(asset.url, env).then((r) => ({
            key: asset.slug,
            url: asset.url,
            result: r,
            asset,
          })),
        ),
      ]);

      for (const item of imageResults) {
        if ("data" in item.result) {
          const label =
            item.key === "cover"
              ? "[Cover Image]"
              : `[${item.key}] (${"asset" in item ? `${item.asset.category}${item.asset.transparent ? ", transparent" : ""}` : ""})`;
          content.push({ type: "text", text: label });
          content.push({ type: "image", data: item.result.data, mimeType: item.result.mimeType });
        } else {
          failedUrls.push(`${item.key}: ${item.result.error}`);
        }
      }

      const summary = [
        `Game: ${game.title} (ID: ${game.id})`,
        `Version: ${versionRow.version} (ID: ${versionRow.id})`,
        `Images returned: ${content.filter((c) => c.type === "image").length}`,
      ];

      if (failedUrls.length > 0) {
        summary.push(
          "",
          `Failed to fetch ${failedUrls.length} image(s):`,
          ...failedUrls.map((u) => `  ${u}`),
        );
      }

      content.unshift({ type: "text", text: summary.join("\n") });

      return { content } as ToolResponse;
    },
  );
}
