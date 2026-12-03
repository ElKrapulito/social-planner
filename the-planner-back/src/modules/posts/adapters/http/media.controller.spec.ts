import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import {
  createAccessService,
  FakeMediaStorage,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../../test/support/fakes.js';
import { UploadPostMediaUseCase } from '../../application/use-cases/upload-post-media.use-case.js';
import { MediaPresenter } from './presenters/media.presenter.js';
import { MediaController } from './media.controller.js';

function makeController() {
  const actor = makeUser({ id: 'creator-1' });
  const workspace = makeWorkspace({
    id: 'workspace-1',
    memberships: [
      {
        userId: actor.id,
        groupId: 'group-creators',
        addedAt: new Date(0),
        addedBy: 'owner-1',
      },
    ],
  });
  const group = makeGroup({
    id: 'group-creators',
    workspaceId: workspace.id,
    permissions: ['media:upload'],
  });
  const { access } = createAccessService([workspace], [group]);
  const storage = new FakeMediaStorage();
  const useCase = new UploadPostMediaUseCase(storage, access);
  return {
    actor,
    storage,
    controller: new MediaController(useCase, new MediaPresenter()),
  };
}

const file = (overrides: Partial<Express.Multer.File> = {}) =>
  ({
    fieldname: 'file',
    originalname: 'poster.png',
    encoding: '7bit',
    mimetype: 'image/png',
    size: 11,
    buffer: Buffer.from('image-bytes'),
    destination: '',
    filename: '',
    path: '',
    stream: undefined,
    ...overrides,
  }) as Express.Multer.File;

describe('MediaController validation', () => {
  it('rejects a request without a file', async () => {
    const { controller, actor } = makeController();

    await expect(
      controller.upload(actor, 'workspace-1', undefined),
    ).rejects.toMatchObject({
      message: 'Attach a file in the "file" field.',
    });
    await expect(
      controller.upload(actor, 'workspace-1', undefined),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects unsupported mime types before storage', async () => {
    const { controller, actor, storage } = makeController();

    await expect(
      controller.upload(
        actor,
        'workspace-1',
        file({ mimetype: 'application/pdf', originalname: 'brief.pdf' }),
      ),
    ).rejects.toMatchObject({
      message: 'Use a JPG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV file.',
    });
    expect(storage.saved).toHaveLength(0);
  });

  it('passes valid uploads to the use case and presents stored media', async () => {
    const { controller, actor, storage } = makeController();

    const response = await controller.upload(actor, 'workspace-1', file());

    expect(storage.saved[0]?.mimeType).toBe('image/png');
    expect(response).toEqual({
      url: '/uploads/poster.png',
      filename: 'poster.png',
      mimeType: 'image/png',
      size: 11,
    });
  });
});
