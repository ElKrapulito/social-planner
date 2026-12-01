import type { BadgeTone } from 'ui-lib';
import type { Post, PostSection, PostStatus, SocialPlatform } from '../../core/models';
import { readLocale } from '../../core/locale';

export const APP_LOCALE = readLocale();

export interface StatusMeta {
  label: string;
  short: string;
  tone: BadgeTone;
  color: string;
}

export const STATUS_META: Record<PostStatus, StatusMeta> = {
  draft: {
    label: $localize`:@@status.draft:Draft`,
    short: $localize`:@@status.draftShort:BORRADOR`,
    tone: 'surface',
    color: 'var(--text)',
  },
  pending_approval: {
    label: $localize`:@@status.pendingApproval:Waiting for approval`,
    short: $localize`:@@status.pendingApprovalShort:REVISIÓN`,
    tone: 'highlight',
    color: 'var(--highlight)',
  },
  changes_requested: {
    label: $localize`:@@status.changesRequested:Changes requested`,
    short: $localize`:@@status.changesRequestedShort:CAMBIOS`,
    tone: 'natural2',
    color: 'var(--natural2)',
  },
  approved: {
    label: $localize`:@@status.approved:Approved`,
    short: $localize`:@@status.approvedShort:APROBADO`,
    tone: 'accent',
    color: 'var(--accent)',
  },
  scheduled: {
    label: $localize`:@@status.scheduled:Scheduled`,
    short: $localize`:@@status.scheduledShort:COLA`,
    tone: 'secondary',
    color: 'var(--secondary)',
  },
  publishing: {
    label: $localize`:@@status.publishing:Publishing`,
    short: $localize`:@@status.publishingShort:ENVIANDO`,
    tone: 'natural1',
    color: 'var(--natural1)',
  },
  published: {
    label: $localize`:@@status.published:Published`,
    short: $localize`:@@status.publishedShort:PUBLICADO`,
    tone: 'primary',
    color: 'var(--primary)',
  },
  failed: {
    label: $localize`:@@status.failed:Failed`,
    short: $localize`:@@status.failedShort:FALLIDO`,
    tone: 'natural2',
    color: 'var(--natural2)',
  },
};

export const SECTION_LABELS: Record<PostSection, string> = {
  caption: $localize`:@@section.caption:Caption`,
  media: $localize`:@@section.media:Media`,
  hashtags: $localize`:@@section.hashtags:Hashtags`,
  schedule: $localize`:@@section.schedule:Schedule`,
  targets: $localize`:@@section.targets:Accounts`,
  general: $localize`:@@section.general:General`,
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
  new Intl.DateTimeFormat(APP_LOCALE, { hour: '2-digit', minute: '2-digit' }).format(date);

export const formatDayLong = (date: Date): string =>
  new Intl.DateTimeFormat(APP_LOCALE, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);

export const formatDayShort = (date: Date): string =>
  new Intl.DateTimeFormat(APP_LOCALE, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);

export const formatMonth = (date: Date): string =>
  new Intl.DateTimeFormat(APP_LOCALE, { month: 'long', year: 'numeric' })
    .format(date)
    .toUpperCase();

export const formatRange = (start: Date, end: Date): string => {
  const sameMonth = start.getMonth() === end.getMonth();
  const startText = new Intl.DateTimeFormat(APP_LOCALE, {
    month: 'short',
    day: 'numeric',
  }).format(start);
  const endText = new Intl.DateTimeFormat(APP_LOCALE, {
    ...(sameMonth ? {} : { month: 'short' }),
    day: 'numeric',
    year: 'numeric',
  }).format(end);
  return `${startText} – ${endText}`;
};

export const weekdayLabels = (): string[] => {
  const formatter = new Intl.DateTimeFormat(APP_LOCALE, { weekday: 'short' });
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(2024, 0, 1 + index)).toUpperCase(),
  );
};

export const toDateTimeLocal = (date: Date): string => {
  const copy = new Date(date);
  copy.setMinutes(copy.getMinutes() - copy.getTimezoneOffset());
  return copy.toISOString().slice(0, 16);
};

export const formatDateTime = (value: string | Date | null): string => {
  if (!value) {
    return $localize`:@@common.notScheduled:Not scheduled`;
  }
  return new Intl.DateTimeFormat(APP_LOCALE, {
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
  const formatter = new Intl.RelativeTimeFormat(APP_LOCALE, { numeric: 'auto', style: 'narrow' });
  if (Math.abs(minutes) < 60) {
    return formatter.format(-minutes, 'minute');
  }
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) {
    return formatter.format(-hours, 'hour');
  }
  const days = Math.round(hours / 24);
  return formatter.format(-days, 'day');
};

export const statusMeta = (status: PostStatus): StatusMeta => STATUS_META[status];

export const postCaption = (caption: string | null | undefined): string =>
  caption?.trim() || $localize`:@@common.untitledPost:Untitled post`;

export const postMediaAlt = (altText: string | null | undefined): string =>
  altText?.trim() || $localize`:@@common.postMedia:Post media`;

export const actionLabel = (action: string): string =>
  ({
    created: $localize`:@@history.created:Created`,
    updated: $localize`:@@history.edited:Edited`,
    submitted: $localize`:@@history.submitted:Submitted for approval`,
    approved: $localize`:@@history.approved:Approved`,
    changes_requested: $localize`:@@history.changesRequested:Requested changes`,
    scheduled: $localize`:@@history.scheduled:Scheduled`,
    publishing_started: $localize`:@@history.publishingStarted:Publishing started`,
    published: $localize`:@@history.published:Published`,
    publish_failed: $localize`:@@history.publishingFailed:Publishing failed`,
    feedback_added: $localize`:@@history.feedbackAdded:Feedback added`,
    feedback_resolved: $localize`:@@history.feedbackResolved:Feedback resolved`,
  })[action] ?? action;
