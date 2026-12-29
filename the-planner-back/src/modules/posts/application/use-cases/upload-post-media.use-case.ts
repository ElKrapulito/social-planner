import { Inject, Injectable } from '@nestjs/common';
import type { User } from '../../../users/domain/user.js';
import { WorkspaceAccessService } from '../../../workspaces/application/workspace-access.service.js';
import {
  MEDIA_STORAGE,
  type MediaStoragePort,
  type StoredMedia,
  type UploadFileInput,
} from '../../domain/media-storage.port.js';

@Injectable()
export class UploadPostMediaUseCase {
  constructor(
    @Inject(MEDIA_STORAGE)
    private readonly media: MediaStoragePort,
    private readonly access: WorkspaceAccessService,
  ) {}

  async execute(
    actor: User,
    workspaceId: string,
    file: UploadFileInput,
  ): Promise<StoredMedia> {
    await this.access.requirePermission(actor, workspaceId, 'media:upload');
    return this.media.save(file);
  }
}
