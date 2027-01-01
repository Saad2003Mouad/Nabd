import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeEffectivePermissions,
  hasAnyPermission,
  hasPermissionInSet,
  matchesPermission,
  normalizeOverrides,
  permissionDiff,
  validateDelegatedPermissionChange,
} from '@nabd/auth';
import {
  DEFAULT_ROLE_PERMISSIONS,
  ORGANIZATION_PERMISSION_KEYS,
  ORGANIZATION_ROLE_DEFAULTS,
  PERMISSION_CATALOG,
  PERMISSION_SCOPES,
  PLATFORM_PERMISSION_KEYS,
  PLATFORM_ROLE_DEFAULTS,
  SYSTEM_ORGANIZATION_ROLES,
  SYSTEM_PLATFORM_ROLES,
  getPermissionDefinition,
} from '@nabd/contracts';

test('permission catalog has unique, valid keys and valid active flags', () => {
  const keys = PERMISSION_CATALOG.map((permission) => permission.key);
  assert.equal(new Set(keys).size, keys.length, 'permission keys must be unique');
  for (const permission of PERMISSION_CATALOG) {
    assert.ok(permission.key.includes(':'), `${permission.key} must be namespaced`);
    assert.ok(PERMISSION_SCOPES.includes(permission.scope), `${permission.key} has invalid scope`);
    assert.equal(typeof permission.isActive, 'boolean');
    assert.ok(permission.nameAr.trim().length > 0);
    assert.ok(permission.nameEn.trim().length > 0);
    assert.deepEqual(getPermissionDefinition(permission.key), permission);
  }
  // Retired organization advertising permissions stay in the catalog as inactive.
  for (const key of ['ads:read', 'ads:write']) {
    const retired = PERMISSION_CATALOG.find((permission) => permission.key === key && permission.scope === 'ORGANIZATION');
    assert.ok(retired, `expected retired org permission ${key}`);
    assert.equal(retired.isActive, false);
    assert.equal(ORGANIZATION_PERMISSION_KEYS.includes(key), false);
  }
});

test('organization and platform permission scopes stay separated', () => {
  const orgSet = new Set(ORGANIZATION_PERMISSION_KEYS);
  const platformSet = new Set(PLATFORM_PERMISSION_KEYS);
  assert.ok(orgSet.size > 0);
  assert.ok(platformSet.size > 0);
  for (const key of orgSet) assert.equal(platformSet.has(key), false, `${key} must not exist in both scopes`);
  for (const key of platformSet) {
    assert.equal(getPermissionDefinition(key)?.scope, 'PLATFORM');
  }
  for (const key of orgSet) {
    assert.notEqual(getPermissionDefinition(key)?.scope, 'PLATFORM');
  }
});

test('organization defaults are complete and avoid platform grants', () => {
  for (const role of SYSTEM_ORGANIZATION_ROLES) {
    assert.ok(ORGANIZATION_ROLE_DEFAULTS[role], `missing default for ${role}`);
  }
  assert.deepEqual([...ORGANIZATION_ROLE_DEFAULTS.ORG_OWNER].sort(), [...ORGANIZATION_PERMISSION_KEYS].sort());
  assert.ok(ORGANIZATION_ROLE_DEFAULTS.ORG_OWNER.includes('staff:permissions'));
  assert.equal(ORGANIZATION_ROLE_DEFAULTS.ORG_ADMIN.includes('staff:permissions'), false);
  assert.equal(ORGANIZATION_ROLE_DEFAULTS.ORG_ADMIN.includes('clinical:write'), false);
  for (const role of SYSTEM_ORGANIZATION_ROLES) {
    const keys = ORGANIZATION_ROLE_DEFAULTS[role];
    assert.equal(new Set(keys).size, keys.length, `${role} has duplicate defaults`);
    for (const key of keys) {
      assert.ok(ORGANIZATION_PERMISSION_KEYS.includes(key), `${role} default ${key} escapes organization scope`);
      assert.equal(getPermissionDefinition(key)?.isActive, true, `${role} default ${key} must be active`);
    }
  }
});

