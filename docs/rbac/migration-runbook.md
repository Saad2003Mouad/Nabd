# دليل تشغيل هجرات RBAC وصور المقالات

> **الحالة المحدّثة (2027-01-01):** تم تطبيق الهجرتين على قاعدة البيانات الحية في `.env.local` عبر `npm run db:migrate` (`prisma migrate deploy`) بنجاح، وأصبح `prisma migrate status` يعرض **21 هجرة** و«Database schema is up to date!». لم تُشغَّل أي أوامر تدميرية (`reset`/`db push`/`migrate dev`).
>
> **نتائج التحقق بعد التطبيق:**
> - `Permission`: 47 إجمالاً / 45 نشطة.
> - منح `ads:read`/`ads:write` لأدوار المؤسسات: 0.
> - أدوار المنصة: `SUPER_ADMIN=17`، `SUPPORT=4`، `COMPLIANCE=7`، `FINANCE=3`.
> - العضويات: 6 `ACTIVE` (دون تغيير).

## 1. قواعد غير قابلة للتفاوض

- ❌ **ممنوع** `prisma migrate reset` أو `prisma db push` أو `prisma migrate dev` على قاعدة حية أو مشتركة.
- ✅ استخدم حصراً `prisma migrate deploy` عبر `npm run db:migrate` (يقرأ `.env.local` من جذر المستودع).
- ✅ الهجرتان **إضافيتان (additive)** ومكتوبتان بـ SQL آمن للبيانات: أعمدة جديدة قابلة للـ NULL/قيم افتراضية، جداول جديدة، وفهارس/قيود جديدة فقط.
- ✅ خذ نسخة احتياطية/Snapshot قبل التنفيذ إن كانت البيئة تحتوي بيانات حقيقية.
- ⚠️ إذا كانت قاعدة البيانات الحية تحتوي بيانات مستخدمين/مؤسسات فعلية، راجع القسم 4 (آثار الهجرة على البيانات القائمة) قبل التنفيذ.

## 2. محتوى الهجرتين

### `20261230120000_health_article_images_and_metadata`
- إضافة أعمدة تعريفية/وسائط لمقالات الصحة (صورة رئيسية، ALT، اعتماد/مصدر، بيانات وصفية) على جدول المقالات.
- لا تحذف ولا تعدّل بيانات موجودة؛ القيم الجديدة تبدأ فارغة/NULL.

### `20261230130000_rbac_permissions_staff_invites`
- تحديث كتالوج `Permission` (مفاتيح/أسماء/نطاقات/حساسية/`isActive`) وإلغاء صلاحيات إعلانات المؤسسة `ads:read` و`ads:write`.
- حذف منح `ads:read`/`ads:write` من أدوار المؤسسات فقط، وإعادة بناء منح أدوار المنصة من الكتالوج الصريح (مع إبقاء سجل التدقيق).
- إنشاء/تحديث أدوار المنصة النظامية (`SUPER_ADMIN`, `SUPPORT`, `COMPLIANCE`, `FINANCE`) بأدوار افتراضية محددة.
- إضافة جداول الاستثناءات (`MembershipPermissionOverride`, `UserPermission`) وأعمدة الدعوة على `Membership` (`invitedAt`, `inviteExpiresAt`, `invitedById`, `employeeCode`, ...) حسب تعريف الهجرة.
- إنشاء أدوار مؤسسية نظامية مفقودة إن لم تكن موجودة، دون حذف عضويات أو تغيير أدوار الأعضاء الحاليين.

## 3. خطوات التنفيذ

```powershell
# 1) تحقق من الحالة (يجب أن تظهر الهجرتان فقط غير المطبقتين)
cd packages/db
npx.cmd dotenv -e ../../.env.local -- prisma migrate status

# 2) تحقق من صحة المخطط محلياً
npm.cmd run db:validate

# 3) (موصى به) نسخة احتياطية/Snapshot من مشروع Supabase قبل التطبيق

# 4) طبّق الهجرات المعلّقة فقط (deploy لا يعيد تشغيل المطبقة)
cd ../..
npm.cmd run db:migrate

# 5) تحقق من التطبيق
cd packages/db
npx.cmd dotenv -e ../../.env.local -- prisma migrate status
```

