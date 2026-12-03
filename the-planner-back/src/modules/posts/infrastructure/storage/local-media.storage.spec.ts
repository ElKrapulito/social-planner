import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalMediaStorage } from './local-media.storage.js';

const directories: string[] = [];

async function makeStorage(): Promise<LocalMediaStorage> {
  const directory = await mkdtemp(join('/tmp/opencode', 'planner-media-'));
  directories.push(directory);
  vi.stubEnv('UPLOAD_DIR', directory);
  const storage = new LocalMediaStorage();
  await storage.onModuleInit();
  return storage;
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(
    directories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe('LocalMediaStorage', () => {
  it('writes the file and derives the extension from the mime type', async () => {
    const storage = await makeStorage();

    const stored = await storage.save({
      buffer: Buffer.from('jpeg-bytes'),
      filename: 'original.bin',
      mimeType: 'image/jpeg',
      size: 10,
    });

    expect(stored.url).toBe(`/uploads/${stored.filename}`);
    expect(stored.filename).toMatch(/^\d+-[a-f0-9]{8}\.jpg$/);
    expect(stored.mimeType).toBe('image/jpeg');
    expect(stored.size).toBe(10);
    expect(
      await readFile(join(storage.directory, stored.filename), 'utf8'),
    ).toBe('jpeg-bytes');
  });

  it('falls back to a safe filename extension when the mime type is unknown', async () => {
    const storage = await makeStorage();

    const video = await storage.save({
      buffer: Buffer.from('video-bytes'),
      filename: 'clip.MP4',
      mimeType: 'application/octet-stream',
      size: 11,
    });
    const withoutExtension = await storage.save({
      buffer: Buffer.from('raw'),
      filename: 'README',
      mimeType: 'application/octet-stream',
      size: 3,
    });

    expect(video.filename).toMatch(/\.mp4$/);
    expect(withoutExtension.filename).toMatch(/^\d+-[a-f0-9]{8}$/);
  });
});
