import { Global, Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module.js';
import { PermissionsGuard } from './guards/permissions.guard.js';

@Global()
@Module({
  imports: [UsersModule],
  providers: [PermissionsGuard],
  exports: [PermissionsGuard, UsersModule],
})
export class CommonModule {}
