import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Permission } from './entities/permission.entity.js';
import { RolePermission } from './entities/role-permission.entity.js';
import { CreatePermissionDto } from './dto/create-permission.dto.js';
import { UpdatePermissionDto } from './dto/update-permission.dto.js';

@Injectable()
export class PermissionsService {
  constructor(
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepository: Repository<RolePermission>,
  ) {}

  async create(dto: CreatePermissionDto) {
    const permission = this.permissionRepository.create({
      action: dto.action,
      subject: dto.subject,
      conditions: dto.conditions ?? null,
      inverted: dto.inverted ?? false,
      description: dto.description,
    });
    return this.permissionRepository.save(permission);
  }

  async findAll() {
    return this.permissionRepository.find({
      order: { subject: 'ASC', action: 'ASC' },
    });
  }

  async findById(id: string) {
    const permission = await this.permissionRepository.findOne({
      where: { id },
    });
    if (!permission) {
      throw new NotFoundException('Permission tidak ditemukan');
    }
    return permission;
  }

  async update(id: string, dto: UpdatePermissionDto) {
    const permission = await this.findById(id);
    Object.assign(permission, dto);
    return this.permissionRepository.save(permission);
  }

  async remove(id: string) {
    const permission = await this.findById(id);
    const inUse = await this.rolePermissionRepository.count({
      where: { permissionId: id },
    });
    if (inUse > 0) {
      throw new ConflictException(
        'Permission masih digunakan oleh role dan tidak dapat dihapus',
      );
    }

    await this.permissionRepository.remove(permission);
    return { message: 'Permission berhasil dihapus' };
  }
}
