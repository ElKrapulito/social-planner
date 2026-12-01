export type DomainErrorCode =
  | 'not_found'
  | 'forbidden'
  | 'conflict'
  | 'validation'
  | 'unauthorized';

/**
 * Framework-free error raised by the domain and application layers.
 * The HTTP exception filter translates it to a Nest response.
 */
export class DomainError extends Error {
  constructor(
    readonly code: DomainErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'DomainError';
  }
}

export const notFound = (what: string): DomainError =>
  new DomainError('not_found', `${what} was not found.`);

export const forbidden = (message = 'You do not have permission to do that.'): DomainError =>
  new DomainError('forbidden', message);

export const conflict = (message: string): DomainError => new DomainError('conflict', message);

export const invalid = (message: string): DomainError => new DomainError('validation', message);

export const unauthorized = (message = 'Sign in to continue.'): DomainError =>
  new DomainError('unauthorized', message);
