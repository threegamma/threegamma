import { createDatabase, type KyselyDatabase } from "@fifth-door/db";
import {
  AssetRepository,
  AssetSetRepository,
  BotStrategyRepository,
  ChangesetRepository,
  ChatRepository,
  ConversationRepository,
  ExternalPostRepository,
  FriendRequestRepository,
  FriendshipRepository,
  GameContentRepository,
  GameGenerationRepository,
  GameGenReportRepository,
  GameInviteRepository,
  GameReportRepository,
  GameRepository,
  GameSnapshotRepository,
  GameTagRepository,
  GameVersionRepository,
  GenerationLogRepository,
  JobRepository,
  LeaderboardRepository,
  LobbyPlayerRepository,
  LobbyRepository,
  LoomEmbeddingCallRepository,
  LoomFeedbackRepository,
  LoomGameContentRepository,
  LoomLlmCallRepository,
  LoomMessageRepository,
  LoomTestSessionRepository,
  MatchLogRepository,
  MatchRepository,
  MatchResultsRepository,
  MessageRepository,
  ModelPricesRepository,
  PendingSignupRepository,
  PuzzleFeedRepository,
  RemixSessionRepository,
  RemixVectorRepository,
  RulebookRepository,
  SavedGameRepository,
  SubredditGameMappingRepository,
  UserAchievementRepository,
  UserRepository,
  VotingRepository,
} from "@fifth-door/db/repositories";
import { SandboxService } from "@fifth-door/sandbox";
import {
  AgentSessionStreamReader,
  MatchEventBroadcaster,
  SharedRedisSubscriber,
  Simulator,
} from "@fifth-door/simulation";
import { asClass, asFunction, asValue, createContainer, InjectionMode } from "awilix";
import Redis from "ioredis";

export interface SharedContainerServices {
  database: KyselyDatabase;
  redis: Redis;
  simulator: Simulator;
  sharedRedisSubscriber: SharedRedisSubscriber;
  agentSessionStreamReader: AgentSessionStreamReader;
  matchEventBroadcaster: MatchEventBroadcaster;
  redisStateStore: Redis;
  assetRepository: AssetRepository;
  assetSetRepository: AssetSetRepository;
  botStrategyRepository: BotStrategyRepository;
  changesetRepository: ChangesetRepository;
  chatRepository: ChatRepository;
  conversationRepository: ConversationRepository;
  friendRequestRepository: FriendRequestRepository;
  friendshipRepository: FriendshipRepository;
  gameInviteRepository: GameInviteRepository;
  gameReportRepository: GameReportRepository;
  gameRepository: GameRepository;
  gameSnapshotRepository: GameSnapshotRepository;
  gameTagRepository: GameTagRepository;
  gameVersionRepository: GameVersionRepository;
  generationLogRepository: GenerationLogRepository;
  jobRepository: JobRepository;
  leaderboardRepository: LeaderboardRepository;
  lobbyPlayerRepository: LobbyPlayerRepository;
  lobbyRepository: LobbyRepository;
  loomFeedbackRepository: LoomFeedbackRepository;
  loomEmbeddingCallRepository: LoomEmbeddingCallRepository;
  loomGameContentRepository: LoomGameContentRepository;
  loomLlmCallRepository: LoomLlmCallRepository;
  loomMessageRepository: LoomMessageRepository;
  loomTestSessionRepository: LoomTestSessionRepository;
  matchLogRepository: MatchLogRepository;
  matchRepository: MatchRepository;
  matchResultsRepository: MatchResultsRepository;
  puzzleFeedRepository: PuzzleFeedRepository;
  messageRepository: MessageRepository;
  modelPricesRepository: ModelPricesRepository;
  pendingSignupRepository: PendingSignupRepository;
  externalPostRepository: ExternalPostRepository;
  gameContentRepository: GameContentRepository;
  remixSessionRepository: RemixSessionRepository;
  remixVectorRepository: RemixVectorRepository;
  rulebookRepository: RulebookRepository;
  savedGameRepository: SavedGameRepository;
  subredditGameMappingRepository: SubredditGameMappingRepository;
  userAchievementRepository: UserAchievementRepository;
  votingRepository: VotingRepository;
  userRepository: UserRepository;
  gameGenerationRepository: GameGenerationRepository;
  gameGenReportRepository: GameGenReportRepository;
  sandboxService: SandboxService;
}

export interface CreateSharedContainerOptions {
  databaseUrl?: string;
  redisUrl?: string;
}

