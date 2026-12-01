import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { PermissionsGuard } from './permissions.guard.js';

describe('PermissionsGuard', () => {
  const createContext = (user: any) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as any;

  it('should allow when no permissions are required', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const usersService = { findUserPermissions: vi.fn() } as any;
    const guard = new PermissionsGuard(reflector, usersService);

    await expect(guard.canActivate(createContext({ sub: 'u1' }))).resolves.toBe(
      true,
    );
  });

  it('should allow when user has matching permission', async () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValue([{ action: 'manage', subject: 'Role' }]),
    } as unknown as Reflector;
    const usersService = {
      findUserPermissions: vi.fn().mockResolvedValue({
        id: 'u1',
        userRoles: [
          {
            role: {
              rolePermissions: [
                {
                  permission: {
                    action: 'manage',
                    subject: 'Role',
                    inverted: false,
                  },
                },
              ],
            },
          },
        ],
      }),
    } as any;

    const guard = new PermissionsGuard(reflector, usersService);
    await expect(guard.canActivate(createContext({ sub: 'u1' }))).resolves.toBe(
      true,
    );
  });

  it('should throw ForbiddenException when user lacks required permission', async () => {
    const reflector = {
      getAllAndOverride: vi
        .fn()
        .mockReturnValue([{ action: 'manage', subject: 'Role' }]),
    } as unknown as Reflector;
    const usersService = {
      findUserPermissions: vi.fn().mockResolvedValue({
        id: 'u1',
        userRoles: [],
      }),
    } as any;

    const guard = new PermissionsGuard(reflector, usersService);
    await expect(
      guard.canActivate(createContext({ sub: 'u1' })),
    ).rejects.toThrow(ForbiddenException);
  });
});
