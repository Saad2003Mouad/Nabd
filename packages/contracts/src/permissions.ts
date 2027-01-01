/**
 * Central permission catalog for NABD.
 *
 * Keys are stable API identifiers. Metadata (Arabic/English labels, module,
 * scope, sensitivity and active state) is shared by the database seed, the
 * platform permission console and organization staff management.
 */

export const PERMISSION_SCOPES = ['PLATFORM', 'ORGANIZATION', 'CLINICAL', 'PERSONAL'] as const;
export type PermissionScope = (typeof PERMISSION_SCOPES)[number];

export const PERMISSION_SENSITIVITIES = ['STANDARD', 'ELEVATED', 'CRITICAL'] as const;
export type PermissionSensitivity = (typeof PERMISSION_SENSITIVITIES)[number];

export const PERMISSION_EFFECTS = ['ALLOW', 'DENY'] as const;
export type PermissionEffect = (typeof PERMISSION_EFFECTS)[number];

export type PermissionDefinition = {
  key: string;
  module: string;
  nameAr: string;
  nameEn: string;
  description: string;
  scope: PermissionScope;
  sensitivity: PermissionSensitivity;
  isActive: boolean;
};

function org(
  key: string,
  module: string,
  nameAr: string,
  nameEn: string,
  description: string,
  sensitivity: PermissionSensitivity = 'STANDARD',
  scope: PermissionScope = 'ORGANIZATION',
): PermissionDefinition {
  return { key, module, nameAr, nameEn, description, scope, sensitivity, isActive: true };
}

function clinical(
  key: string,
  module: string,
  nameAr: string,
  nameEn: string,
  description: string,
  sensitivity: PermissionSensitivity = 'STANDARD',
): PermissionDefinition {
  return { key, module, nameAr, nameEn, description, scope: 'CLINICAL', sensitivity, isActive: true };
}

function platform(
  key: string,
  module: string,
  nameAr: string,
  nameEn: string,
  description: string,
  sensitivity: PermissionSensitivity = 'ELEVATED',
): PermissionDefinition {
  return { key, module, nameAr, nameEn, description, scope: 'PLATFORM', sensitivity, isActive: true };
}