export function createSharedContainer<T extends SharedContainerServices>(
  options: CreateSharedContainerOptions = {},
) {
  const databaseUrl =
    options.databaseUrl || process.env.DATABASE_URL || "postgresql://localhost:5432/fifthdoor";
  const redisUrl = options.redisUrl || process.env.REDIS_URL;

  if (!redisUrl) {
    throw new Error("REDIS_URL environment variable is required");
  }

  // Create database instance
  const database = createDatabase(databaseUrl);

  const redis = new Redis(redisUrl, { maxRetriesPerRequest: 3 });
  redis.on("error", (err) => {
    console.error("[Redis] connection error:", err);
  });

  // Create Awilix container with classic injection mode
  const container = createContainer<T>({
    injectionMode: InjectionMode.CLASSIC,
  });

  // Register shared services
  container.register({
    database: asValue(database),
    redis: asValue(redis),
    redisStateStore: asValue(redis),
    simulator: asClass(Simulator).singleton(),
    sharedRedisSubscriber: asFunction(() => {
      const subscriberRedis = new Redis(redisUrl);
      return new SharedRedisSubscriber(subscriberRedis);
    }).singleton(),
    agentSessionStreamReader: asFunction(() => {
      const streamReaderRedis = new Redis(redisUrl, { maxRetriesPerRequest: 3 });
      streamReaderRedis.on("error", (err) => {
        console.error("[Redis:StreamReader] connection error:", err);
      });
      return new AgentSessionStreamReader(streamReaderRedis);
    }).singleton(),
    matchEventBroadcaster: asClass(MatchEventBroadcaster).singleton(),
    assetRepository: asClass(AssetRepository).singleton(),
    assetSetRepository: asClass(AssetSetRepository).singleton(),
    botStrategyRepository: asClass(BotStrategyRepository).singleton(),
    changesetRepository: asClass(ChangesetRepository).singleton(),
    chatRepository: asClass(ChatRepository).singleton(),
    conversationRepository: asClass(ConversationRepository).singleton(),
    friendRequestRepository: asClass(FriendRequestRepository).singleton(),
    friendshipRepository: asClass(FriendshipRepository).singleton(),
    gameInviteRepository: asClass(GameInviteRepository).singleton(),
    gameReportRepository: asClass(GameReportRepository).singleton(),
    gameRepository: asClass(GameRepository).singleton(),
    gameSnapshotRepository: asClass(GameSnapshotRepository).singleton(),
    gameTagRepository: asClass(GameTagRepository).singleton(),
    gameVersionRepository: asClass(GameVersionRepository).singleton(),
    generationLogRepository: asClass(GenerationLogRepository).singleton(),
    jobRepository: asClass(JobRepository).singleton(),
    leaderboardRepository: asClass(LeaderboardRepository).singleton(),
    lobbyPlayerRepository: asClass(LobbyPlayerRepository).singleton(),
    lobbyRepository: asClass(LobbyRepository).singleton(),
    loomFeedbackRepository: asClass(LoomFeedbackRepository).singleton(),
    loomEmbeddingCallRepository: asClass(LoomEmbeddingCallRepository).singleton(),
    loomGameContentRepository: asClass(LoomGameContentRepository).singleton(),
    loomLlmCallRepository: asClass(LoomLlmCallRepository).singleton(),
    loomMessageRepository: asClass(LoomMessageRepository).singleton(),
    loomTestSessionRepository: asClass(LoomTestSessionRepository).singleton(),
    matchLogRepository: asClass(MatchLogRepository).singleton(),
    matchRepository: asClass(MatchRepository).singleton(),
    matchResultsRepository: asClass(MatchResultsRepository).singleton(),
    puzzleFeedRepository: asClass(PuzzleFeedRepository).singleton(),
    messageRepository: asClass(MessageRepository).singleton(),
    modelPricesRepository: asClass(ModelPricesRepository).singleton(),
    pendingSignupRepository: asClass(PendingSignupRepository).singleton(),
    externalPostRepository: asClass(ExternalPostRepository).singleton(),
    gameContentRepository: asClass(GameContentRepository).singleton(),
    remixSessionRepository: asClass(RemixSessionRepository).singleton(),
    remixVectorRepository: asClass(RemixVectorRepository).singleton(),
    rulebookRepository: asClass(RulebookRepository).singleton(),
    savedGameRepository: asClass(SavedGameRepository).singleton(),
    subredditGameMappingRepository: asClass(SubredditGameMappingRepository).singleton(),
    userAchievementRepository: asClass(UserAchievementRepository).singleton(),
    votingRepository: asClass(VotingRepository).singleton(),
    userRepository: asClass(UserRepository).singleton(),
    gameGenerationRepository: asClass(GameGenerationRepository).singleton(),
    gameGenReportRepository: asClass(GameGenReportRepository).singleton(),
    sandboxService: asClass(SandboxService).singleton(),
    /** biome-ignore lint/suspicious/noExplicitAny: Unfortunately, this has to be `any`. Awilix generic type constraints can't infer  */
  } as any);

  return { container, database };
}
