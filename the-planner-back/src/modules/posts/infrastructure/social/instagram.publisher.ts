import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { invalid } from '../../../../shared/domain/errors.js';
import type {
  PublishOutcome,
  PublishRequest,
  SocialPublisherPort,
} from '../../domain/social-publisher.port.js';

const GRAPH_VERSION = process.env.INSTAGRAM_GRAPH_VERSION ?? 'v21.0';

/**
 * Instagram Graph API adapter.
 *
 * Set SOCIAL_PUBLISH_MODE=live and provide each account's Instagram Business
 * account id + long-lived access token. In mock mode (the default) publishing
 * is simulated so the whole approval workflow can be demonstrated locally.
 */
@Injectable()
export class InstagramPublisher implements SocialPublisherPort {
  readonly platform = 'instagram' as const;
  private readonly logger = new Logger(InstagramPublisher.name);

  async publish({ post, account }: PublishRequest): Promise<PublishOutcome> {
    const caption = [post.caption, ...post.hashtags.map((tag) => `#${tag}`)]
      .filter(Boolean)
      .join('\n\n');

    if ((process.env.SOCIAL_PUBLISH_MODE ?? 'mock') !== 'live') {
      const id = `ig_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      this.logger.log(`[mock] Published post ${post.id} to @${account.handle} (${id}).`);
      return { externalPostId: id, url: `https://www.instagram.com/p/${id}/` };
    }

    if (!account.accessToken || !account.externalAccountId) {
      throw invalid(`Instagram account @${account.handle} is missing its token or account id.`);
    }

    const media = post.media[0];
    if (!media) {
      throw invalid('Instagram requires at least one image or video.');
    }

    const token = account.accessToken;
    const userId = account.externalAccountId;
    const base = `https://graph.facebook.com/${GRAPH_VERSION}`;
    const isVideo = media.mimeType.startsWith('video/');
    const mediaUrl = this.absoluteUrl(media.url);

    const containerBody = new URLSearchParams({
      access_token: token,
      caption,
      ...(isVideo
        ? { media_type: 'REELS', video_url: mediaUrl }
        : { image_url: mediaUrl }),
    });

    const containerResponse = await fetch(`${base}/${userId}/media`, {
      method: 'POST',
      body: containerBody,
    });
    const container = (await containerResponse.json()) as { id?: string; error?: { message?: string } };
    if (!containerResponse.ok || !container.id) {
      throw invalid(container.error?.message ?? 'Instagram rejected the media container.');
    }

    const publishResponse = await fetch(`${base}/${userId}/media_publish`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: token, creation_id: container.id }),
    });
    const published = (await publishResponse.json()) as {
      id?: string;
      error?: { message?: string };
    };
    if (!publishResponse.ok || !published.id) {
      throw invalid(published.error?.message ?? 'Instagram rejected the publish request.');
    }

    let url = `https://www.instagram.com/p/${published.id}/`;
    try {
      const infoResponse = await fetch(
        `${base}/${published.id}?fields=permalink&access_token=${encodeURIComponent(token)}`,
      );
      const info = (await infoResponse.json()) as { permalink?: string };
      if (info.permalink) {
        url = info.permalink;
      }
    } catch {
      // The permalink is a nice-to-have; the publish already succeeded.
    }

    return { externalPostId: published.id, url };
  }

  private absoluteUrl(url: string): string {
    if (/^https?:\/\//.test(url)) {
      return url;
    }
    const publicBase = process.env.PUBLIC_MEDIA_BASE_URL;
    if (!publicBase) {
      throw invalid(
        'Instagram needs a public media URL. Set PUBLIC_MEDIA_BASE_URL or use an absolute media URL.',
      );
    }
    return new URL(url, publicBase).toString();
  }
}
