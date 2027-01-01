# مراجعة الأمان والرصدية (Security & Observability Review)

> تاريخ المراجعة: 2026-12-31  
> نوع المراجعة: مراجعة كود ومخطط وإعدادات نشر **داخلية** — ليست اختبار اختراق خارجياً ولا شهادة امتثال.  
> لم تُجرَ اختبارات تحميل أو فحص بنية تحتية حية؛ ما لم يُذكر خلاف ذلك فالتوصيف يعتمد على قراءة الكود.

## 1. المصادقة والجلسات

| العنصر | الحالة المنفذة | الملف |
| --- | --- | --- |
| تخزين كلمات المرور | bcrypt بتكلفة 12 | `packages/auth/src/index.ts` |
| الجلسات | جلسات مخزنة بقاعدة البيانات + توقيع HMAC، كوكي `httpOnly` + `sameSite=lax` + `secure` في الإنتاج (`NABD_ENV`/`NODE_ENV=production`) | `packages/auth/src/index.ts` |
| MFA | TOTP عبر `UserMfaFactor` ومسارات `/api/v1/auth/mfa` | `services/api/src/app/api/v1/auth/mfa/route.ts` |
| نطاق الكوكي | اختياري عبر `NABD_COOKIE_DOMAIN` | `packages/auth/src/index.ts` |
| حماية CSRF | لا يوجد رمز CSRF مخصص؛ يعتمد على `SameSite=Lax` + طلبات JSON + فحص مصدر/جلسة. **توصية:** مراجعة التحقق من `Origin` لعمليات الكتابة الحساسة/الـ webhooks | — |

## 2. التصريح والعزل

- RBAC مفروض من الخادم على الصفحات (`requireOrg` / `requireAdmin` → 403 عبر `forbidden()`) وعلى مسارات API (`getTenantContext(request, '<permission>')` / `requirePlatformPermission`). التفاصيل في `docs/rbac/roles-and-permissions.md` و`docs/rbac/route-matrix.md`.
- عزل المستأجر: استعلامات المؤسسة مقيّدة بـ `organizationId` المستخرج من العضوية/الجلسة، وليس من مدخلات الطلب.
- الصلاحيات الملغاة (`ads:read/write`) لا تمنح وصولاً؛ وصلاحيات `ALLOW`/`DENY` تُحسب في الخادم مع أولوية `DENY`.
- **فجوة معروفة:** بعض مسارات API للبوابات (مرضى/أطباء/ملفات) تعتمد على فحص الجلسة والملكية داخل المعالج بدلاً من صلاحية RBAC صريحة؛ المصفوفة في `docs/rbac/route-matrix.md` توضح ذلك صراحة. يلزم تدقيق مسار بمسار قبل أي إطلاق سريري حقيقي.

## 3. تحديد المعدل (Rate Limiting)

- التنفيذ: `services/api/src/lib/distributed-rate-limit.ts` بثلاثة أوضاع حسب الإعداد: Upstash Redis REST → PostgreSQL (`RateLimitBucket` upsert ذري) → ذاكرة محلية محدودة (fallback).
- سياسة الفشل: `failPolicy: 'closed'` (503 عند تعذر المخزن الموزع) مستخدمة في: تسجيل الدخول، MFA، تسجيل المريض، الوصول الطارئ، تقديم طلبات الأطباء/المؤسسات العامة، وقبول دعوة الموظف.
- **ملاحظة نشر:** في بيئة بلا `UPSTASH_REDIS_REST_URL/TOKEN` يعمل الحد عبر PostgreSQL (وهو موزع)، وإن غاب `NABD_DATABASE_URL` يهبط إلى الذاكرة. المتغيرات الفعلية في `.env.local` المحلي تتضمن `NABD_DATABASE_URL`؛ لم تُختبر حماية حد المعدل تحت حمل موزع حقيقي.

## 4. ترويسات الأمان (Headers)

### تطبيق الويب (`apps/web/next.config.ts`)
- `poweredByHeader: false` (أُضيف).
- على كل المسارات: `X-Frame-Options: SAMEORIGIN`، `X-Content-Type-Options: nosniff`، `Referrer-Policy: strict-origin-when-cross-origin`، `Permissions-Policy` مقيّد للكاميرا/الميكروفون/الموقع، `Strict-Transport-Security: max-age=31536000; includeSubDomains` (أُضيف)، `Cross-Origin-Opener-Policy: same-origin`، `Cross-Origin-Resource-Policy: same-site`، `X-DNS-Prefetch-Control: off` (أُضيفت).
- **فجوة متبقية:** لا توجد سياسة CSP (`Content-Security-Policy`) مفروضة — إضافتها تتطلب جرداً كاملاً للسكربتات/الأنماط المضمّنة واتصالات API والوسائط، وتُترك كتوصية لمرحلة لاحقة مع اختبار متصفح فعلي.

