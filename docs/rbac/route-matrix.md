# مصفوفة الصلاحيات للمسارات وواجهات API

> مستخرجة من الكود الفعلي بتاريخ 2026-12-31.  
> `requireOrg` / `requireAdmin` يحميان صفحات الويب من جهة الخادم (يرجعان 403 عند غياب الصلاحية). مسارات API تستخدم `getTenantContext(request, '<permission>')` أو `requirePlatformPermission(request, '<permission>')`.  
> بصمة `[*]` تعني أن المسار محمي بجلسة/دور عام (مثل `requireDoctor`) وتُفرض الملكية والنطاق داخل المعالج.

## 1. صفحات الويب

### 1.1 بوابة المؤسسة `/org`

| الصفحة | الحارس | الصلاحية |
| --- | --- | --- |
| `/org` | `requireOrg` | `org:read` |
| `/org/branches` | `requireOrg` | `org:read` |
| `/org/departments` | `requireOrg` | `org:read` |
| `/org/services` | `requireOrg` | `org:read` |
| `/org/affiliations` | `requireOrg` | `org:read` |
| `/org/availability` | `requireOrg` | `org:read` |
| `/org/appointments` | `requireOrg` | `appointments:read` |
| `/org/queue` | `requireOrg` | `queue:read` |
| `/org/patients` | `requireOrg` | `patients:read` |
| `/org/patients/[id]` | `requireOrg` | `patients:read` |
| `/org/labs` | `requireOrg` | `labs:read` |
| `/org/imaging` | `requireOrg` | `imaging:read` |
| `/org/referrals` | `requireOrg` | `clinical:read` |
| `/org/quality` | `requireOrg` | `clinical:read` |
| `/org/emergency-access` | `requireOrg` | `emergency:review` |
| `/org/inventory` | `requireOrg` | `inventory:read` |
| `/org/finance` | `requireOrg` | `finance:read` |
| `/org/staff` | `requireOrg` | `staff:read` |
| `/org/settings` | `requireOrg` | `settings:read` |
| `/org/verification` | `requireOrg` | `settings:read` |
| `/org/reports` | `requireOrg` | `reports:read` |
| `/org/flow` | `requireOrg` | `reports:read` |
| `/org/ads` | `requireOrg` | `org:read` — صفحة إعلانات المؤسسة **ملغاة** وتعرض توضيحاً فقط (`ORG_ADS_RETIRED`) |

### 1.2 بوابة الطبيب `/doctor`

جميع الصفحات تحت `requireDoctor` (تتحقق من وجود ملف طبيب للجلسة) وتُقيَّد البيانات داخل الصفحة بملكية الطبيب/ارتباطه بالمؤسسة:
`/doctor`, `/doctor/affiliations`, `/doctor/availability`, `/doctor/leaves`, `/doctor/schedule`, `/doctor/queue`, `/doctor/patients`, `/doctor/patients/[id]`, `/doctor/patients/[id]/clinical`, `/doctor/encounters`, `/doctor/emergency`, `/doctor/messages`, `/doctor/profile`, `/doctor/reference-library`, `/doctor/clinical`, `/doctor/clinical/calculators/[id]`.

### 1.3 بوابة المريض `/patient`

`requirePatient` لكل من: `/patient`, `/patient/appointments`, `/patient/book`, `/patient/consent`, `/patient/medications`, `/patient/messages`, `/patient/notifications`, `/patient/profile`, `/patient/records`, `/patient/referrals`, `/patient/timeline`, `/patient/waitlist`.

### 1.4 بوابة المنصة `/admin`

| الصفحة | الحارس | الصلاحية |
| --- | --- | --- |
| `/admin` | `requireAdmin` | `platform:read` |
| `/admin/permissions` | `requireAdmin` | `platform:permissions` |
| `/admin/audit` | `requireAdmin` | `platform:audit` |
| `/admin/organizations`, `/admin/verification` | `requireAdmin` | `organizations:review` (التحقق يقبل أيضاً `doctors:review`) |
| `/admin/doctors` | `requireAdmin` | `doctors:review` |
| `/admin/users` | `requireAdmin` | `users:read` |
| `/admin/subscriptions` | `requireAdmin` | `billing:manage` |
| `/admin/ads`, `/admin/ads/[id]` | `requireAdmin` | `ads:manage` |
| `/admin/articles` | `requireAdmin` | `articles:manage` |
| `/admin/notifications` | `requireAdmin` | `notifications:manage` |
| `/admin/knowledge` | `requireAdmin` | `knowledge:review` |
| `/admin/settings` | `requireAdmin` | `settings:manage` |
| `/admin/support` | `requireAdmin` | `support:manage` |
| `/admin/security` | `requireAdmin` | `security:read` |

## 2. واجهات API المحمية بصلاحيات صريحة

### 2.1 المؤسسة

