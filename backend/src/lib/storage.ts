import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs";
import path from "path";
import { nanoid } from "nanoid";
import { signPhotoAccess } from "./auth";
import { imageExtensions } from "./images";

export interface StoredFile {
  key: string;
  location: string;
}

export interface StorageDriver {
  save(eventId: string, originalName: string, buffer: Buffer, mimeType: string): Promise<StoredFile>;
  resolveUrl(key: string): string | Promise<string>;
  remove(key: string): Promise<void>;
}

export const UPLOAD_ROOT = path.join(__dirname, "..", "..", "uploads");

class LocalStorageDriver implements StorageDriver {
  constructor() {
    if (!fs.existsSync(UPLOAD_ROOT)) {
      fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
    }
  }

  async save(eventId: string, _name: string, buffer: Buffer, mimeType: string): Promise<StoredFile> {
    const eventDir = path.join(UPLOAD_ROOT, eventId);
    if (!fs.existsSync(eventDir)) {
      fs.mkdirSync(eventDir, { recursive: true });
    }
    const ext = imageExtensions.get(mimeType);
    if (!ext) throw new Error("Unsupported image format");
    const key = `${eventId}/${nanoid()}${ext}`;
    fs.writeFileSync(path.join(UPLOAD_ROOT, key), buffer);
    return { key, location: key };
  }

  async remove(key: string): Promise<void> {
    await fs.promises.rm(path.join(UPLOAD_ROOT, key), { force: true });
  }

  resolveUrl(key: string): string {
    const pathname = key.split("/").map(encodeURIComponent).join("/");
    return `/files/${pathname}?access=${encodeURIComponent(signPhotoAccess(key))}`;
  }
}

class S3StorageDriver implements StorageDriver {
  private client = new S3Client({
    region: process.env.AWS_REGION,
    endpoint: process.env.S3_ENDPOINT,
    forcePathStyle: Boolean(process.env.S3_ENDPOINT),
  });

  async save(eventId: string, _name: string, buffer: Buffer, mimeType: string): Promise<StoredFile> {
    const key = eventId + "/" + nanoid();
    await this.client.send(new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET, Key: key, Body: buffer, ContentType: mimeType,
    }));
    return { key, location: key };
  }

  async remove(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET, Key: key,
    }));
  }

  resolveUrl(key: string) {
    return getSignedUrl(this.client, new GetObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET, Key: key,
    }), { expiresIn: 900 });
  }
}

class SupabaseStorageDriver implements StorageDriver {
  private async request(key: string, init: RequestInit = {}) {
    const url = new URL(process.env.PHOTO_STORAGE_URL!);
    url.searchParams.set("key", key);
    const response = await fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: "Bearer " + process.env.PHOTO_STORAGE_TOKEN },
    });
    if (!response.ok) throw new Error("Photo storage request failed");
    return response;
  }
  async save(eventId: string, _name: string, buffer: Buffer, mimeType: string): Promise<StoredFile> {
    const key = eventId + "/" + nanoid();
    await this.request(key, { method: "PUT", headers: { "Content-Type": mimeType }, body: new Uint8Array(buffer) });
    return { key, location: key };
  }
  async remove(key: string): Promise<void> {
    await this.request(key, { method: "DELETE" });
  }

  async resolveUrl(key: string): Promise<string> {
    const response = await this.request(key);
    return (await response.json() as { url: string }).url;
  }
}

export const storage: StorageDriver = process.env.PHOTO_STORAGE_URL
  ? new SupabaseStorageDriver()
  : process.env.VERCEL || process.env.STORAGE_DRIVER === "s3" ? new S3StorageDriver() : new LocalStorageDriver();
