import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersService } from '../users/users.service.js';
import { RegisterAuthDto } from './dto/register-auth.dto.js';
import { LoginAuthDto } from './dto/login-auth.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterAuthDto) {
    return this.usersService.create(dto);
  }

  async login(dto: LoginAuthDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    const isValid =
      user && (await argon2.verify(user.password, dto.password));
    if (!user || !user.isActive || !isValid) {
      throw new UnauthorizedException('Email atau password salah');
    }

    const payload = { sub: user.id };
    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  async getProfile(userId: string) {
    try {
      return await this.usersService.findById(userId);
    } catch {
      throw new UnauthorizedException('User tidak ditemukan');
    }
  }
}
