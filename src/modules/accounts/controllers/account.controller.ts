import {
  Body,
  Controller,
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
  async linkEmployee(
    @Session() session: UserSession<Auth>,
    @Body() body: { officialId: string; activationCode: string },
  ) {
    return this.accountService.linkEmployeeId(
      Number(session.user.id),
      body.officialId,
      body.activationCode,
    );
  }
}