test('platform defaults stay inside the platform catalog', () => {
  for (const role of SYSTEM_PLATFORM_ROLES) {
    assert.ok(PLATFORM_ROLE_DEFAULTS[role], `missing platform default for ${role}`);
    const keys = PLATFORM_ROLE_DEFAULTS[role];
    assert.equal(new Set(keys).size, keys.length);
    for (const key of keys) {
      assert.ok(PLATFORM_PERMISSION_KEYS.includes(key), `${role} default ${key} escapes platform scope`);
    }
  }
  assert.deepEqual([...PLATFORM_ROLE_DEFAULTS.SUPER_ADMIN].sort(), [...PLATFORM_PERMISSION_KEYS].sort());
  for (const role of SYSTEM_PLATFORM_ROLES) {
    if (role === 'SUPER_ADMIN') continue;
    assert.ok(PLATFORM_ROLE_DEFAULTS[role].length < PLATFORM_PERMISSION_KEYS.length, `${role} should not receive every platform permission`);
  }
  for (const [role, keys] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    for (const key of keys) {
      assert.ok(getPermissionDefinition(key), `${role} references unknown permission ${key}`);
    }
  }
});

test('matchesPermission supports exact, namespace wildcard and global wildcard only', () => {
  assert.equal(matchesPermission('patients:read', 'patients:read'), true);
  assert.equal(matchesPermission('patients:read', 'patients:write'), false);
  assert.equal(matchesPermission('patients:*', 'patients:read'), true);
  assert.equal(matchesPermission('patients:*', 'patient:read'), false);
  assert.equal(matchesPermission('*', 'anything:read'), true);
  assert.equal(matchesPermission('', 'patients:read'), false);
  assert.equal(matchesPermission('patients:read', ''), false);
  assert.equal(hasPermissionInSet(['org:read', 'patients:read'], 'patients:read'), true);
  assert.equal(hasAnyPermission(['org:read'], ['ads:manage', 'org:read']), true);
  assert.equal(hasAnyPermission(['org:read'], ['ads:manage']), false);
});

test('computeEffectivePermissions applies ALLOW additions and DENY removals with DENY winning', () => {
  assert.deepEqual(
    computeEffectivePermissions(['org:read', 'staff:read'], [
      { key: 'staff:permissions', effect: 'ALLOW' },
      { key: 'staff:read', effect: 'DENY' },
    ]),
    ['org:read', 'staff:permissions'],
  );
  assert.deepEqual(
    computeEffectivePermissions(['org:read', 'staff:read'], [
      { key: 'staff:read', effect: 'DENY' },
      { key: 'staff:read', effect: 'ALLOW' },
    ]),
    ['org:read'],
  );
  assert.deepEqual(computeEffectivePermissions([]), []);
});

test('delegation guard blocks missing actor permission, out-of-scope targets, unknown keys and escalation', () => {
  const limit = ORGANIZATION_PERMISSION_KEYS.slice(0, 3);
  const base = { actorPermissions: ['staff:write'], targetCurrentPermissions: [] as string[], nextPermissions: ['org:read'], assignableKeys: limit, requiredActorPermission: 'staff:write' };

  const missing = validateDelegatedPermissionChange({ ...base, actorPermissions: ['staff:read'] });
  assert.equal(missing.ok, false);
  assert.equal(missing.ok ? '' : missing.code, 'ACTOR_MISSING_PERMISSION');

  const outOfScope = validateDelegatedPermissionChange({ ...base, actorPermissions: ['staff:write', ...limit], targetCurrentPermissions: ['finance:write'] });
  assert.equal(outOfScope.ok, false);
  assert.equal(outOfScope.ok ? '' : outOfScope.code, 'TARGET_OUT_OF_SCOPE');

  const unknown = validateDelegatedPermissionChange({ ...base, actorPermissions: ['staff:write', ...limit], nextPermissions: ['not:real'] });
  assert.equal(unknown.ok, false);
  assert.equal(unknown.ok ? '' : unknown.code, 'UNKNOWN_PERMISSION');

  const escalation = validateDelegatedPermissionChange({ ...base, actorPermissions: ['staff:write', 'org:read'], nextPermissions: ['org:read', 'org:write'] });
  assert.equal(escalation.ok, false);
  assert.equal(escalation.ok ? '' : escalation.code, 'ESCALATION_BLOCKED');

  const success = validateDelegatedPermissionChange({ ...base, actorPermissions: ['staff:write', ...limit], nextPermissions: ['org:read'], assignableKeys: limit });
  assert.equal(success.ok, true);
});

test('normalizeOverrides detects conflicts and permissionDiff reports changes', () => {
  assert.equal(normalizeOverrides(['org:read'], ['org:read']).conflict, 'org:read');
  const normalized = normalizeOverrides(['org:read', 'org:read'], ['staff:read']);
  assert.equal(normalized.conflict, null);
  assert.deepEqual(normalized.grants, ['org:read']);
  assert.deepEqual(normalized.denies, ['staff:read']);
  assert.deepEqual(permissionDiff(['org:read', 'staff:read'], ['org:read', 'staff:permissions']), {
    added: ['staff:permissions'],
    removed: ['staff:read'],
  });
});
