import type { Post } from './post.js';
import type { SocialAccount } from '../../workspaces/domain/social-account.js';

export interface PublishRequest {
  post: Post;
  account: SocialAccount;
}

export interface PublishOutcome {
  externalPostId: string;
  url: string;
}

/**
 * Output port implemented by each social network adapter.
 * The application layer never talks to Instagram or TikTok directly.
 */
export interface SocialPublisherPort {
  readonly platform: 'instagram' | 'tiktok';
  publish(request: PublishRequest): Promise<PublishOutcome>;
}

export const SOCIAL_PUBLISHER_REGISTRY = Symbol('SOCIAL_PUBLISHER_REGISTRY');

export interface SocialPublisherRegistryPort {
  forPlatform(platform: 'instagram' | 'tiktok'): SocialPublisherPort;
}
