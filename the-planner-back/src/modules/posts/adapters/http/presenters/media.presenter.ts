import { Injectable } from '@nestjs/common';
import type { StoredMedia } from '../../../domain/media-storage.port.js';

export interface StoredMediaResponse {
  url: string;
  filename: string;
  mimeType: string;
  size: number;
}

@Injectable()
export class MediaPresenter {
  toResponse(media: StoredMedia): StoredMediaResponse {
    return {
      url: media.url,
      filename: media.filename,
      mimeType: media.mimeType,
      size: media.size,
    };
  }
}
