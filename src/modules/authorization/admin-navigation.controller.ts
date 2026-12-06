import {
  Controller,
  Get,
  Header,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import {
  AuthGuard,
  AuthService,
  Session,
  type UserSession,
} from '@thallesp/nestjs-better-auth';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import type { Auth } from 'lib/auth';
import { PrismaService } from 'modules/prisma/services/prisma.service';
import { AppAction, AppSubject } from './casl/app-ability';
import { CaslAbilityFactory } from './casl/casl-ability.factory';
import {
  isActiveAuthorizationUser,
  canManageApplicationRoles,
} from './application-role-policy';

@Controller({ path: 'authorization', version: '1' })
@UseGuards(AuthGuard)
export class AdminNavigationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilities: CaslAbilityFactory,
    private readonly auth: AuthService<Auth>,
  ) {}

  @Get('admin-navigation')
  @Header('Cache-Control', 'private, no-store')
  async getNavigation(
    @Session() session: UserSession<Auth>,
    @Req() request: Request,
  ) {
    const id = Number(session.user.id);
    if (!Number.isSafeInteger(id) || id <= 0) throw new UnauthorizedException();
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        role: true,
        banned: true,
        isEnabled: true,
        isLocked: true,
        isActivated: true,
        deletedAt: true,
        userRole: { select: { name: true, isEnabled: true } },
      },
    });
    if (!isActiveAuthorizationUser(user)) return [];

    const roles = (user.role ?? '')
      .split(',')
      .map((role) => role.trim().toLowerCase().replace(/_/g, '-'));
    const admin = roles.some((role) =>
      ['admin', 'sys-admin', 'super-admin', 'superadmin'].includes(role),
    );
    const ability = await this.abilities.createForUser(id);
    const destinations: string[] = [];
    if (admin) {
      destinations.push('dashboard', 'socialProviders');
      if (await this.canListUsers(session, request)) destinations.push('users');
    }
    if (canManageApplicationRoles(user)) destinations.push('roles');
    if (ability.can(AppAction.Read, AppSubject.TranslationKey))
      destinations.push('translations');
    // Document tracking allows active users without an assigned application role.
    if (user.userRole?.isEnabled !== false) destinations.push('documents');
    return destinations;
  }

  private async canListUsers(session: UserSession<Auth>, request: Request) {
    try {
      const access = await this.auth.api.userHasPermission({
        headers: fromNodeHeaders(request.headers),
        body: { userId: session.user.id, permissions: { user: ['list'] } },
      });
      return access.success;
    } catch {
      return false;
    }
  }
}
