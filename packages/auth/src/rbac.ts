/**
 * Pure RBAC helpers shared by the API, web server components and unit tests.
 * No database access lives here so the rules can be verified deterministically.
 */

export type EffectiveOverride = {
  key: string;
  effect: 'ALLOW' | 'DENY' | string;
};

export type DelegationResult =
  | { ok: true }
  | {
      ok: false;
      code: 'ACTOR_MISSING_PERMISSION' | 'TARGET_OUT_OF_SCOPE' | 'ESCALATION_BLOCKED' | 'UNKNOWN_PERMISSION';
      message: string;
      permission?: string;
    };

/** Matches an exact permission, a global wildcard, or a namespace wildcard. */
export function matchesPermission(granted: string, required: string): boolean {
  if (!granted || !required) return false;
  if (granted === '*' || granted === required) return true;
  if (granted.endsWith(':*')) {
    return required.startsWith(granted.slice(0, -1));
  }
  return false;
}

export function hasPermissionInSet(permissions: Iterable<string>, required: string): boolean {
  for (const granted of permissions) {
    if (matchesPermission(granted, required)) return true;
  }
  return false;
}

export function hasAnyPermission(permissions: Iterable<string>, required: string | readonly string[]): boolean {
  const list = Array.isArray(required) ? required : [required];
  return list.some((permission) => hasPermissionInSet(permissions, permission));
}

/**
 * Resolve effective permissions for a single membership/user.
 *
 * Role grants are the base; ALLOW overrides add a permission and DENY
 * overrides remove one. DENY always wins for the same key. The caller must
 * pass only active, scope-appropriate permission keys.
 */
export function computeEffectivePermissions(
  rolePermissions: Iterable<string>,
  overrides: Iterable<EffectiveOverride> = [],
): string[] {
  const effective = new Set<string>();
  for (const key of rolePermissions) {
    if (key) effective.add(key);
  }

  const denied: string[] = [];
  for (const override of overrides) {
    if (!override.key) continue;
    if (override.effect === 'DENY') {
      effective.delete(override.key);
      denied.push(override.key);
    } else if (override.effect === 'ALLOW') {
      effective.add(override.key);
    }
  }

  for (const key of denied) effective.delete(key);
  return Array.from(effective).sort();
}

/**
 * Delegation guard used for organization staff and platform permission edits.
 *
 * 1. The actor must hold the management permission for the operation.
 * 2. The actor may not edit a principal who currently holds a permission the
 *    actor lacks (prevents a limited manager from stripping or bypassing a
 *    stronger account).
 * 3. Every permission in the resulting set must be active/assignable and held
 *    by the actor (prevents self-escalation and granting beyond authority).
 */
export function validateDelegatedPermissionChange(input: {
  actorPermissions: Iterable<string>;
  targetCurrentPermissions: Iterable<string>;
  nextPermissions: Iterable<string>;
  assignableKeys: Iterable<string>;
  requiredActorPermission: string;
}): DelegationResult {
  const actor = Array.from(input.actorPermissions);
  const assignable = new Set(input.assignableKeys);

  if (!hasPermissionInSet(actor, input.requiredActorPermission)) {
    return {
      ok: false,
      code: 'ACTOR_MISSING_PERMISSION',
      message: `Actor lacks required permission: ${input.requiredActorPermission}`,
      permission: input.requiredActorPermission,
    };
  }

  for (const current of input.targetCurrentPermissions) {
    if (!hasPermissionInSet(actor, current)) {
      return {
        ok: false,
        code: 'TARGET_OUT_OF_SCOPE',
        message: 'Target principal holds permissions outside the actor\'s delegation authority.',
        permission: current,
      };
    }
  }

  for (const requested of input.nextPermissions) {
    if (!assignable.has(requested)) {
      return {
        ok: false,
        code: 'UNKNOWN_PERMISSION',
        message: `Permission is not assignable in this context: ${requested}`,
        permission: requested,
      };
    }
    if (!hasPermissionInSet(actor, requested)) {
      return {
        ok: false,
        code: 'ESCALATION_BLOCKED',
        message: `Actor cannot grant a permission they do not hold: ${requested}`,
        permission: requested,
      };
    }
  }

  return { ok: true };
}

export function permissionDiff(before: Iterable<string>, after: Iterable<string>) {
  const previous = new Set(before);
  const next = new Set(after);
  return {
    added: Array.from(next).filter((key) => !previous.has(key)).sort(),
    removed: Array.from(previous).filter((key) => !next.has(key)).sort(),
  };
}

/** Validates that override keys are unique and never set both effects on one key. */
export function normalizeOverrides(
  grants: Iterable<string>,
  denies: Iterable<string>,
): { grants: string[]; denies: string[]; conflict: string | null } {
  const grantSet = new Set(Array.from(grants).filter(Boolean));
  const denySet = new Set(Array.from(denies).filter(Boolean));
  for (const key of grantSet) {
    if (denySet.has(key)) return { grants: [], denies: [], conflict: key };
  }
  return {
    grants: Array.from(grantSet).sort(),
    denies: Array.from(denySet).sort(),
    conflict: null,
  };
}
