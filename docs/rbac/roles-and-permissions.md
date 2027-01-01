# نظام الأدوار والصلاحيات (RBAC) في نبض

> آخر مراجعة للكود: 2026-12-31  
> المصدر الوحيد للحقيقة هو قاعدة البيانات وقت التشغيل (`Role`, `RolePermission`, `Permission`, `MembershipRole`, `MembershipPermissionOverride`, `UserPermission`) مع كتالوج مركزي في `packages/contracts/src/permissions.ts` ومحرك حساب نقي في `packages/auth/src/rbac.ts`.  
> **ملاحظة:** هذا المستند يصف ما هو منفّذ ومختبر في الكود. الهجرتان `20261230120000_health_article_images_and_metadata` و`20261230130000_rbac_permissions_staff_invites` طُبّقتا على قاعدة البيانات الحية بتاريخ 2027-01-01 عبر `prisma migrate deploy` وتم التحقق منهما (راجع `docs/rbac/migration-runbook.md`).

## 1. نطاقات الصلاحيات

| النطاق | العدد في الكتالوج | مفعّل | ملاحظات |
| --- | ---: | ---: | --- |
| `PLATFORM` | 17 | 17 | إدارة المنصة المركزية فقط (`platform:*`, `users:*`, `ads:manage`, `settings:manage`, `knowledge:*`, `articles:manage`, `notifications:manage`, `media:manage`, `security:read`, ...) |
| `ORGANIZATION` | 20 | 18 | هيكل المؤسسة والمواعيد والطابور والمخزون والمالية والفريق والإعدادات والتقارير والتدقيق والوصول الطارئ |
| `CLINICAL` | 10 | 10 | المرضى والسجل السريري والوصفات والمختبر والأشعة (تُمنح ضمن أدوار المؤسسة) |
| **الإجمالي** | **47** | **45** | صلاحيتا `ads:read` و`ads:write` **ملغاتان** (`isActive=false`) ولا تُمنحان لأي دور مؤسسي |

- `PLATFORM_PERMISSION_KEYS`: 17 صلاحية.
- `ORGANIZATION_PERMISSION_KEYS`: 28 صلاحية = 18 مؤسسية نشطة + 10 سريرية.
- الصلاحيات الملغاة تبقى في الكتالوج لأغراض التدقيق التاريخي فقط، ولا يحوّلها المحرك إلى وصول.
- الحساسية (`sensitivity`) ثلاث درجات: `STANDARD` / `ELEVATED` / `CRITICAL` (معلوماتية للواجهات والمراجعة، ولا تُستخدم كقاعدة تفويض بديلة).

## 2. الأدوار الافتراضية

### 2.1 أدوار المؤسسة (`SYSTEM_ORGANIZATION_ROLES`)

| الدور | الصلاحيات الافتراضية |
| --- | --- |
| `ORG_OWNER` | جميع صلاحيات المؤسسة النشطة (28) بما فيها `staff:permissions` |
| `ORG_ADMIN` | `org:read`, `org:write`, `patients:read`, `patients:write`, `appointments:read`, `appointments:write`, `queue:read`, `queue:write`, `clinical:read`, `inventory:read`, `inventory:write`, `finance:read`, `staff:read`, `staff:write`, `settings:read`, `settings:write`, `reports:read`, `audit:read`, `emergency:review` |
| `DOCTOR` | `org:read`, `patients:read`, `appointments:read`, `appointments:write`, `queue:read`, `clinical:read`, `clinical:write`, `prescriptions:read`, `prescriptions:write`, `labs:read`, `labs:write`, `imaging:read`, `imaging:write`, `reports:read` |
| `RECEPTIONIST` | `org:read`, `patients:read`, `patients:write`, `appointments:read`, `appointments:write`, `queue:read`, `queue:write`, `finance:read` |
| `NURSE` | `org:read`, `patients:read`, `appointments:read`, `queue:read`, `queue:write`, `clinical:read`, `clinical:write` |
| `ACCOUNTANT` | `org:read`, `finance:read`, `finance:write`, `reports:read`, `patients:read` |
| `LAB_TECH` | `org:read`, `patients:read`, `labs:read`, `labs:write` |
| `RADIOLOGIST` | `org:read`, `patients:read`, `imaging:read`, `imaging:write` |
| `PHARMACIST` | `org:read`, `patients:read`, `prescriptions:read`, `prescriptions:write`, `inventory:read`, `inventory:write` |

### 2.2 أدوار المنصة (`SYSTEM_PLATFORM_ROLES`)

| الدور | الصلاحيات الافتراضية |
| --- | --- |
| `SUPER_ADMIN` | جميع صلاحيات المنصة النشطة (17) |
| `SUPPORT` | `platform:read`, `support:manage`, `users:read`, `platform:audit` |
| `COMPLIANCE` | `platform:read`, `organizations:review`, `doctors:review`, `knowledge:review`, `knowledge:manage`, `platform:audit`, `users:read` |
| `FINANCE` | `platform:read`, `billing:manage`, `platform:audit` |

## 3. قواعد الحل والتطبيق

