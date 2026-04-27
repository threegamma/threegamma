import { randomUUID } from "node:crypto";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Check if a URL is from our S3 bucket.
 * Used to distinguish S3 URLs (need signing) from external URLs (like Reddit snoovatars).
 */
export function isS3Url(url: string): boolean {
  return url.includes(".s3.") && url.includes(".amazonaws.com");
}

/**
 * Extract S3 key from a full S3 URL.
 * Example: "https://bucket.s3.region.amazonaws.com/path/to/file.png" -> "path/to/file.png"
 */
export function extractS3Key(s3Url: string): string {
  const urlParts = s3Url.split("/");
  return urlParts.slice(3).join("/");
}

export interface S3ServiceConfig {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

export class S3Service {
  private client: S3Client;
  private bucket: string;
  private region: string;

  constructor(config: S3ServiceConfig) {
    this.client = new S3Client({
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
    this.bucket = config.bucket;
    this.region = config.region;
  }

  async generateSignedUploadUrl(
    key: string,
    contentType: string,
    expiresIn: number = 3600,
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });

    return await getSignedUrl(this.client, command, { expiresIn });
  }

  async generateSignedDownloadUrl(key: string, expiresIn: number = 3600): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    return await getSignedUrl(this.client, command, { expiresIn });
  }

  /**
   * Sign a URL if it's from our S3 bucket, otherwise return as-is.
   * Useful for avatar URLs that may be S3 (internal) or external (Reddit snoovatars).
   */
  async signUrlIfS3(url: string | null, expiresIn: number = 3600): Promise<string | null> {
    if (!url) return null;
    if (!isS3Url(url)) return url;

    const key = extractS3Key(url);
    return await this.generateSignedDownloadUrl(key, expiresIn);
  }

  async deleteAsset(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    await this.client.send(command);
  }

  async getObjectMetadata(key: string): Promise<{ contentType?: string }> {
    const command = new HeadObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    const response = await this.client.send(command);
    return {
      contentType: response.ContentType,
    };
  }

  async fileExists(key: string): Promise<boolean> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      await this.client.send(command);
      return true;
    } catch (error) {
      const errorCode = (error as { Code?: string; name?: string })?.Code;
      const errorName = (error as { Code?: string; name?: string })?.name;
      if (errorCode === "NotFound" || errorName === "NotFound") {
        return false;
      }
      throw error;
    }
  }

  generateAssetKey(gameId: number, slug: string, extension: string): string {
    return `games/${gameId}/assets/${slug}.${extension}`;
  }

  generateVersionedAssetKey(gameId: number, slug: string, extension: string): string {
    const version = `${Date.now()}-${randomUUID().slice(0, 8)}`;
    return `games/${gameId}/assets/${slug}-${version}.${extension}`;
  }

  generateGameCoverKey(gameId: number, extension: string): string {
    return `games/${gameId}/cover.${extension}`;
  }

  getAssetUrl(key: string): string {
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  async uploadFile(key: string, fileData: Buffer, contentType: string): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Body: fileData,
      ContentType: contentType,
    });

    await this.client.send(command);
    return this.getAssetUrl(key);
  }

  async downloadAndUpload(imageUrl: string, key: string, contentType: string): Promise<string> {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.statusText}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    return await this.uploadFile(key, buffer, contentType);
  }

  async downloadAsDataUrl(key: string): Promise<string | null> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.client.send(command);

      if (!response.Body) {
        return null;
      }

      const chunks: Uint8Array[] = [];
      for await (const chunk of response.Body as AsyncIterable<Uint8Array>) {
        chunks.push(chunk);
      }
      const buffer = Buffer.concat(chunks);
      const contentType = response.ContentType || "image/png";
      const base64 = buffer.toString("base64");
      return `data:${contentType};base64,${base64}`;
    } catch (error) {
      const errorCode = (error as { Code?: string })?.Code;
      if (errorCode === "AccessDenied" || errorCode === "NoSuchKey") {
        return null;
      }
      throw error;
    }
  }
}
