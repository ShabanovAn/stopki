import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { onboardingSchema } from '@stopki/shared';
import { CurrentUser, JwtAuthGuard } from '../auth/auth.guards';
import type { AccessTokenPayload } from '../auth/token.service';
import { parseBody } from '../common/parse-body';
import { ProfilesService } from './profiles.service';

@Controller({ version: '1' })
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get('me/onboarding')
  @UseGuards(JwtAuthGuard)
  getState(@CurrentUser() auth: AccessTokenPayload) {
    return this.profiles.getState(auth.sub);
  }

  @Put('me/onboarding')
  @UseGuards(JwtAuthGuard)
  save(@Body() body: unknown, @CurrentUser() auth: AccessTokenPayload) {
    const input = parseBody(onboardingSchema, body);
    return this.profiles.saveOnboarding(auth.sub, input);
  }
}
