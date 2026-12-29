import { Global, Module } from '@nestjs/common';
import { PASSWORD_HASHER } from '../../domain/password-hasher.port.js';
import { ScryptPasswordHasher } from './scrypt-password-hasher.js';

@Global()
@Module({
  providers: [
    {
      provide: PASSWORD_HASHER,
      useClass: ScryptPasswordHasher,
    },
  ],
  exports: [PASSWORD_HASHER],
})
export class SecurityModule {}
