export const formatDate = (value: string | Date | null): string => {
  if (!value) {
    return '—';
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

export const formatShortDate = (value: string | Date | null): string => {
  if (!value) {
    return '—';
  }
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(new Date(value));
};

export const relativeTime = (value: string | Date): string => {
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.round(diff / 60_000);
  if (Math.abs(minutes) < 60) {
    return `${Math.max(0, minutes)}m ago`;
  }
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) {
    return `${hours}h ago`;
  }
  return `${Math.round(hours / 24)}d ago`;
};

export const shortId = (id: string): string => id.slice(0, 8);

export const statusLabel = (status: string): string =>
  ({
    draft: 'Draft',
    pending_approval: 'Pending',
    changes_requested: 'Changes',
    approved: 'Approved',
    scheduled: 'Scheduled',
    publishing: 'Publishing',
    published: 'Published',
    failed: 'Failed',
  })[status] ?? status;

export const actionLabel = (action: string): string =>
  ({
    created: 'created',
    updated: 'edited',
    submitted: 'submitted',
    approved: 'approved',
    changes_requested: 'changes requested',
    scheduled: 'scheduled',
    publishing_started: 'publishing',
    published: 'published',
    publish_failed: 'publish failed',
    feedback_added: 'feedback',
    feedback_resolved: 'feedback resolved',
  })[action] ?? action;
