import { invalid } from '../../../../shared/domain/errors.js';
import type { User } from '../../../users/domain/user.js';
import type { PostActor } from '../../domain/post.types.js';

export const actorFor = (user: User): PostActor => ({
  id: user.id,
  name: user.displayName,
});

export const SYSTEM_ACTOR: PostActor = {
  id: 'system',
  name: 'Scheduler',
};

export const toDate = (value: string | null | undefined): Date | null => {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw invalid('That date is not valid.');
  }
  return date;
};
