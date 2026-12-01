import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from '../roles/entities/role.entity.js';
import { Permission } from '../permissions/entities/permission.entity.js';
import { RolePermission } from '../permissions/entities/role-permission.entity.js';

@Injectable()
export class RbacSeedService implements OnModuleInit {
  private readonly logger = new Logger(RbacSeedService.name);

  constructor(
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepository: Repository<Permission>,
    @InjectRepository(RolePermission)
    private readonly rolePermissionRepository: Repository<RolePermission>,
  ) {}

  async onModuleInit() {
    await this.seed();
  }

  async seed() {
    const permissionsData = [
      { action: 'manage', subject: 'User', description: 'Mengelola pengguna' },
      { action: 'manage', subject: 'Role', description: 'Mengelola role' },
      {
        action: 'manage',
        subject: 'Permission',
        description: 'Mengelola permission',
      },
      { action: 'read', subject: 'Patient', description: 'Melihat data pasien' },
      { action: 'create', subject: 'Patient', description: 'Membuat data pasien' },
      { action: 'update', subject: 'Patient', description: 'Mengubah data pasien' },
      { action: 'delete', subject: 'Patient', description: 'Menghapus data pasien' },
      { action: 'read', subject: 'Doctor', description: 'Melihat data dokter' },
      {
        action: 'read',
        subject: 'MedicalRecord',
        description: 'Melihat rekam medis',
      },
      {
        action: 'create',
        subject: 'MedicalRecord',
        description: 'Membuat rekam medis',
      },
      {
        action: 'update',
        subject: 'MedicalRecord',
        description: 'Memperbarui rekam medis',
      },
      {
        action: 'read',
        subject: 'Order',
        description: 'Melihat data order obat',
      },
      {
        action: 'create',
        subject: 'Order',
        description: 'Membuat order obat',
      },
    ];

    const permissionMap = new Map<string, Permission>();

    for (const item of permissionsData) {
      let permission = await this.permissionRepository.findOne({
        where: { action: item.action, subject: item.subject },
      });

      if (!permission) {
        permission = this.permissionRepository.create({
          action: item.action,
          subject: item.subject,
          description: item.description,
        });
        permission = await this.permissionRepository.save(permission);
      }

      permissionMap.set(`${item.action}:${item.subject}`, permission);
    }

    const rolesData = [
      { name: 'admin', description: 'Administrator Klinik' },
      { name: 'doctor', description: 'Dokter Klinik' },
      { name: 'staff', description: 'Staf / Resepsionis Klinik' },
      { name: 'user', description: 'Pengguna Biasa' },
    ];

    const rolePermissionMap: Record<string, string[]> = {
      admin: [
        'manage:User',
        'manage:Role',
        'manage:Permission',
        'read:Patient',
        'create:Patient',
        'update:Patient',
        'delete:Patient',
        'read:Doctor',
        'read:MedicalRecord',
        'create:MedicalRecord',
        'update:MedicalRecord',
        'read:Order',
        'create:Order',
      ],
      doctor: [
        'read:Patient',
        'read:Doctor',
        'read:MedicalRecord',
        'create:MedicalRecord',
        'update:MedicalRecord',
      ],
      staff: [
        'read:Patient',
        'create:Patient',
        'update:Patient',
        'read:Doctor',
        'read:Order',
        'create:Order',
      ],
      user: ['read:Doctor'],
    };

    for (const roleData of rolesData) {
      let role = await this.roleRepository.findOne({
        where: { name: roleData.name },
      });

      if (!role) {
        role = this.roleRepository.create(roleData);
        role = await this.roleRepository.save(role);
      }

      const keys = rolePermissionMap[roleData.name] ?? [];
      for (const key of keys) {
        const permission = permissionMap.get(key);
        if (!permission) continue;

        const existingRelation = await this.rolePermissionRepository.findOne({
          where: { roleId: role.id, permissionId: permission.id },
        });
        if (!existingRelation) {
          const relation = this.rolePermissionRepository.create({
            roleId: role.id,
            permissionId: permission.id,
          });
          await this.rolePermissionRepository.save(relation);
        }
      }
    }

    this.logger.log('RBAC roles & permissions seed verified');
  }
}
