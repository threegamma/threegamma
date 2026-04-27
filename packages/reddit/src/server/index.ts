import { context, createServer, getServerPort, media, reddit, redis, settings } from "@devvit/web/server";
import express from "express";
import { createPost } from "./core/post";
import { setupRoutes } from "./routes";

const app = express();

// Middleware for JSON body parsing
app.use(express.json());
// Middleware for URL-encoded body parsing
app.use(express.urlencoded({ extended: true }));
// Middleware for plain text body parsing
app.use(express.text());

const router = express.Router();

// Create adapters to convert Devvit's undefined to null for compatibility
const redisAdapter = {
  get: async (key: string): Promise<string | null> => {
    const value = await redis.get(key);
    return value ?? null;
  },
  set: async (key: string, value: string): Promise<void> => {
    await redis.set(key, value);
  },
  expire: async (key: string, seconds: number): Promise<void> => {
    await redis.expire(key, seconds);
  },
  incrBy: async (key: string, increment: number): Promise<number> => {
    return await redis.incrBy(key, increment);
  },
};

const redditAdapter = {
  getCurrentUser: async () => {
    const user = await reddit.getCurrentUser();
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      username: user.username,
    };
  },
  getSnoovatarUrl: async (username: string) => {
    return await reddit.getSnoovatarUrl(username);
  },
};

const mediaAdapter = {
  upload: async (options: { url: string; type: "image" | "gif" | "video" }) => {
    return await media.upload(options);
  },
};

// Setup routes with Devvit dependencies
setupRoutes(router, {
  context,
  redis: redisAdapter,
  reddit: redditAdapter,
  settings,
  media: mediaAdapter,
  createPostFn: createPost,
});

// Use router middleware
app.use(router);

// Get port from environment variable with fallback
const port = getServerPort();

const server = createServer(app);
server.on("error", (err) => console.error(`server error; ${err.stack}`));
server.listen(port);
