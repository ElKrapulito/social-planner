import { Injectable } from '@nestjs/common';
import type { User } from '../../../../users/domain/user.js';
import {
  UserPresenter,
  type UserResponse,
} from '../../../../../shared/adapters/http/presenters/user.presenter.js';

export interface AuthResponse {
  accessToken: string;
  user: UserResponse;
}

@Injectable()
export class AuthPresenter {
  constructor(private readonly users: UserPresenter) {}

  toLoginResponse(accessToken: string, user: User): AuthResponse {
    return {
      accessToken,
      user: this.users.toResponse(user),
    };
  }

  toMeResponse(user: User): { user: UserResponse } {
    return { user: this.users.toResponse(user) };
  }
}
