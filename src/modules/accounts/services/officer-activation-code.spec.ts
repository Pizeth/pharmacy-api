import { createHash } from 'node:crypto';
import { jest } from '@jest/globals';
import type { PrismaClient } from '../../../generated/prisma/client';
import { issueOfficerActivationCode } from './officer-activation-code';

describe('officer activation code issuance', () => {
  const query =
    jest.fn<() => Promise<{ id: number; userId: number | null }[]>>();
  const find = jest.fn<() => Promise<{ expiresAt: Date } | null>>();
  const upsert = jest.fn<() => Promise<void>>();
  const transaction = jest.fn((work: (tx: object) => Promise<void>) =>
    work({
      $queryRaw: query,
      officerActivationCode: { findUnique: find, upsert },
    }),
  );
  const prisma = { $transaction: transaction } as unknown as PrismaClient;
  const id = '0123456789';

  beforeEach(() => {
    jest.clearAllMocks();
    query.mockResolvedValue([{ id: 1, userId: null }]);
    find.mockResolvedValue(null);
    upsert.mockResolvedValue();
  });

  it('returns a 128-bit code and stores only its SHA-256 hash with an expiry', async () => {
    const result = await issueOfficerActivationCode(prisma, id);
    expect(result.officialId).toBe(id);
    expect(result.code).toMatch(/^[a-f0-9]{32}$/);
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(query).toHaveBeenCalledWith(
      expect.objectContaining({ values: [id] }),
    );
    const codeHash = createHash('sha256').update(result.code).digest('hex');
    expect(upsert).toHaveBeenCalledWith({
      where: { profileId: 1 },
      create: { profileId: 1, codeHash, expiresAt: result.expiresAt },
      update: { codeHash, expiresAt: result.expiresAt },
    });
  });

  it('rejects an invalid officer ID without accessing the database', async () => {
    await expect(issueOfficerActivationCode(prisma, 'bad')).rejects.toThrow(
      '10 digits',
    );
    expect(transaction).not.toHaveBeenCalled();
  });

  it.each([{ profile: [] }, { profile: [{ id: 1, userId: 42 }] }])(
    'rejects missing or linked profiles without issuing a code',
    async ({ profile }) => {
      query.mockResolvedValue(profile);
      await expect(issueOfficerActivationCode(prisma, id)).rejects.toThrow(
        'already linked',
      );
      expect(upsert).not.toHaveBeenCalled();
    },
  );

  it('preserves an active code unless a replacement is explicitly requested', async () => {
    find.mockResolvedValue({ expiresAt: new Date(Date.now() + 60_000) });
    await expect(issueOfficerActivationCode(prisma, id)).rejects.toThrow(
      'active code',
    );
    expect(upsert).not.toHaveBeenCalled();

    await issueOfficerActivationCode(prisma, id, true);
    expect(upsert).toHaveBeenCalledTimes(1);
  });

  it('reissues an expired code without requiring --replace', async () => {
    find.mockResolvedValue({ expiresAt: new Date(Date.now() - 60_000) });
    await issueOfficerActivationCode(prisma, id);
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
