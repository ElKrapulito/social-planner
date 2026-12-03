import { describe, expect, it } from 'vitest';
import { makeUser } from '../../../../../test/support/fakes.js';
import { actorFor, SYSTEM_ACTOR, toDate } from './post-actor.js';

describe('post actor helpers', () => {
  it('maps a user to a post actor', () => {
    const user = makeUser({ id: 'user-1', displayName: 'Maya Quispe' });

    expect(actorFor(user)).toEqual({ id: 'user-1', name: 'Maya Quispe' });
    expect(SYSTEM_ACTOR).toEqual({ id: 'system', name: 'Scheduler' });
  });

  it('parses optional dates and rejects invalid values', () => {
    expect(toDate(null)).toBeNull();
    expect(toDate(undefined)).toBeNull();
    expect(toDate('')).toBeNull();
    expect(toDate('2026-12-10T10:00:00.000Z')?.toISOString()).toBe(
      '2026-12-10T10:00:00.000Z',
    );
    expect(() => toDate('not-a-date')).toThrow('That date is not valid.');
  });
});