1. **الأساس من الأدوار:** تُجمع صلاحيات كل أدوار العضوية (أو دور مستخدم المنصة) النشطة والمطابقة للنطاق.
2. **الاستثناءات:** `ALLOW` يضيف صلاحية، و`DENY` يلغيها، و**`DENY` يتغلب على `ALLOW` دائماً** لنفس المفتاح (`computeEffectivePermissions`).
3. **الصلاحيات غير النشطة أو الخاطئة النطاق لا تُحسب:** استعلامات القراءة تستبعد `isActive=false` وتتحقق من `scope`.
4. **التفويض (Delegation ceiling):** `validateDelegatedPermissionChange` يفرض:
   - الممثّل يملك صلاحية الإدارة المطلوبة (`staff:permissions` أو `platform:permissions`).
   - لا يعدّل حساباً يحمل صلاحية لا يملكها (`TARGET_OUT_OF_SCOPE`).
   - كل صلاحية في المجموعة الناتجة يجب أن تكون ضمن `assignableKeys` (`UNKNOWN_PERMISSION`) وأن يملكها الممثّل نفسه (`ESCALATION_BLOCKED`).
   - تعيين `ORG_OWNER` أو إزالته متاح لمالك المؤسسة فقط.
   - لا يمكن تعديل أدوار/صلاحيات/حالة النفس (`SELF_ACTION_FORBIDDEN`)؛ يُسمح فقط بتحديث الملف التعريفي (المسمى/الرمز الوظيفي).
   - لا يمكن إزالة دور آخر مالك نشط (`LAST_OWNER`).
5. **حماية آخر مسؤول صلاحيات منصة:** عمليات تعديل أدوار المنصة أو استثناءات المستخدمين تمنع فقدان `platform:permissions` من جميع مسؤولي المنصة النشطين (`LAST_PERMISSION_ADMIN`) وتمنع نزع `platform:read`/`platform:permissions` من الذات.
6. **الدعوات:** تُخزَّن بصمة SHA-256 للرمز (`hashInviteToken`)، وصلاحية 7 أيام (`INVITE_TTL_MS`)، وتُستهلك مرة واحدة عند القبول (`staff-invites/accept`). إعادة الإصدار تلغي الرابط السابق. المستخدم النشط الموجود يُضاف كعضو `ACTIVE` مباشرة؛ غير الموجود يُنشأ بحالة `INVITED`.
7. **فرض الخادم قبل الواجهة:** الصفحات تستخدم `requireOrg` / `requireAdmin` / `requireDoctor` / `requirePatient` (تعيد 403 عبر `forbidden()`)، ومسارات API تستخدم `getTenantContext(request, '<permission>')` أو `requirePlatformPermission(request, '<permission>')`. إخفاء عناصر التنقل ليس حداً أمنياً.
8. **عزل المستأجر:** كل استعلامات المؤسسة تُقيَّد بـ `organizationId` من جلسة العضوية؛ استثناءات الصلاحيات مرتبطة بـ `Membership` داخل نفس المؤسسة.

## 4. واجهات الإدارة

- **صلاحيات المؤسسة / الفريق:** `/org/staff` (`staff:read`) + `components/portal/org-staff-manager.tsx`:
  - إضافة موظف أو إرسال دعوة (`staff:write`)، مع منح/منع استثناءات عند توفر `staff:permissions`.
  - تعديل الأدوار والاستثناءات، إيقاف مؤقت، إعادة تفعيل، أرشفة (`END`)، إعادة إرسال رابط الدعوة.
  - شاشة قبول الدعوة: `/staff-invite?token=...` → `POST /api/v1/staff-invites/accept`.
- **صلاحيات المنصة:** `/admin/permissions` (`platform:permissions`) + `components/portal/admin-permissions-console.tsx`:
  - تحرير صلاحيات أدوار المنصة (`PATCH /api/v1/admin/permissions/roles/[key]`).
  - تحرير استثناءات مستخدمي المنصة (`PUT /api/v1/admin/permissions/users/[userId]`).
  - كل تعديل يُسجَّل في سجل التدقيق (`writeAudit`) مع الحالة قبل/بعد.

## 5. واجهات API الخاصة بالصلاحيات والفريق

| المسار | الطرق | الصلاحية المطلوبة | ملاحظات |
| --- | --- | --- | --- |
| `/api/v1/org/staff` | `GET` / `POST` | `staff:read` / `staff:write` | `POST` مع استثناءات يتطلب أيضاً `staff:permissions` (يفرضه `validateOrgOverridesInput`) |
| `/api/v1/org/staff/[id]` | `PATCH` | `staff:write` أو `staff:permissions` حسب الإجراء | `SET_ROLES` و`SET_OVERRIDES` يتطلبان `staff:permissions`؛ بقية الإجراءات `staff:write` |
| `/api/v1/staff-invites/accept` | `POST` | جلسة مستخدم + رمز دعوة | محدود بمعدل fail-closed |
| `/api/v1/admin/permissions` | `GET` | `platform:permissions` | يعيد الكتالوج والأدوار والمستخدمين |
| `/api/v1/admin/permissions/roles/[key]` | `PATCH` | `platform:permissions` | تفويض + حماية آخر مسؤول |
| `/api/v1/admin/permissions/users/[userId]` | `PUT` | `platform:permissions` | استثناءات `ALLOW`/`DENY` فقط ضمن نطاق المنصة |

## 6. الاختبارات

- `npm run test:rbac` → `services/api/src/lib/rbac.test.ts` (8 اختبارات): تفرد وصلاحية مفاتيح الكتالوج، تطابق الأدوار الافتراضية مع الكتالوج، أولوية `DENY`، أنماط wildcard، رفض التصعيد، حدود التفويض، اكتشاف التعارض في الاستثناءات، ودوال الفروقات.
- الاختبارات وحدوية ولا تتصل بقاعدة البيانات؛ أي اختبار تكامل حي يحتاج تطبيق الهجرتين أولاً.
