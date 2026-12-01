import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { invalid } from '../../../../shared/domain/errors.js';
import type {
  PublishOutcome,
  PublishRequest,
  SocialPublisherPort,
} from '../../domain/social-publisher.port.js';

const TIKTOK_API = 'https://open.tiktokapis.com/v2';

/**
 * TikTok Content Posting API adapter.
 *
 * TikTok's real publishing flow needs a public video URL, plus an app that
 * has been approved for the Content Posting API. In mock mode (default) the
 * publish is simulated. Live mode implements the PULL_FROM_URL init flow and
 * reports the provider payload as the publish result.
 */
@Injectable()
export class TikTokPublisher implements SocialPublisherPort {
  readonly platform = 'tiktok' as const;
  private readonly logger = new Logger(TikTokPublisher.name);

  async publish({ post, account }: PublishRequest): Promise<PublishOutcome> {
    const title = [post.caption, ...post.hashtags.map((tag) => `#${tag}`)]
      .filter(Boolean)
      .join(' ');

    if ((process.env.SOCIAL_PUBLISH_MODE ?? 'mock') !== 'live') {
      const id = `tt_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      this.logger.log(`[mock] Published post ${post.id} to @${account.handle} (${id}).`);
      return { externalPostId: id, url: `https://www.tiktok.com/@${account.handle}/video/${id}` };
    }

    if (!account.accessToken) {
      throw invalid(`TikTok account @${account.handle} is missing its access token.`);
    }
    const video = post.media.find((media) => media.mimeType.startsWith('video/'));
    if (!video) {
      throw invalid('TikTok requires a video asset.');
    }

    const videoUrl = this.absoluteUrl(video.url);
    const response = await fetch(`${TIKTOK_API}/post/publish/video/init/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${account.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify({
        post_info: {
          title: title.slice(0, 2200),
          privacy_level: 'SELF_ONLY',
          disable_comment: false,
          disable_duet: false,
          disable_stitch: false,
        },
        source_info: {
          source: 'PULL_FROM_URL',
          video_url: videoUrl,
        },
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      data?: { publish_id?: string };
      error?: { code?: string; message?: string };
    };

    if (!response.ok || !payload.data?.publish_id) {
      throw invalid(payload.error?.message ?? 'TikTok rejected the publish request.');
    }

    return {
      externalPostId: payload.data.publish_id,
      url: `https://www.tiktok.com/@${account.handle}`,
    };
  }

  private absoluteUrl(url: string): string {
    if (/^https?:\/\//.test(url)) {
      return url;
    }
    const publicBase = process.env.PUBLIC_MEDIA_BASE_URL;
    if (!publicBase) {
      throw invalid(
        'TikTok needs a public video URL. Set PUBLIC_MEDIA_BASE_URL or use an absolute media URL.',
      );
    }
    return new URL(url, publicBase).toString();
  }
}
