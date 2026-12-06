type AuthorizationUser = {
  banned: boolean | null;
  isEnabled: boolean | null;
  isLocked: boolean | null;
  isActivated: boolean | null;
  deletedAt: Date | string | null;
  userRole: { name: string; isEnabled: boolean } | null;
};

export function isActiveAuthorizationUser<T extends AuthorizationUser>(
  user: T | null,
): user is T {
  return Boolean(
    user &&
    !user.banned &&
    user.isEnabled !== false &&
    !user.isLocked &&
    user.isActivated !== false &&
    !user.deletedAt,
  );
}

export function canManageApplicationRoles(
  user: AuthorizationUser | null,
): boolean {
  return (
    isActiveAuthorizationUser(user) &&
    user.userRole?.isEnabled === true &&
    user.userRole.name === 'SUPER_ADMIN'
  );
}
