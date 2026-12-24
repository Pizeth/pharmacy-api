import { createHash } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppError } from 'exceptions/app.exception';
import { PrismaService } from 'modules/prisma/services/prisma.service';
import { isTelegramPlaceholderEmail } from '../../../lib/auth.telegram.js';

// account.service.ts
@Injectable()
export class AccountService {
  constructor(private readonly prisma: PrismaService) {}

  async linkEmployeeId(
    userId: number,
    officialId: string,
    activationCode: string,
  ) {
    // 1. Validate format (10-digit number)
    if (typeof officialId !== 'string' || !/^\d{10}$/.test(officialId)) {
      throw new AppError(
        'Official ID must be exactly 10 digits',
        HttpStatus.BAD_REQUEST,
        'AccountService',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId, deletedAt: null },
      select: {
        isEnabled: true,
        banned: true,
        isLocked: true,
        email: true,
        emailVerified: true,
        isLinked: true,
      },
    });
    if (!user) {
      throw new AppError(
        'Account not found',
        HttpStatus.NOT_FOUND,
        'AccountService',
      );
    }
    if (user.isEnabled === false || user.banned || user.isLocked) {
      throw new AppError(
        'Account unavailable',
        HttpStatus.FORBIDDEN,
        'AccountService',
      );
    }
    if (!user.emailVerified || isTelegramPlaceholderEmail(user.email)) {
      throw new AppError(
        'Verify a valid email address before linking your officer ID.',
        HttpStatus.FORBIDDEN,
        'AccountService',
      );
    }

    // 2. Find matching employee record
    const employee = await this.prisma.profile.findUnique({
      where: { officialId },
      select: { id: true, userId: true },
    });

    if (!employee) {
      throw new AppError(
        'No employee record found with this ID',
        HttpStatus.NOT_FOUND,
        'AccountService',
      );
    }

    // 3. Ensure it's not already claimed by someone else
    // Read-only idempotent response for the authenticated account after its code was consumed.
    // Any first-time claim below must consume a valid activation code before updating the profile.
    if (employee.userId === userId && user.isLinked) return { success: true };
    if (user.isLinked || (employee.userId && employee.userId !== userId)) {
      throw new AppError(
        'This ID is already linked to another account',
        HttpStatus.CONFLICT,
        'AccountService',
      );
    }

    if (
      typeof activationCode !== 'string' ||
      !/^[a-fA-F0-9]{32}$/.test(activationCode)
    ) {
      throw new AppError(
        'Invalid or expired activation code',
        HttpStatus.FORBIDDEN,
        'AccountService',
      );
    }
    const activationCodeHash = createHash('sha256')
      .update(activationCode.toLowerCase())
      .digest('hex');

    // 4. Link employee record to this user, mark user as linked
    await this.prisma.$transaction(async (tx) => {
      // Serialize claims by the authenticated user primary key. The email condition detects eligibility changes.
      const account = await tx.user.updateMany({
        where: {
          id: userId,
          deletedAt: null,
          email: user.email,
          emailVerified: true,
          isEnabled: true,
          AND: [
            { OR: [{ banned: false }, { banned: null }] },
            { OR: [{ isLocked: false }, { isLocked: null }] },
            { OR: [{ isLinked: false }, { isLinked: null }] },
          ],
        },
        data: { isLinked: true },
      });
      if (account.count !== 1) {
        const current = await tx.user.findUnique({
          where: { id: userId, deletedAt: null },
          select: {
            email: true,
            emailVerified: true,
            isEnabled: true,
            banned: true,
            isLocked: true,
            isLinked: true,
          },
        });
        if (
          !current ||
          current.email !== user.email ||
          !current.emailVerified ||
          isTelegramPlaceholderEmail(current.email) ||
          !current.isEnabled ||
          current.banned ||
          current.isLocked
        ) {
          throw new AppError(
            'Account eligibility changed. Refresh and try again.',
            HttpStatus.FORBIDDEN,
            'AccountService',
          );
        }

        const currentProfile = await tx.profile.findUnique({
          where: { officialId },
          select: { userId: true },
        });
        if (current.isLinked && currentProfile?.userId === userId) return;
        if (current.isLinked || currentProfile?.userId != null) {
          throw new AppError(
            'This ID is already linked to another account',
            HttpStatus.CONFLICT,
            'AccountService',
          );
        }

        throw new AppError(
          'Account eligibility changed. Refresh and try again.',
          HttpStatus.FORBIDDEN,
          'AccountService',
        );
      }
      const code = await tx.officerActivationCode.deleteMany({
        where: {
          profileId: employee.id,
          codeHash: activationCodeHash,
          expiresAt: { gt: new Date() },
        },
      });
      if (code.count !== 1) {
        const currentProfile = await tx.profile.findUnique({
          where: { officialId },
          select: { userId: true },
        });
        if (
          currentProfile?.userId != null &&
          currentProfile.userId !== userId
        ) {
          throw new AppError(
            'This ID is already linked to another account',
            HttpStatus.CONFLICT,
            'AccountService',
          );
        }
        throw new AppError(
          'Invalid or expired activation code',
          HttpStatus.FORBIDDEN,
          'AccountService',
        );
      }
      const claim = await tx.profile.updateMany({
        where: { officialId, userId: null },
        data: { userId },
      });
      if (claim.count !== 1) {
        throw new AppError(
          'This officer profile is already linked',
          HttpStatus.CONFLICT,
          'AccountService',
        );
      }
    });

    return {
      success: true,
    };
  }
}
