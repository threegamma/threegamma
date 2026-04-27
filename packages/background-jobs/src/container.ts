import { createSharedContainer, type SharedContainerServices } from "@fifth-door/container";
import { LoomSearchService } from "@fifth-door/loom/search";
import type { DenoPoolManager } from "@fifth-door/loom/worker/DenoPoolManager";
import { CapabilityGapService, SnapshotService } from "@fifth-door/loom-agent";
import { S3Service } from "@fifth-door/utils";
import { asClass, asFunction } from "awilix";
import { SessionManager } from "./session";

export interface JobsContainer extends SharedContainerServices {
  loomSearchService: LoomSearchService;
  denoPool: DenoPoolManager;
  snapshotService: SnapshotService;
  capabilityGapService: CapabilityGapService;
  sessionManager: SessionManager;
  s3Service: S3Service;
}

// Create shared container with all common services
const { container, database } = createSharedContainer<JobsContainer>();

// Register jobs-specific services
container.register({
  loomSearchService: asClass(LoomSearchService).singleton(),
  snapshotService: asClass(SnapshotService).singleton(),
  capabilityGapService: asClass(CapabilityGapService).singleton(),
  sessionManager: asClass(SessionManager).singleton(),
  s3Service: asFunction(() => {
    return new S3Service({
      region: process.env.AWS_REGION!,
      bucket: process.env.AWS_S3_BUCKET!,
      accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
    });
  }).singleton(),
});

// Export the configured container
export { container };

// Export database for any direct queries that might be needed
export { database };
