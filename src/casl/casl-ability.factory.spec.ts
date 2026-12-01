import { subject } from '@casl/ability';
import { describe, expect, it, vi } from 'vitest';
import { CaslAbilityFactory } from './casl-ability.factory.js';

describe('CaslAbilityFactory', () => {
  it('should resolve $user.id condition and allow owner while denying non-owner', async () => {
    const mockUsersService = {
      findUserPermissions: vi.fn().mockResolvedValue({
        id: 'user-1',
        userRoles: [
          {
            role: {
              rolePermissions: [
                {
                  permission: {
                    action: 'update',
                    subject: 'MedicalRecord',
                    conditions: { authorId: '$user.id' },
                    inverted: false,
                  },
                },
              ],
            },
          },
        ],
      }),
    };

    const factory = new CaslAbilityFactory(mockUsersService as any);
    const ability = await factory.createForUser('user-1');

    expect(
      ability.can(
        'update',
        subject('MedicalRecord', { id: 'rec-1', authorId: 'user-1' } as any),
      ),
    ).toBe(true);

    expect(
      ability.can(
        'update',
        subject('MedicalRecord', { id: 'rec-2', authorId: 'user-2' } as any),
      ),
    ).toBe(false);
  });
});
