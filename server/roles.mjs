
export const ROLES = {
  OWNER: "Owner",
  CO_OWNER: "Co-Owner",
  COMMUNITY_MANAGER: "Community Manager",
  ADMIN: "Admin",
  MOD: "Mod",
  MEMBER: "Member"
};

export const ROLE_PERMISSIONS = {
  Owner: [
    "manage_roles",
    "manage_members",
    "manage_channels",
    "moderate_chat",
    "delete_messages",
    "manage_bot",
    "manage_bans",
    "view_moderation_logs"
  ],

  "Co-Owner": [
    "manage_roles",
    "manage_members",
    "manage_channels",
    "moderate_chat",
    "delete_messages",
    "manage_bot",
    "manage_bans",
    "view_moderation_logs"
  ],

  "Community Manager": [
    "manage_roles",
    "manage_members",
    "manage_channels",
    "moderate_chat",
    "delete_messages",
    "manage_bot",
    "manage_bans",
    "view_moderation_logs"
  ],

  Admin: [
    "manage_members",
    "manage_channels",
    "moderate_chat",
    "delete_messages",
    "view_moderation_logs"
  ],

  Mod: [
    "moderate_chat",
    "delete_messages",
    "view_moderation_logs"
  ],

  Member: []
};

export function getRolePermissions(role) {
  return ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(role, permission) {
  return getRolePermissions(role).includes(permission);
}

export function getRoleFromClaims(claims) {
  const role = claims.role;

  if (Object.values(ROLES).includes(role)) {
    return role;
  }

  return ROLES.MEMBER;
}
