import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ENV } from '../config/config.module';
import type { Env } from '../config/env';
import { AuthController } from './auth.controller';
import { AuthRateLimiter, JwtAuthGuard, RolesGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { AUTH_REPOSITORY } from './auth.types';
import { PrismaAuthRepository } from './prisma-auth.repository';
import { TokenService } from './token.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        secret: env.JWT_SECRET,
        signOptions: { expiresIn: env.ACCESS_TTL_SEC },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    AuthRateLimiter,
    JwtAuthGuard,
    RolesGuard,
    { provide: AUTH_REPOSITORY, useClass: PrismaAuthRepository },
  ],
  exports: [AuthService, TokenService, JwtAuthGuard, RolesGuard, JwtModule],
})
export class AuthModule {}
