/**
 * Output port for password hashing. The application layer depends on this
 * contract; the scrypt implementation lives in infrastructure.
 */
export interface PasswordHasherPort {
  hash(password: string): Promise<string>;
  verify(password: string, storedHash: string): Promise<boolean>;
}

export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
