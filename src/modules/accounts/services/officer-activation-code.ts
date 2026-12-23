import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient } from '../../../generated/prisma/client';

/** Issue one expiring activation code through authorized database access. */
export async function issueOfficerActivationCode(
  prisma: Pick<PrismaClient, '$transaction'>,
  officialId: string,
  replace = false,
) {
  if (!/^\d{10}$/.test(officialId)) {
    throw new Error('Official ID must be exactly 10 digits.');
  }

  const code = randomBytes(16).toString('hex');
  const codeHash = createHash('sha256').update(code).digest('hex');
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    // Lock the authoritative profile while issuing or replacing its code.
    const [profile] = await tx.$queryRaw<
      { id: number; userId: number | null }[]
    >`SELECT id, user_id AS "userId" FROM profiles WHERE official_id = ${officialId} FOR UPDATE`;

    if (!profile || profile.userId !== null) {
      throw new Error(
        'The officer profile does not exist or is already linked.',
      );
    }

    const existing = await tx.officerActivationCode.findUnique({
      where: { profileId: profile.id },
      select: { expiresAt: true },
    });
    if (existing && existing.expiresAt > new Date() && !replace) {
      throw new Error(
        'An active code already exists. Use --replace to revoke it.',
      );
    }

    await tx.officerActivationCode.upsert({
      where: { profileId: profile.id },
      create: { profileId: profile.id, codeHash, expiresAt },
      update: { codeHash, expiresAt },
    });
  });

  // Return the plaintext only after the transaction commits.
  return { officialId, code, expiresAt };
}