### خدمة API (`services/api/next.config.ts`)
- `poweredByHeader: false`، و`X-Content-Type-Options: nosniff` + `Referrer-Policy: no-referrer` على `/api/*`.
- `Cache-Control: no-store` على جميع مسارات API الخاصة/السريرية/المصادقة، مع استثناءات صريحة فقط للكتالوج العام والوسائط العامة (`v1/public/doctors`, `v1/public/organizations`, `v1/public/media/*`).
- استجابات `ok()`/`fail()` تضيف `cache-control: no-store` و`x-request-id` لكل استجابة.

## 5. الرصدية والتسجيل (Observability)

- `services/api/src/lib/observability.ts`: `logStructured(level, event, meta)` يكتب JSON بسطر واحد، و`timingHeader` يحسب زمن التنفيذ.
- **تحسين منفذ:** `redactMeta` يحجب الآن تلقائياً المفاتيح الحساسة (كلمات المرور، الرموز، الكوكيز، مفاتيح API، الجلسات، OTP/MFA، البريد، الهاتف، الهوية، تاريخ الميلاد، التشخيص، الأدوية، الحساسية، نتائج المختبر...) ويعيد كتابة `[REDACTED]`، ويحدّ من عمق التداخل (4 مستويات) وحجم المصفوفات (50) وطول النصوص (2000 حرف)، ولا يسجل stack traces للأخطاء.
- اختبار الوحدة: `npm run test:observability` (`services/api/src/lib/observability.test.ts`).
- `handleError` يسجل `api.unhandled_error` بدون بيانات الطلب، ويعيد للعميل رسالة عامة `INTERNAL_ERROR` مع `requestId`.
- التدقيق: `writeAudit` مستخدم في 94 من 125 ملفات مسارات API (بما فيها جميع مسارات CRUD الإدارية/المؤسسية المضافة: أقسام، خدمات، مخزون، إعلانات، مقالات، إعدادات، صلاحيات، فريق). المسارات المتبقية تشمل قراءات GET ومسارات عامة/مصادقة.
- **فجوة متبقية:** لا يوجد تكامل تتبع موزع (OpenTelemetry) أو تنبيهات/لوحات خارجية؛ الاعتماد الحالي على سجلات المنصة (Vercel Logs). يوصى بربط السجلات بمجمع مركزي وتنبيه على `api.unhandled_error` و`RATE_LIMITED` المرتفع.

## 6. البيانات السريرية والذكاء الاصطناعي والتخزين

- مساعد AI: افتراضياً يمنع PHI ما لم يوجد `AiPhiConsent` صريح؛ راجع `docs/clinical/clinical-documentation-ai.md` واختبارات `npm run test:ai`.
- التخزين: تحقق من النوع/الحجم/المسار والترويسات واختبارات تفويض؛ المزود الفعلي يظل `disabled` في `.env.local` (`NABD_STORAGE_PROVIDER`)، لذا لم يُتحقق من رفع حي إلى Supabase Storage.
- الحسابات السريرية: fail-closed؛ لا حفظ نتائج في ملفات المرضى دون مراجعة/اعتماد بشري (0 إصدارات معتمدة حالياً).
- لا أسرار مضمّنة في الكود؛ القيم الحساسة في `.env.local` غير المتعقبة (تحقق `.gitignore` قبل الدفع — يُنصح بالتحقق من `git status`/`git diff --cached` دائماً).

## 7. أولويات التوصيات قبل الإنتاج السريري

1. ~~تطبيق الهجرتين المعلّقتين~~ — طُبّقتا على قاعدة البيانات الحية بتاريخ 2027-01-01 عبر `prisma migrate deploy` وتم التحقق (راجع `docs/rbac/migration-runbook.md`)؛ ما زال يلزم اختبار RBAC يدوي/تكاملي على بيئة staging.
2. إضافة CSP تدريجية (Report-Only أولاً) مع اختبار متصفح.
3. تدقيق شامل لمسارات البوابات التي تعتمد على فحص الملكية بدل صلاحيات صريحة.
4. ربط تسجيل API بمجمع سجلات مركزي مع تنبيهات، وإضافة تتبع طلبات عبر `x-request-id`.
5. اختبار اختراق خارجي ومراجعة امتثال خصوصية قبل أي بيانات مرضى حقيقية.
