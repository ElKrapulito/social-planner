import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { unauthorized } from '../../../shared/domain/errors.js';
import { verifyPassword } from '../../../shared/infrastructure/security/password.js';
import { UsersService } from '../../users/application/users.service.js';
import type { User } from '../../users/domain/user.js';

export interface AuthResult {
  accessToken: string;
  user: ReturnType<User['toPublic']>;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<AuthResult> {
    const user = await this.users.findByEmail(email);
    if (!user || !user.active) {
      throw unauthorized('Email or password is incorrect.');
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw unauthorized('Email or password is incorrect.');
    }

    const accessToken = await this.jwt.signAsync({
      sub: user.id,
      email: user.email,
      role: user.globalRole,
    });

    return { accessToken, user: user.toPublic() };
  }
}
