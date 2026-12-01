import { ConflictException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  let service: UsersService;
  let mockRepo: {
    findOne: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockRepo = {
      findOne: vi.fn(),
      find: vi.fn(),
      create: vi.fn(),
      save: vi.fn(),
      remove: vi.fn(),
      createQueryBuilder: vi.fn(),
    };
    service = new UsersService(mockRepo as any);
  });

  it('should create a user with hashed password and exclude password from return', async () => {
    mockRepo.findOne.mockResolvedValue(null);
    mockRepo.create.mockImplementation((data) => ({ id: 'uuid-1', ...data }));
    mockRepo.save.mockImplementation(async (user) => ({
      ...user,
      isActive: true,
      created_at: new Date(),
      updated_at: new Date(),
    }));

    const result = await service.create({
      name: 'Budi',
      email: 'budi@clinic.test',
      password: 'password123',
    });

    expect(result).not.toHaveProperty('password');
    expect(result.email).toBe('budi@clinic.test');
    expect(result.isActive).toBe(true);
  });

  it('should throw ConflictException when email already exists', async () => {
    mockRepo.findOne.mockResolvedValue({ id: 'uuid-1', email: 'budi@clinic.test' });

    await expect(
      service.create({
        name: 'Budi',
        email: 'budi@clinic.test',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw NotFoundException when findById does not find user', async () => {
    mockRepo.findOne.mockResolvedValue(null);

    await expect(service.findById('non-existent')).rejects.toThrow(
      NotFoundException,
    );
  });
});
