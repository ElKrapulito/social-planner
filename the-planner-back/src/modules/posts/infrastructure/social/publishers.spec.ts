import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  makeAccount,
  makePost,
} from '../../../../../test/support/fakes.js';
import { InstagramPublisher } from './instagram.publisher.js';
import { TikTokPublisher } from './tiktok.publisher.js';

const image = {
  url: '/uploads/poster.jpg',
  altText: 'Poster',
  filename: 'poster.jpg',
  mimeType: 'image/jpeg',
  size: 100,
};
const video = {
  url: '/uploads/reel.mp4',
  altText: 'Reel',
  filename: 'reel.mp4',
  mimeType: 'video/mp4',
  size: 200,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('InstagramPublisher', () => {
  it('simulates publishing in mock mode', async () => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const publisher = new InstagramPublisher();
    const post = makePost({ caption: 'Open studio', media: [image] });
    const account = makeAccount({ handle: 'northlight.studio' });

    const outcome = await publisher.publish({ post, account });

    expect(outcome.externalPostId).toMatch(/^ig_[a-f0-9]{16}$/);
    expect(outcome.url).toBe(
      `https://www.instagram.com/p/${outcome.externalPostId}/`,
    );
  });

  it('validates live-mode credentials and media before calling the graph API', async () => {
    vi.stubEnv('SOCIAL_PUBLISH_MODE', 'live');
    const publisher = new InstagramPublisher();
    const post = makePost({ media: [image] });

    await expect(
      publisher.publish({
        post,
        account: makeAccount({ accessToken: null }),
      }),
    ).rejects.toThrow(/missing its token or account id/);
    await expect(
      publisher.publish({
        post,
        account: makeAccount({ accessToken: 'token' }),
      }),
    ).rejects.toThrow(/missing its token or account id/);
    await expect(
      publisher.publish({
        post: makePost({ media: [] }),
        account: makeAccount({
          accessToken: 'token',
          externalAccountId: 'ig-user',
        }),
      }),
    ).rejects.toThrow('Instagram requires at least one image or video.');

    vi.stubEnv('PUBLIC_MEDIA_BASE_URL', '');
    await expect(
      publisher.publish({
        post,
        account: makeAccount({
          accessToken: 'token',
          externalAccountId: 'ig-user',
        }),
      }),
    ).rejects.toThrow(/needs a public media URL/);
  });

  it('creates a media container, publishes it and reads the permalink', async () => {
    vi.stubEnv('SOCIAL_PUBLISH_MODE', 'live');
    vi.stubEnv('PUBLIC_MEDIA_BASE_URL', 'https://media.example.com');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'container-1' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 'published-1' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          permalink: 'https://www.instagram.com/p/published-1/',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);
    const publisher = new InstagramPublisher();
    const post = makePost({
      caption: 'Open studio',
      media: [image],
      hashtags: [],
    });
    post.hashtags = ['openstudio'];
    const account = makeAccount({
      handle: 'northlight.studio',
      accessToken: 'secret-token',
      externalAccountId: 'ig-user',
    });

    const outcome = await publisher.publish({ post, account });

    expect(outcome).toEqual({
      externalPostId: 'published-1',
      url: 'https://www.instagram.com/p/published-1/',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [containerUrl, containerInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(containerUrl).toBe(
      'https://graph.facebook.com/v21.0/ig-user/media',
    );
    expect(containerInit.method).toBe('POST');
    const containerBody = containerInit.body as URLSearchParams;
    expect(containerBody.get('image_url')).toBe(
      'https://media.example.com/uploads/poster.jpg',
    );
    expect(containerBody.get('caption')).toContain('#openstudio');
    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      'https://graph.facebook.com/v21.0/ig-user/media_publish',
    );
  });

  it('surfaces graph API rejection messages', async () => {
    vi.stubEnv('SOCIAL_PUBLISH_MODE', 'live');
    vi.stubEnv('PUBLIC_MEDIA_BASE_URL', 'https://media.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: { message: 'Media rejected.' } }),
      })),
    );
    const publisher = new InstagramPublisher();

    await expect(
      publisher.publish({
        post: makePost({ media: [image] }),
        account: makeAccount({
          accessToken: 'token',
          externalAccountId: 'ig-user',
        }),
      }),
    ).rejects.toThrow('Media rejected.');
  });
});

describe('TikTokPublisher', () => {
  it('simulates publishing in mock mode', async () => {
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const publisher = new TikTokPublisher();
    const post = makePost({ caption: 'Open studio', media: [video] });
    const account = makeAccount({
      platform: 'tiktok',
      handle: 'northlight',
    });

    const outcome = await publisher.publish({ post, account });

    expect(outcome.externalPostId).toMatch(/^tt_[a-f0-9]{16}$/);
    expect(outcome.url).toBe(
      `https://www.tiktok.com/@northlight/video/${outcome.externalPostId}`,
    );
  });

  it('validates live-mode credentials, video and public URLs', async () => {
    vi.stubEnv('SOCIAL_PUBLISH_MODE', 'live');
    const publisher = new TikTokPublisher();

    await expect(
      publisher.publish({
        post: makePost({ media: [video] }),
        account: makeAccount({ platform: 'tiktok', accessToken: null }),
      }),
    ).rejects.toThrow(/missing its access token/);
    await expect(
      publisher.publish({
        post: makePost({ media: [image] }),
        account: makeAccount({ platform: 'tiktok', accessToken: 'token' }),
      }),
    ).rejects.toThrow('TikTok requires a video asset.');

    vi.stubEnv('PUBLIC_MEDIA_BASE_URL', '');
    await expect(
      publisher.publish({
        post: makePost({ media: [video] }),
        account: makeAccount({ platform: 'tiktok', accessToken: 'token' }),
      }),
    ).rejects.toThrow(/needs a public video URL/);
  });

  it('initializes a pull-from-url publish and returns the publish id', async () => {
    vi.stubEnv('SOCIAL_PUBLISH_MODE', 'live');
    vi.stubEnv('PUBLIC_MEDIA_BASE_URL', 'https://media.example.com');
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ data: { publish_id: 'publish-1' } }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const publisher = new TikTokPublisher();
    const post = makePost({
      caption: 'Open studio',
      media: [video],
      hashtags: [],
    });
    post.hashtags = ['openstudio'];
    const account = makeAccount({
      platform: 'tiktok',
      handle: 'northlight',
      accessToken: 'secret-token',
    });

    const outcome = await publisher.publish({ post, account });

    expect(outcome).toEqual({
      externalPostId: 'publish-1',
      url: 'https://www.tiktok.com/@northlight',
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://open.tiktokapis.com/v2/post/publish/video/init/',
    );
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer secret-token',
    );
    const body = JSON.parse(init.body as string) as {
      post_info: { title: string };
      source_info: { video_url: string };
    };
    expect(body.post_info.title).toContain('#openstudio');
    expect(body.source_info.video_url).toBe(
      'https://media.example.com/uploads/reel.mp4',
    );
  });

  it('surfaces TikTok rejection messages', async () => {
    vi.stubEnv('SOCIAL_PUBLISH_MODE', 'live');
    vi.stubEnv('PUBLIC_MEDIA_BASE_URL', 'https://media.example.com');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: { message: 'Video rejected.' } }),
      })),
    );
    const publisher = new TikTokPublisher();

    await expect(
      publisher.publish({
        post: makePost({ media: [video] }),
        account: makeAccount({
          platform: 'tiktok',
          accessToken: 'token',
        }),
      }),
    ).rejects.toThrow('Video rejected.');
  });
});
