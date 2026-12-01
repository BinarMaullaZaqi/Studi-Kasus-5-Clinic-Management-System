import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from './entities/role.entity.js';
import { UserRole } from './entities/user-role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';
import { CreateRoleDto } from './dto/create-role.dto.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepository: Repository<RolePermission>,
    @InjectRepository(UserRole)
    private readonly userRoleRepository: Repository<UserRole>,
  ) {}

  async create(dto: CreateRoleDto) {
    const existing = await this.roleRepository.findOne({
      where: { name: dto.name },
    });
    if (existing) {
      throw new ConflictException('Role sudah tersedia');
    }

    const role = this.roleRepository.create(dto);
    return this.roleRepository.save(role);
  }

  async findAll() {
    return this.roleRepository.find({
      relations: {
        rolePermissions: {
          permission: true,
        },
      },
      order: { name: 'ASC' },
    });
  }

  async findById(id: string) {
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: {
        rolePermissions: {
          permission: true,
        },
      },
    });
    if (!role) {
      throw new NotFoundException('Role tidak ditemukan');
    }
    return role;
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.findById(id);

    if (dto.name && dto.name !== role.name) {
      const existing = await this.roleRepository.findOne({
        where: { name: dto.name },
      });
      if (existing) {
        throw new ConflictException('Role sudah tersedia');
      }
    }

    Object.assign(role, dto);
    return this.roleRepository.save(role);
  }

  async remove(id: string) {
    const role = await this.findById(id);
    const inUse = await this.userRoleRepository.count({
      where: { roleId: id },
    });
    if (inUse > 0) {
      throw new ConflictException(
        'Role masih digunakan oleh user dan tidak dapat dihapus',
      );
    }

    await this.roleRepository.remove(role);
    return { message: 'Role berhasil dihapus' };
  }

  async assignPermission(roleId: string, permissionId: string) {
    const role = await this.roleRepository.findOne({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role tidak ditemukan');
    }

    const permission = await this.permissionRepository.findOne({
      where: { id: permissionId },
    });
    if (!permission) {
      throw new NotFoundException('Permission tidak ditemukan');
    }

    const existing = await this.rolePermissionRepository.findOne({
      where: { roleId, permissionId },
    });
    if (existing) {
      return existing;
    }

    const relation = this.rolePermissionRepository.create({
      roleId,
      permissionId,
    });
    return this.rolePermissionRepository.save(relation);
  }

  async removePermission(roleId: string, permissionId: string) {
    const relation = await this.rolePermissionRepository.findOne({
      where: { roleId, permissionId },
    });
    if (!relation) {
      throw new NotFoundException('Permission pada role tidak ditemukan');
    }

    await this.rolePermissionRepository.remove(relation);
    return { message: 'Permission berhasil dicabut dari role' };
  }

  async assignRoleToUser(userId: string, roleId: string) {
    const role = await this.roleRepository.findOne({ where: { id: roleId } });
    if (!role) {
      throw new NotFoundException('Role tidak ditemukan');
    }

    const existing = await this.userRoleRepository.findOne({
      where: { userId, roleId },
    });
    if (existing) {
      return existing;
    }

    const userRole = this.userRoleRepository.create({ userId, roleId });
    return this.userRoleRepository.save(userRole);
  }

  async removeRoleFromUser(userId: string, roleId: string) {
    const userRole = await this.userRoleRepository.findOne({
      where: { userId, roleId },
    });
    if (!userRole) {
      throw new NotFoundException('Role pada user tidak ditemukan');
    }

    await this.userRoleRepository.remove(userRole);
    return { message: 'Role berhasil dicabut dari user' };
  }
}
