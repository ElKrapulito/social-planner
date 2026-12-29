import { describe, expect, it } from 'vitest';
import { STATUS_META } from './post-utils';

describe('status short labels', () => {
  it('uses English source labels for the English locale', () => {
    expect(STATUS_META.draft.short).toBe('DRAFT');
    expect(STATUS_META.pending_approval.short).toBe('REVIEW');
    expect(STATUS_META.changes_requested.short).toBe('CHANGES');
    expect(STATUS_META.approved.short).toBe('APPROVED');
    expect(STATUS_META.scheduled.short).toBe('QUEUED');
    expect(STATUS_META.publishing.short).toBe('SENDING');
    expect(STATUS_META.published.short).toBe('PUBLISHED');
    expect(STATUS_META.failed.short).toBe('FAILED');
  });
});