export const PERMISSION_CATALOG: readonly PermissionDefinition[] = [
  // ── Organization & clinical module permissions ────────────────────────────
  org('org:read', 'organization', 'عرض بيانات المؤسسة', 'View organization', 'Access the organization dashboard and read organization structure data.'),
  org('org:write', 'organization', 'إدارة هيكل المؤسسة', 'Manage organization structure', 'Create and update branches, departments, services, affiliations, availability and publishing.', 'ELEVATED'),

  clinical('patients:read', 'patients', 'عرض المرضى', 'View patients', 'Read organization patient files and demographics.'),
  clinical('patients:write', 'patients', 'تعديل بيانات المرضى', 'Manage patients', 'Update organization patient demographics and registration details.', 'ELEVATED'),

  org('appointments:read', 'appointments', 'عرض المواعيد', 'View appointments', 'View appointment schedules and statuses.'),
  org('appointments:write', 'appointments', 'إدارة المواعيد', 'Manage appointments', 'Create, confirm, cancel, reschedule and check in appointments.', 'ELEVATED'),
  org('queue:read', 'queue', 'عرض قائمة الانتظار', 'View live queue', 'View today\'s patient queue and waiting status.'),
  org('queue:write', 'queue', 'إدارة قائمة الانتظار', 'Manage live queue', 'Move patients through queue states.'),

  clinical('clinical:read', 'clinical', 'عرض السجل السريري', 'View clinical records', 'Read clinical encounters, referrals and quality indicators.'),
  clinical('clinical:write', 'clinical', 'تعديل السجل السريري', 'Manage clinical records', 'Write encounters, sign notes, manage referrals and clinical results.', 'CRITICAL'),
  clinical('prescriptions:read', 'prescriptions', 'عرض الوصفات', 'View prescriptions', 'Read medication prescriptions.'),
  clinical('prescriptions:write', 'prescriptions', 'إدارة الوصفات', 'Manage prescriptions', 'Create and update prescriptions.', 'ELEVATED'),
  clinical('labs:read', 'labs', 'عرض نتائج المختبر', 'View lab results', 'View lab orders and resulted values.'),
  clinical('labs:write', 'labs', 'إدارة نتائج المختبر', 'Manage lab results', 'Record and release laboratory results.', 'ELEVATED'),
  clinical('imaging:read', 'imaging', 'عرض تقارير الأشعة', 'View imaging reports', 'View imaging orders and radiology reports.'),
  clinical('imaging:write', 'imaging', 'إدارة تقارير الأشعة', 'Manage imaging reports', 'Write and release radiology reports.', 'ELEVATED'),

  org('inventory:read', 'inventory', 'عرض المخزون', 'View inventory', 'View stock items, quantities and movements.'),
  org('inventory:write', 'inventory', 'إدارة المخزون', 'Manage inventory', 'Create items and record stock movements.', 'ELEVATED'),
  org('finance:read', 'finance', 'عرض المالية', 'View finance', 'View invoices, payments and financial summaries.'),
  org('finance:write', 'finance', 'إدارة المالية', 'Manage finance', 'Issue invoices and record manual payments.', 'ELEVATED'),

  org('staff:read', 'staff', 'عرض فريق المؤسسة', 'View organization team', 'View organization members, roles and permission overrides.'),
  org('staff:write', 'staff', 'إدارة فريق المؤسسة', 'Manage organization team', 'Invite, edit, suspend, reactivate and archive organization members.', 'ELEVATED'),
  org('staff:permissions', 'staff', 'إدارة صلاحيات الفريق', 'Manage team permissions', 'Assign roles and customize member permissions within the actor\'s own delegation authority.', 'CRITICAL'),

  org('settings:read', 'settings', 'عرض إعدادات المؤسسة', 'View organization settings', 'View organization profile, verification documents and publishing status.'),
  org('settings:write', 'settings', 'تعديل إعدادات المؤسسة', 'Manage organization settings', 'Update organization profile, verification documents and publishing.', 'ELEVATED'),
  org('reports:read', 'reports', 'عرض التقارير والتحليلات', 'View reports & analytics', 'View reports, hospital flow and aggregate analytics.'),
  org('audit:read', 'audit', 'عرض سجل التدقيق المؤسسي', 'View organization audit', 'Read organization audit events and governance logs.', 'ELEVATED'),
  org('emergency:review', 'emergency', 'مراجعة الوصول الطارئ', 'Review emergency access', 'Review break-glass access events after use without reading clinical content.', 'ELEVATED'),

  // Retired organization advertising grants. Kept in the catalog as inactive so
  // existing rows remain auditable, but they never resolve to access.
  {
    key: 'ads:read',
    module: 'ads',
    nameAr: 'عرض إعلانات المؤسسة (ملغى)',
    nameEn: 'View organization ads (retired)',
    description: 'Retired permission: advertising is managed only by the platform administration.',
    scope: 'ORGANIZATION',
    sensitivity: 'ELEVATED',
    isActive: false,
  },
  {
    key: 'ads:write',
    module: 'ads',
    nameAr: 'إدارة إعلانات المؤسسة (ملغى)',
    nameEn: 'Manage organization ads (retired)',
    description: 'Retired permission: advertising is managed only by the platform administration.',
    scope: 'ORGANIZATION',
    sensitivity: 'CRITICAL',
    isActive: false,
  },

  // ── Platform administration permissions ───────────────────────────────────
  platform('platform:read', 'platform', 'الدخول إلى إدارة المنصة', 'Access platform administration', 'Open the central administration portal.', 'STANDARD'),
  platform('platform:permissions', 'platform', 'إدارة صلاحيات المنصة', 'Manage platform permissions', 'View and update role permissions and per-user overrides for platform administrators.', 'CRITICAL'),
  platform('platform:audit', 'platform', 'عرض سجل تدقيق المنصة', 'View platform audit log', 'Read the platform-wide audit trail.', 'ELEVATED'),
  platform('organizations:review', 'platform', 'مراجعة واعتماد المؤسسات', 'Review organizations', 'Review, approve, reject, suspend and reactivate organizations.', 'ELEVATED'),
  platform('doctors:review', 'platform', 'مراجعة واعتماد الأطباء', 'Review doctors', 'Review, approve and reject doctor verification files.', 'ELEVATED'),
  platform('users:read', 'platform', 'عرض مستخدمي المنصة', 'View platform users', 'Read the platform user directory.', 'STANDARD'),
  platform('users:manage', 'platform', 'إدارة حسابات المستخدمين', 'Manage platform users', 'Suspend and reactivate platform user accounts.', 'CRITICAL'),
  platform('billing:manage', 'platform', 'إدارة الاشتراكات والفوترة', 'Manage billing', 'View and manage subscriptions and plans.', 'ELEVATED'),
  platform('ads:manage', 'platform', 'إدارة الإعلانات', 'Manage advertisements', 'Review, create, update, pause, end and safely remove platform advertising campaigns.', 'CRITICAL'),
  platform('settings:manage', 'platform', 'إدارة إعدادات المنصة', 'Manage platform settings', 'Change global platform feature flags and defaults.', 'CRITICAL'),
  platform('support:manage', 'platform', 'إدارة تذاكر الدعم', 'Manage support tickets', 'View and update platform support tickets.', 'STANDARD'),
  platform('knowledge:review', 'platform', 'مراجعة المعرفة السريرية', 'Review clinical knowledge', 'Triage and review clinical knowledge items through the governed review workflow.', 'ELEVATED'),
  platform('knowledge:manage', 'platform', 'إدارة أدلة المعرفة والتراخيص', 'Manage knowledge evidence & licences', 'Manage reviewer credentials, evidence, source licences and reference processing.', 'CRITICAL'),
  platform('articles:manage', 'platform', 'إدارة المقالات الصحية', 'Manage health articles', 'Create, review and publish health articles.', 'ELEVATED'),
  platform('notifications:manage', 'platform', 'إدارة إشعارات المنصة', 'Manage platform notifications', 'Create, queue and cancel platform notification campaigns.', 'CRITICAL'),
  platform('media:manage', 'platform', 'إدارة الوسائط العامة', 'Manage public media', 'Upload public media assets.', 'ELEVATED'),
  platform('security:read', 'platform', 'عرض الأمان والامتثال', 'View security & compliance', 'View platform security indicators and audit summaries.', 'ELEVATED'),
] as const;

