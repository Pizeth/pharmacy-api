import type { BetterAuthOptions } from 'better-auth';

// Facebook and Telegram prove ownership of their OAuth subject without a verified email claim.
// Require an explicit signed-in linking flow for every provider.
export const accountLinking = {
  disableImplicitLinking: true,
  allowDifferentEmails: true,
  trustedProviders: ['telegram', 'facebook'],
} satisfies NonNullable<
  NonNullable<BetterAuthOptions['account']>['accountLinking']
>;
