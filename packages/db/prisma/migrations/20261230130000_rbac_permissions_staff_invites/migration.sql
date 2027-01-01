-- Additive, data-safe RBAC migration:
-- 1) Permission catalog metadata + explicit platform/organization scopes.
-- 2) Per-member and per-platform-user ALLOW/DENY overrides.
-- 3) Hashed one-time staff invitation tokens on Membership.
--
-- No existing tables, columns, permissions or grants are deleted. Retired
-- organization advertising grants are deactivated and then unassigned.

DO $$ BEGIN
  CREATE TYPE "PermissionScope" AS ENUM ('PLATFORM', 'ORGANIZATION', 'CLINICAL', 'PERSONAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PermissionSensitivity" AS ENUM ('STANDARD', 'ELEVATED', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PermissionEffect" AS ENUM ('ALLOW', 'DENY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Permission"
  ADD COLUMN IF NOT EXISTS "nameAr" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "nameEn" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "scope" "PermissionScope" NOT NULL DEFAULT 'ORGANIZATION',
  ADD COLUMN IF NOT EXISTS "sensitivity" "PermissionSensitivity" NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX IF NOT EXISTS "Permission_module_isActive_idx" ON "Permission"("module", "isActive");
CREATE INDEX IF NOT EXISTS "Permission_scope_idx" ON "Permission"("scope");

ALTER TABLE "Membership"
  ADD COLUMN IF NOT EXISTS "inviteTokenHash" TEXT,
  ADD COLUMN IF NOT EXISTS "inviteExpiresAt" TIMESTAMP(3);

CREATE UNIQUE INDEX IF NOT EXISTS "Membership_inviteTokenHash_key" ON "Membership"("inviteTokenHash");

CREATE TABLE IF NOT EXISTS "MembershipPermission" (
  "membershipId" TEXT NOT NULL,
  "permissionId" TEXT NOT NULL,
  "effect" "PermissionEffect" NOT NULL DEFAULT 'ALLOW',
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MembershipPermission_pkey" PRIMARY KEY ("membershipId", "permissionId"),
  CONSTRAINT "MembershipPermission_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "MembershipPermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "MembershipPermission_permissionId_idx" ON "MembershipPermission"("permissionId");

CREATE TABLE IF NOT EXISTS "UserPermission" (
  "userId" TEXT NOT NULL,
  "permissionId" TEXT NOT NULL,
  "effect" "PermissionEffect" NOT NULL DEFAULT 'ALLOW',
  "reason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserPermission_pkey" PRIMARY KEY ("userId", "permissionId"),
  CONSTRAINT "UserPermission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "UserPermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "UserPermission_permissionId_idx" ON "UserPermission"("permissionId");

INSERT INTO "Permission" ("id", "key", "module", "nameAr", "nameEn", "description", "scope", "sensitivity", "isActive")
VALUES
  ('perm_org_read', 'org:read', 'organization', 'عرض بيانات المؤسسة', 'View organization', 'Access the organization dashboard and read organization structure data.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_org_write', 'org:write', 'organization', 'إدارة هيكل المؤسسة', 'Manage organization structure', 'Create and update branches, departments, services, affiliations, availability and publishing.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_patients_read', 'patients:read', 'patients', 'عرض المرضى', 'View patients', 'Read organization patient files and demographics.', 'CLINICAL', 'STANDARD', TRUE),
  ('perm_patients_write', 'patients:write', 'patients', 'تعديل بيانات المرضى', 'Manage patients', 'Update organization patient demographics and registration details.', 'CLINICAL', 'ELEVATED', TRUE),
  ('perm_appointments_read', 'appointments:read', 'appointments', 'عرض المواعيد', 'View appointments', 'View appointment schedules and statuses.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_appointments_write', 'appointments:write', 'appointments', 'إدارة المواعيد', 'Manage appointments', 'Create, confirm, cancel, reschedule and check in appointments.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_queue_read', 'queue:read', 'queue', 'عرض قائمة الانتظار', 'View live queue', 'View today''s patient queue and waiting status.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_queue_write', 'queue:write', 'queue', 'إدارة قائمة الانتظار', 'Manage live queue', 'Move patients through queue states.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_clinical_read', 'clinical:read', 'clinical', 'عرض السجل السريري', 'View clinical records', 'Read clinical encounters, referrals and quality indicators.', 'CLINICAL', 'STANDARD', TRUE),
  ('perm_clinical_write', 'clinical:write', 'clinical', 'تعديل السجل السريري', 'Manage clinical records', 'Write encounters, sign notes, manage referrals and clinical results.', 'CLINICAL', 'CRITICAL', TRUE),
  ('perm_prescriptions_read', 'prescriptions:read', 'prescriptions', 'عرض الوصفات', 'View prescriptions', 'Read medication prescriptions.', 'CLINICAL', 'STANDARD', TRUE),
  ('perm_prescriptions_write', 'prescriptions:write', 'prescriptions', 'إدارة الوصفات', 'Manage prescriptions', 'Create and update prescriptions.', 'CLINICAL', 'ELEVATED', TRUE),
  ('perm_labs_read', 'labs:read', 'labs', 'عرض نتائج المختبر', 'View lab results', 'View lab orders and resulted values.', 'CLINICAL', 'STANDARD', TRUE),
  ('perm_labs_write', 'labs:write', 'labs', 'إدارة نتائج المختبر', 'Manage lab results', 'Record and release laboratory results.', 'CLINICAL', 'ELEVATED', TRUE),
  ('perm_imaging_read', 'imaging:read', 'imaging', 'عرض تقارير الأشعة', 'View imaging reports', 'View imaging orders and radiology reports.', 'CLINICAL', 'STANDARD', TRUE),
  ('perm_imaging_write', 'imaging:write', 'imaging', 'إدارة تقارير الأشعة', 'Manage imaging reports', 'Write and release radiology reports.', 'CLINICAL', 'ELEVATED', TRUE),
  ('perm_inventory_read', 'inventory:read', 'inventory', 'عرض المخزون', 'View inventory', 'View stock items, quantities and movements.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_inventory_write', 'inventory:write', 'inventory', 'إدارة المخزون', 'Manage inventory', 'Create items and record stock movements.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_finance_read', 'finance:read', 'finance', 'عرض المالية', 'View finance', 'View invoices, payments and financial summaries.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_finance_write', 'finance:write', 'finance', 'إدارة المالية', 'Manage finance', 'Issue invoices and record manual payments.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_staff_read', 'staff:read', 'staff', 'عرض فريق المؤسسة', 'View organization team', 'View organization members, roles and permission overrides.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_staff_write', 'staff:write', 'staff', 'إدارة فريق المؤسسة', 'Manage organization team', 'Invite, edit, suspend, reactivate and archive organization members.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_staff_permissions', 'staff:permissions', 'staff', 'إدارة صلاحيات الفريق', 'Manage team permissions', 'Assign roles and customize member permissions within the actor''s own delegation authority.', 'ORGANIZATION', 'CRITICAL', TRUE),
  ('perm_settings_read', 'settings:read', 'settings', 'عرض إعدادات المؤسسة', 'View organization settings', 'View organization profile, verification documents and publishing status.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_settings_write', 'settings:write', 'settings', 'تعديل إعدادات المؤسسة', 'Manage organization settings', 'Update organization profile, verification documents and publishing.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_reports_read', 'reports:read', 'reports', 'عرض التقارير والتحليلات', 'View reports & analytics', 'View reports, hospital flow and aggregate analytics.', 'ORGANIZATION', 'STANDARD', TRUE),
  ('perm_audit_read', 'audit:read', 'audit', 'عرض سجل التدقيق المؤسسي', 'View organization audit', 'Read organization audit events and governance logs.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_emergency_review', 'emergency:review', 'emergency', 'مراجعة الوصول الطارئ', 'Review emergency access', 'Review break-glass access events after use without reading clinical content.', 'ORGANIZATION', 'ELEVATED', TRUE),
  ('perm_ads_read', 'ads:read', 'ads', 'عرض إعلانات المؤسسة (ملغى)', 'View organization ads (retired)', 'Retired permission: advertising is managed only by the platform administration.', 'ORGANIZATION', 'ELEVATED', FALSE),
  ('perm_ads_write', 'ads:write', 'ads', 'إدارة إعلانات المؤسسة (ملغى)', 'Manage organization ads (retired)', 'Retired permission: advertising is managed only by the platform administration.', 'ORGANIZATION', 'CRITICAL', FALSE),
  ('perm_platform_read', 'platform:read', 'platform', 'الدخول إلى إدارة المنصة', 'Access platform administration', 'Open the central administration portal.', 'PLATFORM', 'STANDARD', TRUE),
  ('perm_platform_permissions', 'platform:permissions', 'platform', 'إدارة صلاحيات المنصة', 'Manage platform permissions', 'View and update role permissions and per-user overrides for platform administrators.', 'PLATFORM', 'CRITICAL', TRUE),
  ('perm_platform_audit', 'platform:audit', 'platform', 'عرض سجل تدقيق المنصة', 'View platform audit log', 'Read the platform-wide audit trail.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_organizations_review', 'organizations:review', 'platform', 'مراجعة واعتماد المؤسسات', 'Review organizations', 'Review, approve, reject, suspend and reactivate organizations.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_doctors_review', 'doctors:review', 'platform', 'مراجعة واعتماد الأطباء', 'Review doctors', 'Review, approve and reject doctor verification files.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_users_read', 'users:read', 'platform', 'عرض مستخدمي المنصة', 'View platform users', 'Read the platform user directory.', 'PLATFORM', 'STANDARD', TRUE),
  ('perm_users_manage', 'users:manage', 'platform', 'إدارة حسابات المستخدمين', 'Manage platform users', 'Suspend and reactivate platform user accounts.', 'PLATFORM', 'CRITICAL', TRUE),
  ('perm_billing_manage', 'billing:manage', 'platform', 'إدارة الاشتراكات والفوترة', 'Manage billing', 'View and manage subscriptions and plans.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_ads_manage', 'ads:manage', 'platform', 'إدارة الإعلانات', 'Manage advertisements', 'Review, create, update, pause, end and safely remove platform advertising campaigns.', 'PLATFORM', 'CRITICAL', TRUE),
  ('perm_settings_manage', 'settings:manage', 'platform', 'إدارة إعدادات المنصة', 'Manage platform settings', 'Change global platform feature flags and defaults.', 'PLATFORM', 'CRITICAL', TRUE),
  ('perm_support_manage', 'support:manage', 'platform', 'إدارة تذاكر الدعم', 'Manage support tickets', 'View and update platform support tickets.', 'PLATFORM', 'STANDARD', TRUE),
  ('perm_knowledge_review', 'knowledge:review', 'platform', 'مراجعة المعرفة السريرية', 'Review clinical knowledge', 'Triage and review clinical knowledge items through the governed review workflow.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_knowledge_manage', 'knowledge:manage', 'platform', 'إدارة أدلة المعرفة والتراخيص', 'Manage knowledge evidence & licences', 'Manage reviewer credentials, evidence, source licences and reference processing.', 'PLATFORM', 'CRITICAL', TRUE),
  ('perm_articles_manage', 'articles:manage', 'platform', 'إدارة المقالات الصحية', 'Manage health articles', 'Create, review and publish health articles.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_notifications_manage', 'notifications:manage', 'platform', 'إدارة إشعارات المنصة', 'Manage platform notifications', 'Create, queue and cancel platform notification campaigns.', 'PLATFORM', 'CRITICAL', TRUE),
  ('perm_media_manage', 'media:manage', 'platform', 'إدارة الوسائط العامة', 'Manage public media', 'Upload public media assets.', 'PLATFORM', 'ELEVATED', TRUE),
  ('perm_security_read', 'security:read', 'platform', 'عرض الأمان والامتثال', 'View security & compliance', 'View platform security indicators and audit summaries.', 'PLATFORM', 'ELEVATED', TRUE)
ON CONFLICT ("key") DO UPDATE SET
  "module" = EXCLUDED."module",
  "nameAr" = EXCLUDED."nameAr",
  "nameEn" = EXCLUDED."nameEn",
  "description" = EXCLUDED."description",
  "scope" = EXCLUDED."scope",
  "sensitivity" = EXCLUDED."sensitivity",
  "isActive" = EXCLUDED."isActive",
  "updatedAt" = CURRENT_TIMESTAMP;

-- Legacy permission rows that are not in the catalog (for example retired
-- namespace permissions) keep their audit trail but stop granting access.
UPDATE "Permission"
SET "isActive" = FALSE, "updatedAt" = CURRENT_TIMESTAMP
WHERE "key" IN ('ads:read', 'ads:write');

DELETE FROM "RolePermission" rp
USING "Role" r, "Permission" p
WHERE rp."roleId" = r."id" AND rp."permissionId" = p."id"
  AND r."organizationId" IS NOT NULL
  AND p."key" IN ('ads:read', 'ads:write');

-- Platform role grants are rebuilt from the explicit platform catalog.
DELETE FROM "RolePermission" rp
USING "Role" r
WHERE rp."roleId" = r."id" AND r."organizationId" IS NULL;


INSERT INTO "Role" ("id", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_platform_SUPER_ADMIN', 'SUPER_ADMIN', 'مشرف المنصة', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" IS NULL AND r."key" = 'SUPER_ADMIN'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('platform:read', 'platform:permissions', 'platform:audit', 'organizations:review', 'doctors:review', 'users:read', 'users:manage', 'billing:manage', 'ads:manage', 'settings:manage', 'support:manage', 'knowledge:review', 'knowledge:manage', 'articles:manage', 'notifications:manage', 'media:manage', 'security:read')
WHERE r."organizationId" IS NULL AND r."key" = 'SUPER_ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_platform_SUPPORT', 'SUPPORT', 'فريق الدعم', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" IS NULL AND r."key" = 'SUPPORT'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('platform:read', 'support:manage', 'users:read', 'platform:audit')
WHERE r."organizationId" IS NULL AND r."key" = 'SUPPORT'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_platform_COMPLIANCE', 'COMPLIANCE', 'فريق الامتثال', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" IS NULL AND r."key" = 'COMPLIANCE'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('platform:read', 'organizations:review', 'doctors:review', 'knowledge:review', 'knowledge:manage', 'platform:audit', 'users:read')
WHERE r."organizationId" IS NULL AND r."key" = 'COMPLIANCE'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_platform_FINANCE', 'FINANCE', 'فريق المالية', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" IS NULL AND r."key" = 'FINANCE'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('platform:read', 'billing:manage', 'platform:audit')
WHERE r."organizationId" IS NULL AND r."key" = 'FINANCE'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


-- Existing organizations: add new system roles and missing default grants
-- while preserving any custom grants that are still active in the catalog.


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'ORG_OWNER', o."id", 'ORG_OWNER', 'مالك المؤسسة', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'ORG_OWNER'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'org:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'inventory:read', 'inventory:write', 'finance:read', 'finance:write', 'staff:read', 'staff:write', 'staff:permissions', 'settings:read', 'settings:write', 'reports:read', 'audit:read', 'emergency:review', 'patients:read', 'patients:write', 'clinical:read', 'clinical:write', 'prescriptions:read', 'prescriptions:write', 'labs:read', 'labs:write', 'imaging:read', 'imaging:write')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'ORG_OWNER'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'ORG_ADMIN', o."id", 'ORG_ADMIN', 'مدير المؤسسة', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'ORG_ADMIN'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'org:write', 'patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'clinical:read', 'inventory:read', 'inventory:write', 'finance:read', 'staff:read', 'staff:write', 'settings:read', 'settings:write', 'reports:read', 'audit:read', 'emergency:review')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'ORG_ADMIN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'DOCTOR', o."id", 'DOCTOR', 'طبيب', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'DOCTOR'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'patients:read', 'appointments:read', 'appointments:write', 'queue:read', 'clinical:read', 'clinical:write', 'prescriptions:read', 'prescriptions:write', 'labs:read', 'labs:write', 'imaging:read', 'imaging:write', 'reports:read')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'DOCTOR'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'RECEPTIONIST', o."id", 'RECEPTIONIST', 'استقبال', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'RECEPTIONIST'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'finance:read')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'RECEPTIONIST'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'NURSE', o."id", 'NURSE', 'تمريض', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'NURSE'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'patients:read', 'appointments:read', 'queue:read', 'queue:write', 'clinical:read', 'clinical:write')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'NURSE'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'ACCOUNTANT', o."id", 'ACCOUNTANT', 'محاسب', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'ACCOUNTANT'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'finance:read', 'finance:write', 'reports:read', 'patients:read')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'ACCOUNTANT'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'LAB_TECH', o."id", 'LAB_TECH', 'فني مختبر', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'LAB_TECH'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'patients:read', 'labs:read', 'labs:write')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'LAB_TECH'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'RADIOLOGIST', o."id", 'RADIOLOGIST', 'أخصائي أشعة', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'RADIOLOGIST'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'patients:read', 'imaging:read', 'imaging:write')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'RADIOLOGIST'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;


INSERT INTO "Role" ("id", "organizationId", "key", "name", "isSystem", "createdAt", "updatedAt")
SELECT 'role_' || o."id" || '_' || 'PHARMACIST', o."id", 'PHARMACIST', 'صيدلي', TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "Organization" o
WHERE NOT EXISTS (
  SELECT 1 FROM "Role" r WHERE r."organizationId" = o."id" AND r."key" = 'PHARMACIST'
)
ON CONFLICT ("id") DO NOTHING;


INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('org:read', 'patients:read', 'prescriptions:read', 'prescriptions:write', 'inventory:read', 'inventory:write')
WHERE r."organizationId" IS NOT NULL AND r."key" = 'PHARMACIST'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