export const PERMISSION_KEYS = PERMISSION_CATALOG.map((permission) => permission.key);

export const ACTIVE_PERMISSION_KEYS = PERMISSION_CATALOG.filter((permission) => permission.isActive).map(
  (permission) => permission.key,
);

const CATALOG_BY_KEY = new Map(PERMISSION_CATALOG.map((permission) => [permission.key, permission]));

export function getPermissionDefinition(key: string): PermissionDefinition | undefined {
  return CATALOG_BY_KEY.get(key);
}

export function isActivePermission(key: string): boolean {
  return CATALOG_BY_KEY.get(key)?.isActive === true;
}

export function permissionsForScope(scope: PermissionScope, activeOnly = true): PermissionDefinition[] {
  return PERMISSION_CATALOG.filter(
    (permission) => permission.scope === scope && (!activeOnly || permission.isActive),
  );
}

/** Organization permission keys available for role/override selection. */
export const ORGANIZATION_PERMISSION_KEYS = permissionsForScope('ORGANIZATION')
  .concat(permissionsForScope('CLINICAL'))
  .filter((permission) => !['ads:read', 'ads:write'].includes(permission.key))
  .map((permission) => permission.key);

export const PLATFORM_PERMISSION_KEYS = permissionsForScope('PLATFORM').map((permission) => permission.key);

export const SYSTEM_ORGANIZATION_ROLES = [
  'ORG_OWNER',
  'ORG_ADMIN',
  'DOCTOR',
  'RECEPTIONIST',
  'NURSE',
  'ACCOUNTANT',
  'LAB_TECH',
  'RADIOLOGIST',
  'PHARMACIST',
] as const;

export const SYSTEM_PLATFORM_ROLES = ['SUPER_ADMIN', 'SUPPORT', 'COMPLIANCE', 'FINANCE'] as const;

