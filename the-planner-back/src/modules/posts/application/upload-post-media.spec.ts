import { describe, expect, it } from 'vitest';
import type { Permission } from '../../workspaces/domain/permission.js';
import {
  createAccessService,
  FakeMediaStorage,
  makeGroup,
  makeUser,
  makeWorkspace,
} from '../../../../test/support/fakes.js';
import { UploadPostMediaUseCase } from './use-cases/upload-post-media.use-case.js';

const file = {
  buffer: Buffer.from('image-bytes'),
  filename: 'poster.png',
  mimeType: 'image/png',
  size: 11,
};

function harness(permissions: Permission[] = ['media:upload']) {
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
    permissions,
  });
  const { access } = createAccessService([workspace], [group]);
  const storage = new FakeMediaStorage();
  return {
    actor,
    storage,
    useCase: new UploadPostMediaUseCase(storage, access),
  };
}

describe('UploadPostMediaUseCase', () => {
  it('stores the upload through the media port', async () => {
    const h = harness();

    const stored = await h.useCase.execute(h.actor, 'workspace-1', file);

    expect(stored).toEqual({
      url: '/uploads/poster.png',
      filename: 'poster.png',
      mimeType: 'image/png',
      size: 11,
    });
    expect(h.storage.saved).toEqual([file]);
  });

  it('requires media upload permission', async () => {
    const h = harness(['posts:view']);

    await expect(
      h.useCase.execute(h.actor, 'workspace-1', file),
    ).rejects.toMatchObject({ code: 'forbidden' });
    expect(h.storage.saved).toHaveLength(0);
  });

  it('surfaces storage failures to the caller', async () => {
    const h = harness();
    h.storage.fail = new Error('Disk full');

    await expect(
      h.useCase.execute(h.actor, 'workspace-1', file),
    ).rejects.toThrow('Disk full');
  });
});
