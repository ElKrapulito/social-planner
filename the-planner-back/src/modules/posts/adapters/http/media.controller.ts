import {
  BadRequestException,
  Controller,
  Post,
  Param,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../../../shared/adapters/http/current-user.decorator.js';
import type { User } from '../../../users/domain/user.js';
import { PostsService } from '../../application/posts.service.js';

const ACCEPTED_MEDIA = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

@Controller('workspaces/:workspaceId/media')
export class MediaController {
  constructor(private readonly posts: PostsService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: User,
    @Param('workspaceId') workspaceId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Attach a file in the "file" field.');
    }
    if (!ACCEPTED_MEDIA.has(file.mimetype)) {
      throw new BadRequestException('Use a JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV file.');
    }

    return this.posts.uploadMedia(user, workspaceId, {
      buffer: file.buffer,
      filename: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
    });
  }
}
