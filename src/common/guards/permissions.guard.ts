import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../users/users.service.js';
import {
  PERMISSIONS_KEY,
  RequiredPermission,
} from '../decorators/permissions.decorator.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions =
      this.reflector.getAllAndOverride<RequiredPermission[]>(
        PERMISSIONS_KEY,
        [context.getHandler(), context.getClass()],
      );

    if (!requiredPermissions?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const currentUser = request.user;
    const userId: string | undefined = currentUser?.sub ?? currentUser?.id;

    if (!userId) {
      throw new ForbiddenException('User tidak ditemukan');
    }

    const user = await this.usersService.findUserPermissions(userId);

    const grantedPermissions =
      user?.userRoles?.flatMap((userRole) =>
        userRole.role.rolePermissions.map((rp) => ({
          action: rp.permission.action,
          subject: rp.permission.subject,
          inverted: rp.permission.inverted,
        })),
      ) ?? [];

    const hasAllPermissions = requiredPermissions.every((required) => {
      const isDenied = grantedPermissions.some(
        (granted) =>
          granted.inverted &&
          (granted.action === required.action || granted.action === 'manage') &&
          (granted.subject === required.subject || granted.subject === 'all'),
      );
      if (isDenied) {
        return false;
      }

      return grantedPermissions.some(
        (granted) =>
          !granted.inverted &&
          (granted.action === required.action || granted.action === 'manage') &&
          (granted.subject === required.subject || granted.subject === 'all'),
      );
    });

    if (!hasAllPermissions) {
      throw new ForbiddenException(
        'Anda tidak memiliki permission untuk melakukan aksi ini',
      );
    }

    return true;
  }
}
