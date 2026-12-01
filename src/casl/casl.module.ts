import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { CaslAbilityFactory } from './casl-ability.factory.js';

@Module({
  imports: [UsersModule],
  providers: [CaslAbilityFactory],
  exports: [CaslAbilityFactory],
})
export class CaslModule {}
