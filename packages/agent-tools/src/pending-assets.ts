import { logger } from "@fifth-door/logger";
import type { ChannelEvent } from "@fifth-door/schemas";

export type AssetStatus = "pending" | "generated" | "failed";

export interface PendingAssetResult {
  slug: string;
  event: ChannelEvent;
}

/**
 * Tracks background asset generation promises so the agent can continue
 * working while images generate. Call `awaitAll()` at markBuilt time
 * to ensure everything is done before finalizing.
 *
 * Asset events are emitted as each image finishes so the UI can update
 * during the build, but event handling is serialized to avoid concurrent
 * calls to the event handler (which does S3 uploads, DB writes, and
 * non-atomic counter updates).
 */
export class PendingAssetTracker {
  private pending = new Map<string, Promise<void>>();
  private statuses = new Map<string, AssetStatus>();
  private onEvent: (event: ChannelEvent) => Promise<void>;
  private emissionQueue: Promise<void> = Promise.resolve();

  constructor(onEvent: (event: ChannelEvent) => Promise<void>) {
    this.onEvent = onEvent;
  }

  track(slug: string, promise: Promise<PendingAssetResult | null>): void {
    this.statuses.set(slug, "pending");
    const wrapped = promise
      .then(async (result) => {
        if (!result) {
          logger.warn("Background asset generation returned no data", { slug });
          this.statuses.set(slug, "failed");
          return;
        }

        await this.enqueueEvent(slug, result.event);
      })
      .catch((error) => {
        logger.error("Background asset generation failed", { slug, error });
        this.statuses.set(slug, "failed");
      });

    this.pending.set(slug, wrapped);
  }

  getStatuses(): Record<string, AssetStatus> {
    return Object.fromEntries(this.statuses);
  }

  async awaitAll(): Promise<{ failed: string[]; statuses: Record<string, AssetStatus> }> {
    const entries = [...this.pending.entries()];
    await Promise.all(entries.map(([, p]) => p));
    await this.emissionQueue;

    const statuses = this.getStatuses();
    const failed = entries
      .map(([slug]) => slug)
      .filter((slug) => this.statuses.get(slug) === "failed");
    this.pending.clear();
    return { failed, statuses };
  }

  private enqueueEvent(slug: string, event: ChannelEvent): Promise<void> {
    const emit = this.emissionQueue.then(async () => {
      await this.onEvent(event);
      this.statuses.set(slug, "generated");
    });

    this.emissionQueue = emit.catch((error) => {
      logger.error("Background asset event emission failed", { slug, error });
      this.statuses.set(slug, "failed");
    });

    return this.emissionQueue;
  }
}
