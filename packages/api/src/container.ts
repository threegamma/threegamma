import { createSharedContainer, type SharedContainerServices } from "@fifth-door/container";
import { LoomSearchService } from "@fifth-door/loom/search";
import { S3Service } from "@fifth-door/utils";
import { asClass, asFunction } from "awilix";
import { createAuth } from "./auth";
import { AvatarGenerationService } from "./services/AvatarGenerationService";
import { BotTrigger } from "./services/BotTrigger";
import { ContentGenerationService } from "./services/ContentGenerationService";
import { ManifestEditor } from "./services/ManifestEditor";
import { MatchActionService } from "./services/MatchActionService";
import { MatchmakingService } from "./services/MatchmakingService";
import { RateLimitService } from "./services/RateLimitService";
import { RemixSuggestionService } from "./services/RemixSuggestionService";
import { StreamingService } from "./services/StreamingService";

export interface APIContainer extends SharedContainerServices {
  auth: ReturnType<typeof createAuth>;
  avatarGenerationService: AvatarGenerationService;
  botTrigger: BotTrigger;
  contentGenerationService: ContentGenerationService;
  loomSearchService: LoomSearchService;
  manifestEditor: ManifestEditor;
  matchActionService: MatchActionService;
  matchmakingService: MatchmakingService;
  rateLimitService: RateLimitService;
  remixSuggestionService: RemixSuggestionService;
  streamingService: StreamingService;
  s3Service: S3Service;
}

// Create shared container with all common services
const { container, database } = createSharedContainer<APIContainer>();

// Register API-specific services
container.register({
  auth: asFunction(({ database, userRepository }) => createAuth(database, userRepository))
    .proxy()
    .singleton(),
  avatarGenerationService: asClass(AvatarGenerationService).singleton(),
  botTrigger: asClass(BotTrigger).singleton(),
  contentGenerationService: asClass(ContentGenerationService).singleton(),
  loomSearchService: asClass(LoomSearchService).singleton(),
  manifestEditor: asClass(ManifestEditor).singleton(),
  matchActionService: asClass(MatchActionService).singleton(),
  matchmakingService: asClass(MatchmakingService).singleton(),
  rateLimitService: asClass(RateLimitService).singleton(),
  remixSuggestionService: asClass(RemixSuggestionService).singleton(),
  streamingService: asClass(StreamingService).singleton(),
  s3Service: asFunction(() => {
    return new S3Service({
      region: process.env.AWS_REGION!,
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      bucket: process.env.AWS_S3_BUCKET!,
    });
  }).singleton(),
});

// Export the configured container and database
export { container, database };
