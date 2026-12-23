import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  Post,
  UseGuards,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import {
  AuthGuard,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import type { Auth } from 'lib/auth';
import { AccountService } from '../services/account.service';

// account.controller.ts (or wherever your custom auth-adjacent endpoints live)
@Controller({ path: 'account', version: VERSION_NEUTRAL })
@UseGuards(AuthGuard)
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Post('link-employee')
  linkEmployee(
    @Session() session: UserSession<Auth>,
    @Headers('origin') origin: string | undefined,
    @Body() body: { officialId: string; activationCode: string },
  ) {
    const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:8080')
      .split(',')
      .map((value) => value.trim());
    if (!origin || !origins.includes(origin)) {
      throw new ForbiddenException('Untrusted request origin.');
    }
    return this.accountService.linkEmployeeId(
      Number(session.user.id),
      body.officialId,
      body.activationCode,
    );
  }
}
