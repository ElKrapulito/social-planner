export interface UploadFileInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  size: number;
}

export interface StoredMedia {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

export const MEDIA_STORAGE = Symbol('MEDIA_STORAGE');

/** Output port for binary media. Swap the local adapter for S3 later. */
export interface MediaStoragePort {
  save(file: UploadFileInput): Promise<StoredMedia>;
}
