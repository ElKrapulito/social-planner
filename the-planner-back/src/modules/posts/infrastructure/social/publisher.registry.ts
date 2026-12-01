import { Injectable } from '@nestjs/common';
import type {
  SocialPublisherPort,
  SocialPublisherRegistryPort,
} from '../../domain/social-publisher.port.js';
import { InstagramPublisher } from './instagram.publisher.js';
import { TikTokPublisher } from './tiktok.publisher.js';

@Injectable()
export class SocialPublisherRegistry implements SocialPublisherRegistryPort {
  private readonly publishers: Map<'instagram' | 'tiktok', SocialPublisherPort>;

  constructor(instagram: InstagramPublisher, tiktok: TikTokPublisher) {
    this.publishers = new Map<'instagram' | 'tiktok', SocialPublisherPort>();
    this.publishers.set('instagram', instagram);
    this.publishers.set('tiktok', tiktok);
  }

  forPlatform(platform: 'instagram' | 'tiktok'): SocialPublisherPort {
    const publisher = this.publishers.get(platform);
    if (!publisher) {
      throw new Error(`No publisher adapter registered for ${platform}.`);
    }
    return publisher;
  }
}
