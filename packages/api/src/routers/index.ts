import { baseRouter } from "../context";
import { achievementsRouter } from "./achievements";
import { router as adminRouter } from "./admin";
import { router as assetsRouter } from "./assets";
import { authRouter } from "./auth";
import { botRouter } from "./bot";
import { router as chatRouter } from "./chat";
import { conversationsRouter } from "./conversations";
import { eventsRouter } from "./events";
import { friendsRouter } from "./friends";
import { router as gameRouter } from "./game";
import { gameContentRouter } from "./gameContent";
import { router as gameGenerationRouter } from "./gameGeneration";
import { gameRequestsRouter } from "./gameRequests";
import { jobsRouter } from "./jobs";
import { router as leaderboardRouter } from "./leaderboard";
import { router as lobbyRouter } from "./lobby";
import { loomRouter } from "./loom";
import { router as matchRouter } from "./match";
import { puzzlesRouter } from "./puzzles";
import { router as rulebookRouter } from "./rulebooks";
import { savedGamesRouter } from "./savedGames";
import { router as subredditMappingRouter } from "./subredditMapping";
import { userRouter } from "./user";

export const router = baseRouter.router({
  ...gameRouter,
  ...lobbyRouter,
  ...matchRouter,
  ...leaderboardRouter,
  rulebooks: rulebookRouter,
  ...gameGenerationRouter,
  ...chatRouter,
  ...assetsRouter,
  conversations: conversationsRouter,
  auth: authRouter,
  events: eventsRouter,
  friends: friendsRouter,
  jobs: jobsRouter,
  gameRequests: gameRequestsRouter,
  user: userRouter,
  gameContent: gameContentRouter,
  loom: loomRouter,
  admin: adminRouter,
  achievements: achievementsRouter,
  bot: botRouter,
  puzzles: puzzlesRouter,
  savedGames: savedGamesRouter,
  subredditMapping: subredditMappingRouter,
});
