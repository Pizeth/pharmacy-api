import { jest } from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { PrismaService } from 'modules/prisma/services/prisma.service';
import { AccountService } from './account.service';

it('registers AccountService with Nest dependency injection', async () => {
  const module = await Test.createTestingModule({ providers: [AccountService] })
    .useMocker(() => ({}))
    .compile();
  expect(module.get(AccountService)).toBeDefined();
  await module.close();
});

describe('officer ID verification', () => {
  const findUser = jest.fn<() => Promise<object | null>>();
  const findProfile = jest.fn<() => Promise<object | null>>();
  const currentUser = jest.fn<() => Promise<object | null>>();
  const currentProfile = jest.fn<() => Promise<object | null>>();
  const consumeCode = jest.fn<() => Promise<{ count: number }>>();
  const updateProfile = jest.fn<() => Promise<{ count: number }>>();
  const updateUser = jest.fn<() => Promise<{ count: number }>>();
  const transaction = jest.fn((work: (tx: object) => Promise<void>) =>
    work({
      profile: { updateMany: updateProfile, findUnique: currentProfile },
      officerActivationCode: { deleteMany: consumeCode },
      user: { updateMany: updateUser, findUnique: currentUser },
    }),
  );
  const service = new AccountService({
    user: { findUnique: findUser },
    profile: { findUnique: findProfile },
    $transaction: transaction,
  } as unknown as PrismaService);
  const telegramUser = { isLinked: false, accounts: [{ id: 'telegram' }] };

  beforeEach(() => {
    jest.clearAllMocks();
    findProfile.mockResolvedValue({ id: 1, userId: null });
    consumeCode.mockResolvedValue({ count: 1 });
    updateProfile.mockResolvedValue({ count: 1 });
    updateUser.mockResolvedValue({ count: 1 });
    currentUser.mockResolvedValue(null);
    currentProfile.mockResolvedValue(null);
  });

  it.each([
    { email: 'subject@telegram.placeholder.invalid', emailVerified: true },
    { email: 'officer@example.test', emailVerified: false },
  ])(
    'requires a verified real email before a Telegram officer claim',
    async (email) => {
      findUser.mockResolvedValue({ ...telegramUser, ...email });
      await expect(
        service.linkEmployeeId(
          42,
          '1234567890',
          '0123456789abcdef0123456789abcdef',
        ),
      ).rejects.toThrow('Verify a valid email');
      expect(findProfile).not.toHaveBeenCalled();
      expect(transaction).not.toHaveBeenCalled();
    },
  );

  it('returns a missing-profile error before starting the write transaction', async () => {
    findUser.mockResolvedValue({
      ...telegramUser,
      email: 'officer@example.test',
      emailVerified: true,
    });
    findProfile.mockResolvedValue(null);
    await expect(
      service.linkEmployeeId(
        42,
        '1234567890',
        '0123456789abcdef0123456789abcdef',
      ),
    ).rejects.toThrow('No employee record found with this ID');
    expect(transaction).not.toHaveBeenCalled();
  });

  it('links an available officer profile for a verified Telegram user', async () => {
    findUser.mockResolvedValue({
      ...telegramUser,
      email: 'officer@example.test',
      emailVerified: true,
    });
    await expect(
      service.linkEmployeeId(
        42,
        '1234567890',
        '0123456789abcdef0123456789abcdef',
      ),
    ).resolves.toMatchObject({ success: true });
    expect(updateUser.mock.calls[0]).toMatchObject([
      {
        where: {
          id: 42,
          isEnabled: true,
          emailVerified: true,
          email: 'officer@example.test',
          deletedAt: null,
        },
        data: { isLinked: true },
      },
    ]);
  });

  it('rejects the claim if the profile is no longer available at write time', async () => {
    findUser.mockResolvedValue({
      ...telegramUser,
      email: 'officer@example.test',
      emailVerified: true,
    });
    updateProfile.mockResolvedValue({ count: 0 });
    await expect(
      service.linkEmployeeId(
        42,
        '1234567890',
        '0123456789abcdef0123456789abcdef',
      ),
    ).rejects.toThrow('This officer profile is already linked');
    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('stops before claiming a profile when account eligibility changes', async () => {
    findUser.mockResolvedValue({
      ...telegramUser,
      email: 'officer@example.test',
      emailVerified: true,
    });
    updateUser.mockResolvedValue({ count: 0 });
    await expect(
      service.linkEmployeeId(
        42,
        '1234567890',
        '0123456789abcdef0123456789abcdef',
      ),
    ).rejects.toThrow('Account eligibility changed');
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it.each([
    { userId: 42, expected: { success: true } },
    { userId: 99, expected: null },
  ])(
    'rechecks a concurrent claim against profile owner $userId',
    async ({ userId, expected }) => {
      const user = {
        ...telegramUser,
        email: 'officer@example.test',
        emailVerified: true,
        isEnabled: true,
      };
      findUser.mockResolvedValue(user);
      updateUser.mockResolvedValue({ count: 0 });
      currentUser.mockResolvedValue({ ...user, isLinked: true });
      currentProfile.mockResolvedValue({ userId });
      const result = service.linkEmployeeId(
        42,
        '1234567890',
        '0123456789abcdef0123456789abcdef',
      );
      if (expected) {
        await expect(result).resolves.toEqual(expected);
      } else {
        await expect(result).rejects.toThrow('already linked');
      }
      expect(consumeCode).not.toHaveBeenCalled();
      expect(updateProfile).not.toHaveBeenCalled();
    },
  );

  it('returns read-only success for the authenticated account after its one-time code was consumed', async () => {
    findUser.mockResolvedValue({
      ...telegramUser,
      isLinked: true,
      email: 'officer@example.test',
      emailVerified: true,
    });
    findProfile.mockResolvedValue({ id: 1, userId: 42 });
    await expect(
      service.linkEmployeeId(
        42,
        '1234567890',
        '0123456789abcdef0123456789abcdef',
      ),
    ).resolves.toEqual({ success: true });
    expect(transaction).not.toHaveBeenCalled();
    expect(consumeCode).not.toHaveBeenCalled();
  });

  it.each([
    { userId: 99, message: 'already linked to another account' },
    { userId: null, message: 'Invalid or expired activation code' },
  ])(
    'rechecks profile ownership when code consumption matches no rows',
    async ({ userId, message }) => {
      findUser.mockResolvedValue({
        ...telegramUser,
        email: 'officer@example.test',
        emailVerified: true,
        isEnabled: true,
      });
      consumeCode.mockResolvedValue({ count: 0 });
      currentProfile.mockResolvedValue({ userId });
      await expect(
        service.linkEmployeeId(
          42,
          '1234567890',
          '0123456789abcdef0123456789abcdef',
        ),
      ).rejects.toThrow(message);
      expect(updateProfile).not.toHaveBeenCalled();
    },
  );
});
