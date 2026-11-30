import type { BadgeTone } from 'ui-lib';
import type { Post, PostSection, PostStatus, SocialPlatform } from '../../core/models';

export interface StatusMeta {
  label: string;
  short: string;
  tone: BadgeTone;
  color: string;
}

export const STATUS_META: Record<PostStatus, StatusMeta> = {
  draft: { label: 'Draft', short: 'DRAFT', tone: 'surface', color: 'var(--text)' },
  pending_approval: {
    label: 'Waiting for approval',
    short: 'REVIEW',
    tone: 'highlight',
    color: 'var(--highlight)',
  },
  changes_requested: {
    label: 'Changes requested',
    short: 'CHANGES',
    tone: 'natural2',
    color: 'var(--natural2)',
  },
  approved: { label: 'Approved', short: 'APPROVED', tone: 'accent', color: 'var(--accent)' },
  scheduled: {
    label: 'Scheduled',
    short: 'QUEUED',
    tone: 'secondary',
    color: 'var(--secondary)',
  },
  publishing: {
    label: 'Publishing',
    short: 'SENDING',
    tone: 'natural1',
    color: 'var(--natural1)',
  },
  published: {
    label: 'Published',
    short: 'LIVE',
    tone: 'primary',
    color: 'var(--primary)',
  },
  failed: { label: 'Failed', short: 'FAILED', tone: 'natural2', color: 'var(--natural2)' },
};

export const SECTION_LABELS: Record<PostSection, string> = {
  caption: 'Caption',
  media: 'Media',
  hashtags: 'Hashtags',
  schedule: 'Schedule',
  targets: 'Accounts',
  general: 'General',
};

export const PLATFORM_LABELS: Record<SocialPlatform, string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
};

export const PLATFORM_SHORT: Record<SocialPlatform, string> = {
  instagram: 'IG',
  tiktok: 'TT',
};

export const PLATFORM_CLASS: Record<SocialPlatform, string> = {
  instagram: 'platform--instagram',
  tiktok: 'platform--tiktok',
};

export const STATUS_ORDER: PostStatus[] = [
  'draft',
  'pending_approval',
  'changes_requested',
  'approved',
  'scheduled',
  'publishing',
  'published',
  'failed',
];

export const isEditable = (post: Post): boolean =>
  post.status === 'draft' || post.status === 'changes_requested';

export const postDate = (post: Post): Date | null =>
  post.scheduledAt ? new Date(post.scheduledAt) : null;

export const startOfDay = (date: Date): Date => {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

export const addDays = (date: Date, days: number): Date => {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
};

export const addMonths = (date: Date, months: number): Date => {
  const copy = new Date(date);
  copy.setDate(1);
  copy.setMonth(copy.getMonth() + months);
  return copy;
};

export const startOfWeek = (date: Date): Date => {
  const copy = startOfDay(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
};

export const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

export const dateKey = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate(),
  ).padStart(2, '0')}`;

export const formatTime = (date: Date): string =>
  new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(date);

export const formatDayLong = (date: Date): string =>
  new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);

export const formatDayShort = (date: Date): string =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(
    date,
  );

export const formatMonth = (date: Date): string =>
  new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
    .format(date)
    .toUpperCase();

export const formatRange = (start: Date, end: Date): string => {
  const sameMonth = start.getMonth() === end.getMonth();
  const startText = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(start);
  const endText = new Intl.DateTimeFormat(undefined, {
    ...(sameMonth ? {} : { month: 'short' }),
    day: 'numeric',
    year: 'numeric',
  }).format(end);
  return `${startText} – ${endText}`;
};

export const toDateTimeLocal = (date: Date): string => {
  const copy = new Date(date);
  copy.setMinutes(copy.getMinutes() - copy.getTimezoneOffset());
  return copy.toISOString().slice(0, 16);
};

export const formatDateTime = (value: string | Date | null): string => {
  if (!value) {
    return 'Not scheduled';
  }
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

export const relativeTime = (value: string | Date): string => {
  const date = new Date(value);
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60_000);
  if (Math.abs(minutes) < 60) {
    return minutes <= 0 ? `in ${Math.abs(minutes)}m` : `${minutes}m ago`;
  }
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) {
    return hours <= 0 ? `in ${Math.abs(hours)}h` : `${hours}h ago`;
  }
  const days = Math.round(hours / 24);
  return days <= 0 ? `in ${Math.abs(days)}d` : `${days}d ago`;
};

export const statusMeta = (status: PostStatus): StatusMeta => STATUS_META[status];

export const actionLabel = (action: string): string =>
  ({
    created: 'Created',
    updated: 'Edited',
    submitted: 'Submitted for approval',
    approved: 'Approved',
    changes_requested: 'Requested changes',
    scheduled: 'Scheduled',
    publishing_started: 'Publishing started',
    published: 'Published',
    publish_failed: 'Publishing failed',
    feedback_added: 'Feedback added',
    feedback_resolved: 'Feedback resolved',
  })[action] ?? action;