export const ORGANIZATION_ROLE_LABELS: Record<string, { ar: string; en: string }> = {
  ORG_OWNER: { ar: 'مالك المؤسسة', en: 'Organization owner' },
  ORG_ADMIN: { ar: 'مدير المؤسسة', en: 'Organization admin' },
  DOCTOR: { ar: 'طبيب', en: 'Doctor' },
  RECEPTIONIST: { ar: 'استقبال', en: 'Receptionist' },
  NURSE: { ar: 'تمريض', en: 'Nurse' },
  ACCOUNTANT: { ar: 'محاسب', en: 'Accountant' },
  LAB_TECH: { ar: 'فني مختبر', en: 'Lab technician' },
  RADIOLOGIST: { ar: 'أخصائي أشعة', en: 'Radiologist' },
  PHARMACIST: { ar: 'صيدلي', en: 'Pharmacist' },
};

export const PLATFORM_ROLE_LABELS: Record<string, { ar: string; en: string }> = {
  SUPER_ADMIN: { ar: 'مشرف المنصة', en: 'Platform administrator' },
  SUPPORT: { ar: 'فريق الدعم', en: 'Support team' },
  COMPLIANCE: { ar: 'فريق الامتثال', en: 'Compliance team' },
  FINANCE: { ar: 'فريق المالية', en: 'Finance team' },
};

const ALL_ORG_KEYS = ORGANIZATION_PERMISSION_KEYS;

/**
 * Authoritative default grants used when provisioning new organizations or
 * seeding. Runtime authorization reads explicit database RolePermission rows;
 * this map is never used as an implicit fallback during authentication.
 */
export const DEFAULT_ROLE_PERMISSIONS: Readonly<Record<string, readonly string[]>> = {
  ORG_OWNER: ALL_ORG_KEYS,
  ORG_ADMIN: [
    'org:read',
    'org:write',
    'patients:read',
    'patients:write',
    'appointments:read',
    'appointments:write',
    'queue:read',
    'queue:write',
    'clinical:read',
    'inventory:read',
    'inventory:write',
    'finance:read',
    'staff:read',
    'staff:write',
    'settings:read',
    'settings:write',
    'reports:read',
    'audit:read',
    'emergency:review',
  ],
  DOCTOR: [
    'org:read',
    'patients:read',
    'appointments:read',
    'appointments:write',
    'queue:read',
    'clinical:read',
    'clinical:write',
    'prescriptions:read',
    'prescriptions:write',
    'labs:read',
    'labs:write',
    'imaging:read',
    'imaging:write',
    'reports:read',
  ],
  RECEPTIONIST: [
    'org:read',
    'patients:read',
    'patients:write',
    'appointments:read',
    'appointments:write',
    'queue:read',
    'queue:write',
    'finance:read',
  ],
  NURSE: ['org:read', 'patients:read', 'appointments:read', 'queue:read', 'queue:write', 'clinical:read', 'clinical:write'],
  ACCOUNTANT: ['org:read', 'finance:read', 'finance:write', 'reports:read', 'patients:read'],
  LAB_TECH: ['org:read', 'patients:read', 'labs:read', 'labs:write'],
  RADIOLOGIST: ['org:read', 'patients:read', 'imaging:read', 'imaging:write'],
  PHARMACIST: ['org:read', 'patients:read', 'prescriptions:read', 'prescriptions:write', 'inventory:read', 'inventory:write'],

  // Platform defaults: each role receives only the explicit explicit grants
  // below. SUPER_ADMIN is the only role with the full platform catalog.
  SUPER_ADMIN: PLATFORM_PERMISSION_KEYS,
  SUPPORT: ['platform:read', 'support:manage', 'users:read', 'platform:audit'],
  COMPLIANCE: [
    'platform:read',
    'organizations:review',
    'doctors:review',
    'knowledge:review',
    'knowledge:manage',
    'platform:audit',
    'users:read',
  ],
  FINANCE: ['platform:read', 'billing:manage', 'platform:audit'],
};

export const ORGANIZATION_ROLE_DEFAULTS = Object.fromEntries(
  SYSTEM_ORGANIZATION_ROLES.map((role) => [role, [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])]]),
) as Record<string, string[]>;

export const PLATFORM_ROLE_DEFAULTS = Object.fromEntries(
  SYSTEM_PLATFORM_ROLES.map((role) => [role, [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])]]),
) as Record<string, string[]>;
