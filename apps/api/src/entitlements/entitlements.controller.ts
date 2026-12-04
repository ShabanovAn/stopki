import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { grantEntitlementSchema } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { AdminTokenGuard } from '../common/admin-token.guard';
import { parseBody } from '../common/parse-body';
import { EntitlementsService } from './entitlements.service';

@Controller({ version: '1' })
@UseGuards(JwtAuthGuard)
export class EntitlementsController {
  constructor(private readonly entitlements: EntitlementsService) {}

  @Get('me/entitlements')
  get(@CurrentUser() auth: AccessTokenPayload) {
    return this.entitlements.get(auth.sub);
  }
}

@Controller({ version: '1', path: 'admin' })
@UseGuards(AdminTokenGuard)
export class EntitlementsAdminController {
  constructor(private readonly entitlements: EntitlementsService) {}

  @Post('users/:id/entitlements')
  grant(@Param('id') id: string, @Body() body: unknown) {
    const input = parseBody(grantEntitlementSchema, body);
    return this.entitlements.grant(
      id,
      input.plan,
      input.validUntil ? new Date(input.validUntil) : undefined,
    );
  }
}
