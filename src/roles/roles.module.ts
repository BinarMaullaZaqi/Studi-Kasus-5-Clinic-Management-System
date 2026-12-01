import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Role } from './entities/role.entity.js';
import { UserRole } from './entities/user-role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { RolesService } from './roles.service.js';
import { RolesController } from './roles.controller.js';
import { RbacSeedService } from './rbac-seed.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Role, UserRole, Permission, RolePermission]),
  ],
  controllers: [RolesController],
  providers: [RolesService, RbacSeedService],
  exports: [RolesService, TypeOrmModule],
})
export class RolesModule {}
