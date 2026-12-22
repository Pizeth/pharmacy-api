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
  const consumeCode = jest.fn<() => Promise<{ count: number }>>();
  const updateProfile = jest.fn<() => Promise<{ count: number }>>();
  const updateUser = jest.fn<() => Promise<{ count: number }>>();
  const transaction = jest.fn((work: (tx: object) => Promise<void>) =>
    work({
      profile: { updateMany: updateProfile },
      officerActivationCode: { deleteMany: consumeCode },
      user: { updateMany: updateUser },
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
});
