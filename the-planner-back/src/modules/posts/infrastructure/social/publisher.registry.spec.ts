import { describe, expect, it } from 'vitest';
import { FakeSocialPublisher } from '../../../../../test/support/fakes.js';
import type { InstagramPublisher } from './instagram.publisher.js';
import { SocialPublisherRegistry } from './publisher.registry.js';
import type { TikTokPublisher } from './tiktok.publisher.js';

describe('SocialPublisherRegistry', () => {
  it('resolves each registered platform adapter', () => {
    const instagram = new FakeSocialPublisher('instagram');
    const tiktok = new FakeSocialPublisher('tiktok');
    const registry = new SocialPublisherRegistry(
      instagram as unknown as InstagramPublisher,
      tiktok as unknown as TikTokPublisher,
    );

    expect(registry.forPlatform('instagram')).toBe(instagram);
    expect(registry.forPlatform('tiktok')).toBe(tiktok);
  });
});