| المسار | الطرق | الصلاحية |
| --- | --- | --- |
| `/api/v1/org/affiliations` | `GET` / `POST` | `org:read` / `org:write` |
| `/api/v1/org/affiliations/[id]/action` | `POST` | `org:write` |
| `/api/v1/org/affiliations/[id]/services` | `PUT` | `org:write` |
| `/api/v1/org/availability` | `GET` | `org:read` |
| `/api/v1/org/availability/[id]` | `PATCH` | `org:write` |
| `/api/v1/org/branches` | `POST` | `org:write` |
| `/api/v1/org/branches/[id]` | `PATCH` | `org:write` |
| `/api/v1/org/departments` | `GET` / `POST` | `org:read` / `org:write` |
| `/api/v1/org/departments/[id]` | `PATCH` | `org:write` |
| `/api/v1/org/services` | `POST` | `org:write` |
| `/api/v1/org/services/[id]` | `PATCH` | `org:write` |
| `/api/v1/org/doctors/search` | `GET` | `org:read` |
| `/api/v1/org/publish` | `PATCH` | `org:write` |
| `/api/v1/org/settings` | `PATCH` | `settings:write` |
| `/api/v1/org/staff` | `GET` / `POST` | `staff:read` / `staff:write` (+ `staff:permissions` عند تمرير استثناءات) |
| `/api/v1/org/staff/[id]` | `PATCH` | `staff:write` (و`staff:permissions` لـ `SET_ROLES`/`SET_OVERRIDES`) |
| `/api/v1/org/appointments/[id]` | `PATCH` | `appointments:write` |
| `/api/v1/org/labs/[id]` | `PATCH` | `labs:write` |
| `/api/v1/org/imaging/[id]` | `PATCH` | `imaging:write` |
| `/api/v1/org/inventory` | `GET` / `POST` | `inventory:read` / `inventory:write` |
| `/api/v1/org/inventory/[id]` | `PATCH` | `inventory:write` |
| `/api/v1/org/inventory/[id]/movements` | `POST` | `inventory:write` |
| `/api/v1/org/invoices` | `POST` | `finance:write` |
| `/api/v1/org/invoices/[id]/payments` | `POST` | `finance:write` |
| `/api/v1/org/invoices/[id]/pdf` | `GET` | `finance:read` |
| `/api/v1/org/quality-intelligence` | `GET` | `clinical:read` |
| `/api/v1/org/flow-intelligence` | `GET` | `reports:read` |

### 2.2 سريري / مرضى / أطباء / نظام

| المسار | الطرق | الصلاحية |
| --- | --- | --- |
| `/api/v1/referrals/[id]` | `PATCH` / `PUT` / `DELETE` | `clinical:write` |
| `/api/v1/admin/ads` | `GET` / `POST` | `ads:manage` |
| `/api/v1/admin/ads/[id]` | `PATCH` / `DELETE` | `ads:manage` |
| `/api/v1/admin/articles` | `POST` | `articles:manage` |
| `/api/v1/admin/articles/[id]` | `PATCH` / `DELETE` | `articles:manage` |
| `/api/v1/admin/doctors/[id]` | `PATCH` | `doctors:review` |
| `/api/v1/admin/knowledge/credentials` | `GET` / `POST` / `PATCH` | `knowledge:manage` |
| `/api/v1/admin/knowledge/evidence` | `GET` / `POST` / `PATCH` | `knowledge:manage` |
| `/api/v1/admin/knowledge/review` | `GET` / `POST` | `knowledge:review` |
| `/api/v1/admin/notification-campaigns` | `POST` | `notifications:manage` |
| `/api/v1/admin/notification-campaigns/[id]` | `PATCH` | `notifications:manage` |
| `/api/v1/admin/notification-campaigns/[id]/process` | `POST` | `notifications:manage` |
| `/api/v1/admin/organizations/[id]` | `PATCH` | `organizations:review` |
| `/api/v1/admin/users/[id]` | `PATCH` | `users:manage` |
| `/api/v1/admin/support/[id]` | `PATCH` | `support:manage` |
| `/api/v1/admin/settings` | `PATCH` | `settings:manage` |
| `/api/v1/admin/permissions` | `GET` | `platform:permissions` |
| `/api/v1/admin/permissions/roles/[key]` | `PATCH` | `platform:permissions` |
| `/api/v1/admin/permissions/users/[userId]` | `PUT` | `platform:permissions` |
| `/api/v1/staff-invites/accept` | `POST` | جلسة مستخدم + رمز دعوة صالح (rate limit fail-closed) |
| `/api/v1/public/*` | `GET`/`POST` | عامة عمداً (كتالوج، تسجيل/تقديم طلبات) مع rate limits على الكتابة/التسجيل؛ لا تعيد بيانات PHI |

> ملاحظة تدقيق: المسارات الإدارية والتنظيمية المذكورة أعلاه هي التي تستدعي صلاحية صريحة عبر `getTenantContext(..., '<key>')` أو `requirePlatformPermission`. بقية مسارات API (بوابة المريض `me/*`, `appointments/*`, `conversations/*`, `clinical/*`, `doctor/*`, الملفات والوسائط) محمية بجلسة + فحص ملكية/عضوية داخل المعالج، وهي خارج نطاق مصفوفة الصلاحيات المؤسسية/المنصة هذه. لم يُجرَ تدقيق أمني خارجي مستقل.