## 4. التحقق بعد التطبيق (Read-only)

نفّذ استعلامات قراءة فقط للتأكد من سلامة البيانات:

```sql
-- يجب أن تكون 47 صفاً في الكتالوج، منها 45 isActive = true واثنتان ملغاتان
SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE "isActive") AS active FROM "Permission";

-- يجب ألا تبقى أي منحة ads:read/ads:write لأدوار المؤسسات
SELECT COUNT(*) FROM "RolePermission" rp
JOIN "Role" r ON r."id" = rp."roleId"
JOIN "Permission" p ON p."id" = rp."permissionId"
WHERE r."organizationId" IS NOT NULL AND p."key" IN ('ads:read', 'ads:write');

-- أدوار المنصة النظامية يجب أن تكون موجودة
SELECT key, name FROM "Role" WHERE "organizationId" IS NULL ORDER BY key;

-- توزيع صلاحيات أدوار المنصة
SELECT r.key, COUNT(*) AS grants
FROM "Role" r JOIN "RolePermission" rp ON rp."roleId" = r."id"
WHERE r."organizationId" IS NULL
GROUP BY r.key ORDER BY r.key;

-- لا تغيير في عضويات المؤسسات القائمة (للمقارنة مع عدد ما قبل الهجرة)
SELECT status, COUNT(*) FROM "Membership" GROUP BY status;
```

المتوقع لأدوار المنصة الافتراضية: `SUPER_ADMIN=17`، `SUPPORT=4`، `COMPLIANCE=7`، `FINANCE=3` (قابلة للتعديل لاحقاً من `/admin/permissions`).

> إذا كانت قاعدة البيانات تحتوي مستخدمين إداريين حاليين بدور `SUPPORT`/`COMPLIANCE`/`FINANCE`، فإن إعادة بناء منح أدوار المنصة في الهجرة تُسقط أي منح سابقة غير موجودة في الافتراضي الجديد — راجع الحالة قبل التطبيق (استعلام منح أدوار المنصة) وأعد منح ما يلزم عبر `/admin/permissions` بعد التطبيق.

## 5. التحقق من التطبيق (Runtime)

1. سجّل الدخول بحساب مشرف منصة لديه `platform:permissions` وافتح `/admin/permissions`؛ يجب أن تظهر مصفوفة الأدوار و17 صلاحية منصة.
2. افتح `/org/staff` بحساب مالك مؤسسة؛ يجب أن تظهر أدوار المؤسسة التسعة وقائمة الصلاحيات (بدون `ads:read/write`).
3. أنشئ دعوة لعضو جديد وتأكد من إنشاء `Membership` بحالة `INVITED` و`inviteExpiresAt` ~7 أيام وعدم تخزين الرمز الخام في قاعدة البيانات (تُخزَّن البصمة فقط).
4. افتح رابط `/staff-invite?token=...` بحساب البريد المدعو وأكمل القبول.
5. تأكد من أن `/org/ads` يعرض صفحة الإلغاء فقط ولا يتيح إنشاء إعلانات مؤسسية.

## 6. الخطة البديلة (Rollback)

- الهجرات إضافية، لذا لا يلزم حذف بيانات عند التراجع الوظيفي؛ يمكن تعطيل الميزات من الكود/الواجهة.
- لا تُجرِ `migrate resolve` أو تعديل جدول `_prisma_migrations` يدوياً إلا بعد مراجعة مسؤول قاعدة البيانات.
- إن فشل `migrate deploy` في منتصف هجرة (نادر في PostgreSQL لأنه transactional)، أبلغ مسؤول قاعدة البيانات واعتمد Snapshot/backup بدلاً من أوامر إعادة التعيين.
