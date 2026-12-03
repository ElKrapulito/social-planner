import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { unauthorized } from '../../../shared/domain/errors.js';
import {
  PASSWORD_HASHER,
  type PasswordHasherPort,
} from '../../../shared/domain/password-hasher.port.js';
import { UsersService } from '../../users/application/users.service.js';
import type { User } from '../../users/domain/user.js';

export interface AuthResult {
  accessToken: string;
  user: User;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    @Inject(PASSWORD_HASHER)
    private readonly passwordHasher: PasswordHasherPort,
  ) {}

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.users.findByEmail(email);
    if (!user || !user.active) {
      throw unauthorized('Email or password is incorrect.');
    }

    const valid = await this.passwordHasher.verify(password, user.passwordHash);
    if (!valid) {
      throw unauthorized('Email or password is incorrect.');
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.globalRole,
      sv: user.sessionVersion,
    });

    return { accessToken, user };
  }
}
