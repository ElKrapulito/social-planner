import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { MediaStoragePort, StoredMedia, UploadFileInput } from '../../domain/media-storage.port.js';

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'image/svg+xml': '.svg',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

/**
 * Filesystem adapter for media. It writes to UPLOAD_DIR and returns a public
 * `/uploads/...` path that Express serves. Swap for S3 in production.
 */
@Injectable()
export class LocalMediaStorage implements MediaStoragePort, OnModuleInit {
  private readonly logger = new Logger(LocalMediaStorage.name);
  readonly directory = resolve(process.env.UPLOAD_DIR ?? 'uploads');

  async onModuleInit(): Promise<void> {
    await mkdir(this.directory, { recursive: true });
    this.logger.log(`Media directory: ${this.directory}`);
  }

  async save(file: UploadFileInput): Promise<StoredMedia> {
    const extension = MIME_EXTENSIONS[file.mimeType] ?? extname(file.filename).toLowerCase() ?? '';
    const safeExtension = /^\.[a-z0-9]{1,8}$/.test(extension) ? extension : '';
    const filename = `${Date.now()}-${randomUUID().slice(0, 8)}${safeExtension}`;
    await writeFile(join(this.directory, filename), file.buffer);

    return {
      url: `/uploads/${filename}`,
      filename,
      mimeType: file.mimeType,
      size: file.size,
    };
  }
}
