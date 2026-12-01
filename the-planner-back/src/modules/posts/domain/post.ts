import { conflict, invalid } from '../../../shared/domain/errors.js';
import { newId } from '../../../shared/domain/id.js';
import {
  type ApprovalInfo,
  type FeedbackItem,
  type MediaAsset,
  type PostActor,
  type PostHistoryEntry,
  type PostProps,
  type PostSection,
  type PostStatus,
  type PostTarget,
  type PublishResult,
} from './post.types.js';

const emptyApproval = (): ApprovalInfo => ({
  requestedAt: null,
  requestedBy: null,
  requestedByName: null,
  decidedAt: null,
  decidedBy: null,
  decidedByName: null,
  comment: null,
});

const normalizeHashtags = (hashtags: string[]): string[] => {
  const cleaned = hashtags
    .map((tag) => tag.trim().replace(/^#+/, '').replace(/\s+/g, ''))
    .filter(Boolean);
  return [...new Set(cleaned)].slice(0, 30);
};

export class Post {
  id: string;
  workspaceId: string;
  campaignId: string | null;
  caption: string;
  hashtags: string[];
  media: MediaAsset[];
  targets: PostTarget[];
  scheduledAt: Date | null;
  timezone: string;
  status: PostStatus;
  authorId: string;
  authorName: string;
  approval: ApprovalInfo;
  feedback: FeedbackItem[];
  history: PostHistoryEntry[];
  publishResults: PublishResult[];
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(props: PostProps) {
    this.id = props.id;
    this.workspaceId = props.workspaceId;
    this.campaignId = props.campaignId;
    this.caption = props.caption;
    this.hashtags = [...props.hashtags];
    this.media = props.media.map((asset) => ({ ...asset }));
    this.targets = props.targets.map((target) => ({ ...target }));
    this.scheduledAt = props.scheduledAt ? new Date(props.scheduledAt) : null;
    this.timezone = props.timezone;
    this.status = props.status;
    this.authorId = props.authorId;
    this.authorName = props.authorName;
    this.approval = {
      ...props.approval,
      requestedAt: props.approval.requestedAt ? new Date(props.approval.requestedAt) : null,
      decidedAt: props.approval.decidedAt ? new Date(props.approval.decidedAt) : null,
    };
    this.feedback = props.feedback.map((item) => ({
      ...item,
      createdAt: new Date(item.createdAt),
      resolvedAt: item.resolvedAt ? new Date(item.resolvedAt) : null,
    }));
    this.history = props.history.map((entry) => ({
      ...entry,
      at: new Date(entry.at),
    }));
    this.publishResults = props.publishResults.map((result) => ({
      ...result,
      publishedAt: result.publishedAt ? new Date(result.publishedAt) : null,
    }));
    this.publishedAt = props.publishedAt ? new Date(props.publishedAt) : null;
    this.createdAt = new Date(props.createdAt);
    this.updatedAt = new Date(props.updatedAt);
  }

  get editable(): boolean {
    return this.status === 'draft' || this.status === 'changes_requested';
  }

  get pendingFeedbackCount(): number {
    return this.feedback.filter((item) => !item.resolved).length;
  }

  private record(
    actor: PostActor,
    action: string,
    summary: string,
    options: {
      section?: PostSection | null;
      before?: Record<string, unknown> | null;
      after?: Record<string, unknown> | null;
      at?: Date;
    } = {},
  ): void {
    const at = options.at ?? new Date();
    this.history.push({
      id: newId(),
      action,
      section: options.section ?? null,
      summary,
      actorId: actor.id,
      actorName: actor.name,
      at,
      before: options.before ?? null,
      after: options.after ?? null,
    });
    this.updatedAt = at;
  }

  private assertEditable(): void {
    if (!this.editable) {
      throw conflict('Only draft or changes-requested posts can be edited.');
    }
  }

  update(
    input: {
      caption?: string;
      hashtags?: string[];
      media?: MediaAsset[];
      targets?: PostTarget[];
      scheduledAt?: Date | null;
      timezone?: string;
      campaignId?: string | null;
    },
    actor: PostActor,
  ): void {
    this.assertEditable();

    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    const touchedSections = new Set<PostSection>();

    if (input.caption !== undefined && input.caption !== this.caption) {
      before.caption = this.caption;
      this.caption = input.caption.trim();
      after.caption = this.caption;
      touchedSections.add('caption');
    }
    if (input.hashtags !== undefined) {
      const next = normalizeHashtags(input.hashtags);
      if (JSON.stringify(next) !== JSON.stringify(this.hashtags)) {
        before.hashtags = this.hashtags;
        this.hashtags = next;
        after.hashtags = next;
        touchedSections.add('hashtags');
      }
    }
    if (input.media !== undefined && JSON.stringify(input.media) !== JSON.stringify(this.media)) {
      before.media = this.media;
      this.media = input.media.map((asset) => ({ ...asset }));
      after.media = this.media;
      touchedSections.add('media');
    }
    if (input.targets !== undefined) {
      const nextTargets = input.targets.map((target) => ({ ...target }));
      if (JSON.stringify(nextTargets) !== JSON.stringify(this.targets)) {
        before.targets = this.targets;
        this.targets = nextTargets;
        after.targets = nextTargets;
        touchedSections.add('targets');
      }
    }
    if (input.scheduledAt !== undefined) {
      const nextDate = input.scheduledAt ? new Date(input.scheduledAt) : null;
      if (nextDate && Number.isNaN(nextDate.getTime())) {
        throw invalid('The scheduled date is invalid.');
      }
      const current = this.scheduledAt?.toISOString() ?? null;
      const next = nextDate?.toISOString() ?? null;
      if (next !== current) {
        before.scheduledAt = current;
        this.scheduledAt = nextDate;
        after.scheduledAt = next;
        touchedSections.add('schedule');
      }
    }
    if (input.timezone !== undefined && input.timezone !== this.timezone) {
      this.timezone = input.timezone;
      touchedSections.add('schedule');
    }
    if (input.campaignId !== undefined && input.campaignId !== this.campaignId) {
      before.campaignId = this.campaignId;
      this.campaignId = input.campaignId;
      after.campaignId = input.campaignId;
      touchedSections.add('general');
    }

    if (touchedSections.size > 0) {
      this.record(actor, 'updated', `Updated ${[...touchedSections].join(', ')}.`, {
        section: touchedSections.size === 1 ? [...touchedSections][0] : null,
        before,
        after,
      });
    }
  }

  submit(actor: PostActor): void {
    this.assertEditable();
    if (!this.caption.trim()) {
      throw invalid('Add a caption before submitting for approval.');
    }
    if (this.targets.length === 0) {
      throw invalid('Select at least one social account before submitting.');
    }
    if (this.media.length === 0) {
      throw invalid('Add at least one image or video before submitting.');
    }

    const now = new Date();
    this.status = 'pending_approval';
    this.approval = {
      ...emptyApproval(),
      requestedAt: now,
      requestedBy: actor.id,
      requestedByName: actor.name,
    };
    this.record(actor, 'submitted', 'Submitted for approval.', { at: now });
  }

  approve(actor: PostActor, comment?: string): void {
    if (this.status !== 'pending_approval') {
      throw conflict('Only posts waiting for approval can be approved.');
    }
    const now = new Date();
    this.approval = {
      ...this.approval,
      decidedAt: now,
      decidedBy: actor.id,
      decidedByName: actor.name,
      comment: comment?.trim() || null,
    };
    this.status = this.scheduledAt ? 'scheduled' : 'approved';
    this.record(
      actor,
      'approved',
      this.scheduledAt
        ? `Approved and queued for ${this.scheduledAt.toISOString()}.`
        : 'Approved. Ready to schedule.',
      { at: now },
    );
  }

  requestChanges(actor: PostActor, comment: string, section: PostSection = 'general'): void {
    if (this.status !== 'pending_approval') {
      throw conflict('Only posts waiting for approval can be sent back for changes.');
    }
    const now = new Date();
    this.status = 'changes_requested';
    this.approval = {
      ...this.approval,
      decidedAt: now,
      decidedBy: actor.id,
      decidedByName: actor.name,
      comment: comment.trim(),
    };
    if (comment.trim()) {
      this.feedback.push({
        id: newId(),
        section,
        message: comment.trim(),
        authorId: actor.id,
        authorName: actor.name,
        resolved: false,
        createdAt: now,
        resolvedAt: null,
        resolvedBy: null,
        resolvedByName: null,
      });
    }
    this.record(actor, 'changes_requested', `Requested changes on ${section}.`, {
      section,
      at: now,
    });
  }

  schedule(actor: PostActor, scheduledAt: Date): void {
    if (
      this.status !== 'approved' &&
      this.status !== 'scheduled' &&
      this.status !== 'failed'
    ) {
      throw conflict('Only approved, scheduled or failed posts can be rescheduled.');
    }
    if (Number.isNaN(scheduledAt.getTime())) {
      throw invalid('The scheduled date is invalid.');
    }
    const previous = this.scheduledAt;
    this.scheduledAt = scheduledAt;
    this.status = 'scheduled';
    this.record(actor, 'scheduled', `Scheduled for ${scheduledAt.toISOString()}.`, {
      section: 'schedule',
      before: { scheduledAt: previous?.toISOString() ?? null },
      after: { scheduledAt: scheduledAt.toISOString() },
    });
  }

  addFeedback(actor: PostActor, section: PostSection, message: string): FeedbackItem {
    const now = new Date();
    const item: FeedbackItem = {
      id: newId(),
      section,
      message: message.trim(),
      authorId: actor.id,
      authorName: actor.name,
      resolved: false,
      createdAt: now,
      resolvedAt: null,
      resolvedBy: null,
      resolvedByName: null,
    };
    this.feedback.push(item);
    this.record(actor, 'feedback_added', `Left feedback on ${section}.`, {
      section,
      at: now,
    });
    return item;
  }

  resolveFeedback(actor: PostActor, feedbackId: string): void {
    const item = this.feedback.find((entry) => entry.id === feedbackId);
    if (!item) {
      throw invalid('That feedback comment does not exist.');
    }
    if (item.resolved) {
      return;
    }
    const now = new Date();
    item.resolved = true;
    item.resolvedAt = now;
    item.resolvedBy = actor.id;
    item.resolvedByName = actor.name;
    this.record(actor, 'feedback_resolved', `Resolved feedback on ${item.section}.`, {
      section: item.section,
      at: now,
    });
  }

  beginPublishing(actor: PostActor): void {
    if (
      this.status !== 'approved' &&
      this.status !== 'scheduled' &&
      this.status !== 'failed'
    ) {
      throw conflict('Only approved, scheduled or failed posts can be published.');
    }
    this.status = 'publishing';
    this.record(actor, 'publishing_started', 'Started publishing to social accounts.');
  }

  markPublished(actor: PostActor, results: PublishResult[]): void {
    if (this.status !== 'publishing') {
      throw conflict('This post is not being published.');
    }
    const now = new Date();
    this.status = 'published';
    this.publishedAt = now;
    this.publishResults = results;
    this.record(actor, 'published', `Published to ${results.length} account(s).`, { at: now });
  }

  markFailed(actor: PostActor, results: PublishResult[]): void {
    if (this.status !== 'publishing') {
      throw conflict('This post is not being published.');
    }
    this.publishResults = results;
    this.status = 'failed';
    this.record(actor, 'publish_failed', 'Publishing failed. Check the account connection.', {
      at: new Date(),
    });
  }

  static create(input: {
    workspaceId: string;
    author: PostActor;
    caption?: string;
    hashtags?: string[];
    media?: MediaAsset[];
    targets: PostTarget[];
    scheduledAt?: Date | null;
    timezone?: string;
    campaignId?: string | null;
  }): Post {
    const now = new Date();
    const post = new Post({
      id: newId(),
      workspaceId: input.workspaceId,
      campaignId: input.campaignId ?? null,
      caption: input.caption?.trim() ?? '',
      hashtags: normalizeHashtags(input.hashtags ?? []),
      media: input.media ?? [],
      targets: input.targets,
      scheduledAt: input.scheduledAt ?? null,
      timezone: input.timezone ?? 'UTC',
      status: 'draft',
      authorId: input.author.id,
      authorName: input.author.name,
      approval: emptyApproval(),
      feedback: [],
      history: [],
      publishResults: [],
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    post.record(input.author, 'created', 'Created the post.', { at: now });
    return post;
  }
}
