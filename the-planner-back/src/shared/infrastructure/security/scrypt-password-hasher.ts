import { Injectable } from '@nestjs/common';
import type { PasswordHasherPort } from '../../domain/password-hasher.port.js';
import { hashPassword, verifyPassword } from './password.js';

@Injectable()
export class ScryptPasswordHasher implements PasswordHasherPort {
  hash(password: string): Promise<string> {
    return hashPassword(password);
  }

  verify(password: string, storedHash: string): Promise<boolean> {
    return verifyPassword(password, storedHash);
  }
}
