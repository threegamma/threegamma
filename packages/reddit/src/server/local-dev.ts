/**
 * Local development server that mocks Devvit APIs
 * 
 * Normal mode:     npm run dev:local
 * Simulate auth error with JWT:  npm run dev:local-sim-auth-error
 */
// Load environment variables from .env file
import { config } from "dotenv";

config();

// Set LOCAL_DEV to ensure routes.ts uses localhost:4444 for external API
if (!process.env.EXTERNAL_API_BASE_URL) {
  process.env.LOCAL_DEV = "true";
}

import express from "express";
import { setupRoutes } from "./routes";

// Check if auth error simulation is enabled
const shouldSimulateJWTError = process.env.SIM_AUTH_ERROR === "true";

const app = express();

// Middleware for JSON body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.text());

// CORS middleware for local development
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    res.sendStatus(200);
    return;
  }
  next();
});

// Mock context (normally provided by Devvit)
// Uses fifthdoor_dev_dev which is seeded with the dev API key
const mockContext = {
  postId: "local-dev-post-123",
  subredditName: "fifthdoor_dev_dev",
  postData: {
    date: new Date().toISOString().split("T")[0] as string,
  },
};

// Mock Redis (in-memory store for local dev)
const mockRedis: Record<string, string> = {};

const mockRedisAPI = {
  get: async (key: string): Promise<string | null> => {
    return mockRedis[key] ?? null;
  },
  set: async (key: string, value: string): Promise<void> => {
    mockRedis[key] = value;
  },
  expire: async (_key: string, _seconds: number): Promise<void> => {
    // No-op in local dev - keys don't actually expire
  },
  incrBy: async (key: string, increment: number): Promise<number> => {
    const current = parseInt(mockRedis[key] || "0", 10);
    const newValue = current + increment;
    mockRedis[key] = String(newValue);
    return newValue;
  },
};

// Mock Reddit API (returns User-like object with getters to match real Devvit API)
const mockRedditUser = {
  getCurrentUser: async () => {
    // Simulate JWT expiration if flag is set
    if (shouldSimulateJWTError) {
      throw new Error(
        "invalid JWT token: rpc error: code = Unauthenticated desc = token validation failed with all available keys",
      );
    }
    
    return {
      get id() {
        return "t2_local-dev-user-id";
      },
      get username() {
        return "local-dev-user";
      },
    };
  },
};

// Create adapter to convert mock User to RedditUser (matching pattern from index.ts)
const mockRedditAdapter = {
  getCurrentUser: async () => {
    const user = await mockRedditUser.getCurrentUser();
    if (!user) {
      return null;
    }
    return {
      id: user.id,
      username: user.username,
    };
  },
  getSnoovatarUrl: async (_username: string) => {
    // In local dev, return undefined since we can't fetch real snoovatar URLs
    return undefined;
  },
};

// Hardcoded test API key for local development
// This must match the key used in packages/db/seeds/008_subreddit_game_mappings.ts
const DEV_TEST_API_KEY = "fd_dev_test_key_do_not_use_in_production";

// Mock Settings API for local development
// Returns the hardcoded dev API key which is seeded in the local database
const mockSettings = {
  get: async (key: string): Promise<string | number | true | string[] | undefined> => {
    if (key === "fifthDoorApiKey") {
      return DEV_TEST_API_KEY;
    }
    return undefined;
  },
};

// Mock createPost function for local dev
const mockCreatePost = async (_metadata?: { date?: string }): Promise<{ id: string }> => {
  return { id: `mock-post-${Date.now()}` };
};

// Mock media adapter for local dev - returns original URL (no actual Reddit upload)
const mockMediaAdapter = {
  upload: async (options: { url: string; type: "image" | "gif" | "video" }): Promise<{ mediaUrl: string }> => {
    console.log(`[Mock Media] Would upload ${options.type} from: ${options.url}`);
    // In local dev, just return the original URL since we can't actually upload to Reddit
    return { mediaUrl: options.url };
  },
};

const router = express.Router();

// Setup routes with mock dependencies
setupRoutes(router, {
  context: mockContext,
  redis: mockRedisAPI,
  reddit: mockRedditAdapter,
  settings: mockSettings,
  media: mockMediaAdapter,
  createPostFn: mockCreatePost,
});

app.use(router);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🚀 Local dev server running on http://localhost:${PORT}`);
  console.log(`📡 API endpoints available at http://localhost:${PORT}/api/*`);
  console.log(
    `🔧 Mock context: postId=${mockContext.postId}, subreddit=${mockContext.subredditName}`,
  );
  if (shouldSimulateJWTError) {
    console.log("⚠️  AUTH ERROR SIMULATION ENABLED - All init requests will fail with JWT error");
  }
});
