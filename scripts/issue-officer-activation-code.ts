import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { issueOfficerActivationCode } from '../src/modules/accounts/services/officer-activation-code';

async function main() {
  const [officialId, ...flags] = process.argv.slice(2);
  if (
    !officialId ||
    !/^\d{10}$/.test(officialId) ||
    flags.length > 1 ||
    flags.some((flag) => flag !== '--replace')
  ) {
    console.error(
      'Usage: npm run db:issue-officer-code -- <10-digit-officer-id> [--replace]',
    );
    process.exitCode = 1;
    return;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error(
      'Inject DATABASE_URL from the authorized target environment.',
    );
    process.exitCode = 1;
    return;
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  try {
    const result = await issueOfficerActivationCode(
      prisma,
      officialId,
      flags.includes('--replace'),
    );
    // The operator must deliver this code privately to the verified officer.
    process.stdout.write(JSON.stringify(result) + '\n');
  } catch {
    console.error(
      'The activation code could not be issued. Confirm that the profile exists, is unlinked, and has no active code, or use --replace for an intentional reissue.',
    );
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
