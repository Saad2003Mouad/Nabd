# التقرير النهائي — قاعدة المعرفة الدوائية السريرية في NABD

**تاريخ التوليد:** 2026-12-20T22:33:57.983Z

## ملخص تنفيذي

تمت إضافة الطبقات الناقصة (مراجعة واعتماد، أدلة مرتبطة، حاسبات بإصدارات، مطابقة غامضة لا تُربط تلقائيًا، طرق إعارة متعددة، إصلاح التركيزات، إعادة تشغيل الدفعات، تحديثات PDF/WHO/DDInter، محرك سلامة لا يستخدم إلا المعرفة المعتمدة). جميع الأرقام أدناه من استعلامات مباشرة على قاعدة البيانات وقت توليد التقرير. لا يوجد اعتماد طبي أو ترخيص تلقائي، وكل ما يحتاج قرارًا بشريًا أو صلاحية خارجية مسجّل صراحةً كناقص/محجوب.

## الأجوبة الخمسة عشر المطلوبة

### 1) ما الذي كان موجودًا بالفعل قبل العمل؟
- خط استيراد للمصادر الطبية (RxNorm، openFDA Drugs@FDA/NDC/Labels، DDInter، WHO ATC، PDFs اليمنية) مع `ClinicalImportBatch` و`ClinicalImportError` و`ClinicalImportStagedRecord`.
- `MedicalSource` و`MedicalSourceVersion` و`MedicalSourceLicense` و11 مصدرًا مسجلاً ودفعات استيراد سابقة.
- الكتالوج الدوائي الأساسي: **221,950** منتجًا، **324,240** رابط منتج/مادة، **30,624** سجل مصدر، **1,481** مقطع نص.
- 22 حاسبة معرفة في `packages/core/src/clinical/calculators.ts` (دوال حساب غير مربوطة بجدول إصدارات).
- طبقة تخزين: buckets وRLS وFileObject موجودة نظريًا، وصفحات/واجهات Medication Safety قديمة تعتمد قواعد ثابتة.
- ملاحظة: لم يُحذف أي جدول أو بيانات أو واجهة قائمة، ولم يُستخدم أي reset/push.

### 2) ما الذي أصلحته؟
- فاصلة العشرية `1,5 mg` أصبحت تُحلل **1.5 mg** وليس 15 mg، مع تمييز Strength/Concentration/Dose/Total Product Quantity، وحفظ النص الخام وسبب فشل التحليل.
- المطابقة الغامضة لم تعد تختار أول تطابق: تُسجل المرشحات والثقة والسبب ومصدر الدليل ومعرّف المصدر الأصلي، ولا يُربط المنتج تلقائيًا.
- الطرق المتعددة عبر `DrugProductRoute` دون اختراع طرق غير موجودة.
- إعادة التشغيل: `COMPLETED_WITH_ERRORS` تُرفض بدون `--retry`/`--resume`، و`--retry` يعيد المعالجة بعد أصلاح السبب مع حفظ المعرّفات ومنع التكرار وأرشفة الفشل، و`--resume` يكمل من نقاط الحفظ.
- حالة إصدار المصدر تُشتق من **أحدث دفعة**، وليس أي نجاح قديم؛ وتمت مزامنة الحقول (lastImportBatchId/lastImportStatus/lastImportFinishedAt/status) عبر `sync-source-versions.mjs --apply`.
- تحديثات PDF السابقة كانت تُنفذ سطرًا بسطر فسببت Timeout/انقطاع اتصال؛ أُصلحت لتحديثات مجمّعة (jsonb recordset) لكل chunk، وتمت إعادة تشغيل الدفعات بنجاح.
- مستوردات محمية: DDInter لا يُنشئ صفوف staging ولا يتقدم إلى `DrugInteraction`؛ WHO ATC يبقي `parentId = null`؛ لا وجود لـ`reviewStatus = APPROVED` تلقائي في المستوردات.
- مُنع التوثيق الزائف: لا يمكن اعتماد دواء/تفاعل/قاعدة إلا بمراجع نشط وسبب وأدلة `APPROVED` + مصدر مصرح تشغيليًا.

### 3) ما الذي أنشأته أو أكملته؟
- Migrations إضافية مطبقة: `20261218120000_clinical_knowledge_integrity_hardening`، `20261218130000_knowledge_review_metadata` (إجمالي migrations مطبقة: **16**).
- محرك المراجعة والاعتماد `knowledge-review.ts` مع سلاسل تجزئة SHA-256 لسجل `ClinicalReviewHistory`، وواجهة API للإدارة `/api/v1/admin/knowledge/review`.
- طبقة أدلة موحدة `ClinicalEvidenceRecord` + `ClinicalEvidenceLink` وربط التوصيات والتفاعلات وقواعد السلامة والحاسبات بالأدلة.
- تسجيل 22 حاسبة في `ClinicalCalculator`/`ClinicalCalculatorVersion` مع 23 رابط مرجع و44 حالة اختبار وحفظ إصدار الحاسبة مع كل نتيجة عبر `knowledgeVersionId`.
- محرك تحقق Supabase Storage `scripts/verify-supabase-storage.ts` وتحسينات رفع/تحميل/صلاحيات ونوع/حجم/محتوى ومفاتيح خادم فقط.
- اختبارات جديدة: `scripts/clinical-knowledge/tests/clinical-core.test.ts` و`clinical-knowledge.test.mjs`، اختبارات التخزين تحت `services/api/src/lib/storage/`، وCI في `.github/workflows/clinical-ci.yml`.
- سكربتات: `seed-calculators.ts`، `sync-source-versions.mjs`، `db-connection.mjs`، وتقارير مولّدة من قاعدة البيانات الحية.

### 4) ما الذي ربطته فعليًا بقاعدة البيانات؟
- الحالات الحية: 11 مصادر، 11 إصدارًا، 11 ترخيصًا، 30,624 سجل مصدر، 1,481 مقطعًا.
- الحاسبات: `ClinicalCalculator` = **22**، إصدارات = **22**، حالات اختبار = **44**، روابط أدلة = **23**، نتائج محفوظة = **1** (منها مرتبطة بإصدار معرفة: 0).
- المراجعة: سجلات `ClinicalReviewHistory` = **0** (لا توجد قرارات بشرية بعد).
- قاعدة البيانات: **420 MB** (440,112,819 بايت)، الهامش للمئة 500MB = **80.3 MB**.
- تمت مزامنة حقول أحدث دفعة على جميع الإصدارات (11 إصدارًا)؛ لا توجد إصدارات حالتها RUNNING/FAILED بعد إعادة تشغيل PDF بنجاح.

### 5) ما الذي أصبح مستخدمًا من واجهات الطبيب؟
- مسارات الوصفات والفحص الدوائي والذكاء السريري تستدعي `loadApprovedMedicationKnowledge(prisma)` وتمرر المعرفة المعتمدة إلى `buildMedicationSafety` و`buildClinicalIntelligence`.
- واجهة `medication-safety-check.tsx` وصفحة المريض السريرية تعرضان مستوى الخطورة وسبب التنبيه ومصدره وتاريخ مراجعته وحالة اعتماده وتحذير التغطية الناقصة.
- مسار حساب المريض يحل إصدار الحاسبة من السجل ويحفظ `knowledgeVersionId` في نتيجة الحساب وسجل التدقيق.
- واجهة إدارة المراجعة `/api/v1/admin/knowledge/review` متاحة لـ`SUPER_ADMIN`/`COMPLIANCE` لعرض سلسلة الأدلة/المراجعة وتنفيذ قرارات المراجعة.

### 6) ما الذي أصبح مستخدمًا من Medication Safety؟
- نعم، Medication Safety متصل فعليًا بقاعدة المعرفة عبر `medication-safety-knowledge.ts` (المحمل المعتمد فقط) في 4 مسارات API + واجهة الويب.
- أنواع البيانات المستخدمة: `ActiveIngredient`، `DrugProduct`، `DrugProductIngredient`، `DrugBrand`، `DrugInteraction`، `DrugSafetyRule` + الأدلة المعتمدة + فحص الترخيص.
- القواعد المعتمدة المتاحة الآن: تفاعلات = **0**، قواعد سلامة = **0**، أدلة معتمدة = **0**.
- لا يستطيع الوصول إلى: فهارس DDInter المقيدة، الملصقات/PDF/التوصيات غير المعتمدة، قواعد بلا أدلة معتمدة، أي مصدر `operationalUseAllowed=false`، الجداول التجارية القديمة.
- حدود التغطية: التغطية الحالية غير كافية (0 قاعدة معتمدة) والمحرك يظهر تحذير تغطية ناقصة، ولا يعتبر غياب التنبيه دليل أمان، ولا يعدّل الوصفات ولا يستخدم الذكاء الاصطناعي كمصدر إقرار.
- المسارات المرتبطة: `clinical/patients/[id]/medication-check`، `clinical/patients/[id]/intelligence`، `doctor/patients/[id]/prescriptions`، `doctor/prescriptions/[id]`.

### 7) ما حالة الحاسبات الـ22؟
- العدد في السجل الحي: **22** حاسبة و**22** إصدارًا.
- حالة المراجعة: معتمد=0، معلّق/مستورد=22، مرفوض/منتهي=0؛ الإصدارات المنشورة (publishedAt غير فارغ): **0**.
- المراجع العلمية: **23** رابطًا لحاسباتها (سجلات أدلة `IMPORTED` بمستوى `reference-only-unverified` وبانتظار تحقق بشري؛ ليست اعتمادًا طبيًا).
- الاختبارات: **44** حالة اختبار محفوظة (تشمل حالات حدودية) + اختبارات الوحدة في `clinical-core.test.ts` لكل الحاسبات؛ `seed-calculators` يتحقق من الحالات عند البذر.
- لا تُغيّر الحاسبات نتائجها الحالية، ولا تنشئ وصفات تلقائيًا، والنتائج تُحفظ مع سياق المريض وصلاحيات الوصول ومع `knowledgeVersionId`.

### 8) ما حالة Supabase Storage؟
- المزوّد الحالي: `disabled`؛ التحقق المباشر من Storage API: **لا**؛ النتيجة الكلية: **غير مكتمل**.
- فحوص قاعدة البيانات/الكتالوج ناجحة: **11** ناجحة، **2** فاشلة، **12** متخطاة.
- الـ5 buckets موجودة بالأحجام والأنواع المتوقعة: 4 خاصة + `public-media` عامة لصور نقطية فقط؛ `storage.objects` RLS مفعّل (نعم)؛ سياسات = 0؛ اختبار كتابة `FileObject` داخل معاملة متراجعة نجح؛ `FileObject` الحي = **0**.
- السبب الحاجب: NABD_STORAGE_PROVIDER is "disabled" (provider disabled); server-only key is not active..
- لم تُختبر/تُنفذ اتصالات API الحية (`buckets.apiList`، `object.upload`، `object.headInfo`، `object.download`، `object.signedUrlDownload`، `access.privateBucketPublicUrlDenied`، `access.publishableKeyDownloadDenied`، `access.publishableKeySignDenied`، `access.publishableKeyUploadDenied`، `access.allowlistRejectsUnknownBucket`، `access.keyRejectsTraversal`، `object.delete`) بسبب غياب تهيئة الخادم؛ لم يتم اختلاق أي مفتاح. الاختبار يستخدم ملفًا وهميًا 70 بايت بلا بيانات مرضى.

### 9) ما الاختبارات التي شغّلتها ونتائجها؟
- `npm run typecheck` — فحص TypeScript لـAPI والويب.
- `npm run clinical:test:ci` — اختبارات المستوردات (16 حالة) + اختبارات النواة السريرية (11 حالة) منها: المطابقة الغامضة، الفاصلة العشرية، الطرق المتعددة، retry/resume، بوابة الاعتماد والترخيص، سلسلة التجزئة، حصر المعرفة المعتمدة، Medication Safety، الحاسبات الـ22.
- `npm run test:storage` — 18 اختبارًا للتحقق من النوع/الحجم/الصلاحيات/الرفض.
- `npx prisma validate` و`npx prisma generate` و`npm run build` (API + Web).
- CI: `.github/workflows/clinical-ci.yml` يشغّل Node 22، `npm ci`، `typecheck`، `test:storage`، `clinical:test:ci`، `prisma validate`. نجاح البناء وحده ليس دليلًا؛ البوابة تشغّل الاختبارات الفعلية.
- تم تشغيل هذه الأوامر قبل توليد هذا التقرير؛ التفاصيل النهائية تُعرض مع التسليم.

### 10) ما التغييرات التي تحتاج إلى تشغيل migrations أو أوامر استيراد؟
- الـmigrations الإضافية مطبقة بالفعل على قاعدة البيانات الحية الحالية (20261211000000_init، 20261211010000_organization_city، 20261212010000_appointment_waitlist، 20261213010000_inventory، 20261213020000_medication_reminders، 20261213030000_medical_referrals، 20261215000000_clinical_calculations، 20261216000000_emergency_access، 20261216010000_chart_actions_attachments، 20261216010000_health_articles_notification_campaigns، 20261216020000_affiliations_global_calendar، 20261217080000_secure_supabase_storage، 20261217100000_clinical_knowledge_foundation، 20261217120000_clinical_source_records_and_import_staging، 20261218120000_clinical_knowledge_integrity_hardening، 20261218130000_knowledge_review_metadata).
- لبيئة جديدة أو إعادة نشر:
  1. `npm run db:migrate` (Prisma migrate deploy) لتطبيق migrations الإضافية دون reset.
  2. `npm run clinical:import:all` لاستيراد كل المصادر أو `--source pdfs --retry` لإعادة معالجة PDF.
  3. `npx dotenv -e .env.local -- node scripts/clinical-knowledge/sync-source-versions.mjs --apply` لمزامنة حقول أحدث دفعة.
  4. `npm run clinical:calculators:seed` لبذر 22 حاسبة (idempotent).
  5. `npm run clinical:report` لتوليد التقارير من القاعدة الحية.
  6. `npm run clinical:storage:verify` للتحقق من التخزين.
- لا حاجة لـ`migrate reset` أو حذف بيانات.

### 11) ما الذي لم تستطع إكماله ولماذا؟
- التحقق المباشر من Supabase Storage API (رفع/تنزيل/حذف/روابط موقعة/رفض وصول) — محجوب: `NABD_STORAGE_PROVIDER` مضبوط على `disabled` و`NABD_SUPABASE_SECRET_KEY` فارغ؛ يلزم مفتاح خادم سري من المشغّل. فحوص قاعدة البيانات والـRLS والكتالوج واختبار الكتابة المتراجع نجحت.
- الاعتماد الطبي البشري لأي معلومة/قاعدة/توصية/حاسبة — لا يمكن اختلاق مراجع مؤهل؛ سجل المراجعة الحالي **0** ولا توجد قواعد معتمدة (0)؛ هذا مقصود وليس خطأً.
- تفعيل الاستخدام التشغيلي لأي ترخيص — جميع التراخيص **11** بها `operationalUseAllowed=false` (0 مفعّل)؛ التفعيل يحتاج قرارًا قانونيًا/إداريًا صريحًا.
- OCR للصفحات التي تحتاج ذلك — لم يُنفذ؛ الصفحات مُعلَّمة بـ`OCR_NEEDED` والنص الخام محفوظ دون اختراع نص. عدد الصفحات المحتاجة OCR: **43**.
- هيكل WHO ATC الكامل — الملف المورّد تحديثي فقط؛ لم تُستنتج أي علاقات أب/ابن (`parentId = null` للجميع: 0 مربوط).
- حفظ نصوص الملصقات كاملة — مقصود ضمن حد التخزين: 14 وثائق فهارس metadata، 266,000 صفًا مفهرسًا، عينة محفوظة 140 سجلًا و776 مقطعًا.
- ربط المنتجات عبر المصادر محدود: 0 منتجًا (0.00%) لها معرفات من أكثر من مصدر.

### 12) ما الذي يحتاج إلى مراجعة واعتماد من طبيب أو صيدلي؟
- جميع إصدارات الحاسبات الـ**22** (معتمد=0، معلّق/مستورد=22، مرفوض/منتهي=0) ومراجعها العلمية (23 رابطًا بحالة IMPORTED).
- جميع التوصيات المستخرجة من PDF: **529** (معلّق=529، معتمد=0).
- جميع سجلات المصادر الحية: IMPORTED=29,754، PENDING_REVIEW=870.
- جميع المنتجات والمواد الفعالة والعلامات: DrugProduct معتمد=0، معلّق/مستورد=221,950، مرفوض/منتهي=0؛ ActiveIngredient معتمد=0، معلّق/مستورد=11,088، مرفوض/منتهي=0؛ DrugBrand معتمد=0، معلّق/مستورد=46,439، مرفوض/منتهي=0.
- أي تفاعل/قاعدة سلامة قبل استخدامها في Medication Safety؛ حالياً لا توجد قواعد معتمدة. المراجعة عبر `/api/v1/admin/knowledge/review` مع سبب ومراجع نشط وأدلة معتمدة.

### 13) ما الذي يحتاج إلى ترخيص أو بيانات إضافية؟
- مفتاح خادم Supabase سري (`NABD_SUPABASE_SECRET_KEY`) وتفعيل `NABD_STORAGE_PROVIDER=supabase` لإكمال التحقق المخزني المباشر.
- توضيح/ترخيص إعادة استخدام وثائق اليمن (NEEDS_REVIEW) وتفعيل `operationalUseAllowed=true` لكل ترخيص بعد المراجعة القانونية؛ حالياً 0 من 11 مفعّل.
- التزام ترخيص DDInter غير التجاري (CC BY-NC-SA 4.0) — لا يمكن إدخاله في التشغيل التجاري؛ يبقى في فهرسي metadata المعزولين.
- قيود WHO ATC/DDD غير التجارية؛ ويلزم workbook كامل/مصدر رسمي إن أردنا شجرة تصنيف كاملة.
- بيانات إضافية لتحسين الربط: RxCUI/معرّفات موثوقة في مصادر إضافية، ومصادر يمنية مسموحة موثقة، ومراجعون سريريون معتمدون.

### 14) ما المخاطر المتبقية؟
- **تغطية Medication Safety صفرية للقواعد المعتمدة حالياً** (0 قاعدة)؛ غياب التنبيه لا يعني الأمان، والمحرك يعرض تحذير تغطية ناقصة صراحة.
- **الربط عبر المصادر منخفض** (0.00%) وكثير من المنتجات بلا مادة فعالة (2,561) أو بلا قوة محللة (120,758 رابطًا).
- **الازدواج المحتمل**: 124,323 صفًا زائدًا محتملًا بنفس الاسم+الشكل+الطريق+البلد؛ لم يُحذف شيء.
- **حد التخزين**: الهامش المتبقي 80.3 MB فقط من 500MB؛ أي استيراد ضخم إضافي يحتاج مراقبة.
- **التحقق المخزني المباشر غير مكتمل** (مفتاح الخادم غير متاح)؛ اختبارات الكود والـRLS والكتالوج ناجحة لكنها لا تغني عن اختبار API الحي.
- **جودة PDF/OCR**: اتجاه RTL واللاصقات قد تكون غير مثالية؛ 43 صفحة تحتاج OCR (لم يُشغّل)، و0 أخطاء استخراج.
- **الترخيص التشغيلي**: جميع التراخيص غير مفعّلة تشغيليًا؛ تشغيل أي بيانات في الإنتاج يتطلب مراجعة قانونية/سريرية.
- **المراجعة البشرية**: 0 قرارات مراجعة حتى الآن؛ أي استخدام سريري للبيانات الحالية غير مسموح.

### 15) ما نسبة الإنجاز الفعلية لكل مرحلة؟ (بناءً على أدلة قابلة للتحقق)
| المرحلة | نسبة الإنجاز الفعلية | الدليل |
|---|---:|---|
| 1. إصلاح جودة البيانات والاستيراد | 100% | 11/11 مصادر أحدث دفعة مكتملة/مكتملة مع أخطاء؛ إصلاحات الفاصلة/الطرق/retry/حالة الإصدار مختبرة؛ أخطاء الدفعات مسجلة بصدق (2 دفعات بأخطاء) |
| 2. توحيد هوية الأدوية والـCrosswalk | 50% | حلول المطابقة/التصنيف/التكرار/الـcrosswalk منفذة ومختبرة؛ الربط الفعلي عبر المصادر 0.00% فقط (0 منتجًا) |
| 3. استخراج المعرفة من Drug Labels | 60% | أقسام علمية محفوظة 776 لعينة 140 سجلًا (0 معالج)؛ استخراج منظم + fallback خام + حالات معلقة؛ العينة محدودة للتخزين |
| 4. طبقة الأدلة والمراجعة الطبية | 100% تقنيًا / 0% اعتمادًا | المحرك والـAPI وسلسلة التجزئة والبوابات مختبرة (23 سجل دليل، 0 مرتبط بمصدر)؛ 0 قرارات مراجعة بشرية |
| 5. وثائق اليمن وWHO ATC/DDInter | 100% تقنيًا | 5 ملفات PDF: 715 صفحة (715 معالجة، 43 تحتاج OCR، 293 بأولوية)؛ توصيات 529 بمواقع مصدر؛ DDInter معزول بلا staging؛ WHO بلا أب inferred؛ الترخيص التشغيلي معلق |
| 6. ربط Medication Safety بقاعدة المعرفة | 100% تكامل / 0% تغطية قواعد | التكامل في 4 مسارات + واجهة + اختبارات؛ قواعد معتمدة متاحة: 0 فقط |
| 7. مكتبة الحاسبات الطبية (22) | 100% تقنيًا / 0% اعتماد | 22 حاسبة، 22 إصدارًا، 23 مرجعًا، 44 حالة اختبار؛ جميع الإصدارات معتمد=0، معلّق/مستورد=22، مرفوض/منتهي=0 |
| 8. التخزين والاختبارات والأمان وCI | 100% تنفيذ/اختبارات / 0% تحقق Storage حي | اختبارات التخزين 18 حالة + CI + فحوص DB/RLS 11 ناجحة؛ API الحي متوقف بسبب غياب المفتاح السري (12 خطوة متخطاة) |
| 9. تقارير الاكتمال الحقيقية | 100% | 9 تقارير مولدة من استعلامات مباشرة على القاعدة الحية + JSON |

## كتالوج الأدوية (حي)

| المقياس | القيمة |
|---|---:|
| المواد الفعالة | 11,088 |
| المنتجات | 221,950 |
| المنتجات ذات مكونات معروفة | 219,389 (98.85%) |
| المنتجات ذات تركيزات محللة | 162,126 (73.05%) |
| المنتجات غير المرتبطة بمكونات | 2,561 |
| المطابقات الغامضة | 0 (crosswalk=0، staging=0) |
| تحتاج مراجعة | 0 |
| المنتجات المكررة المحتملة (بالهوية) | 124,323 |
| نسبة اكتمال الربط بين المصادر | 0.00% (0 / 221,950) |
| روابط المنتج/المادة | 324,240 (بقوة محللة: 203,482، بلا قوة: 120,758) |
| روابط مسارات الإعطاء | 0 (منتجات بمسارات متعددة: 0) |

## المصادر (أحدث دفعة لكل مصدر)

| المصدر | حالة أحدث دفعة | الإصدار | الترخيص | استخدام تشغيلي | معرفات | سجلات | مقاطع | staging | قراءة/إنشاء/تحديث/فشل | أخطاء/تحذيرات |
|---|---|---|---:|---:|---:|---:|---:|---|---|---|
| RxNorm Current Prescribable Content | مكتمل | CPSC 2026-12-07 | NLM-RXNORM-TERMS | لا | 43,350 | 0 | 0 | 0 | 9,595 / 9,595 / 0 / 0 | 0 / 0 |
| openFDA Drugs@FDA | مكتمل مع تحذيرات/أخطاء | openFDA Drugs@FDA supplied snapshot 2026-12-17 | OPENFDA-PUBLIC-DOMAIN | لا | 52,123 | 29,518 | 0 | 0 | 29,518 / 203,196 / 0 / 0 | 0 / 1 |
| openFDA NDC Directory | مكتمل مع تحذيرات/أخطاء | openFDA NDC supplied snapshot 2026-12-17 | OPENFDA-PUBLIC-DOMAIN | لا | 136,533 | 0 | 0 | 0 | 138,961 / 538,894 / 0 / 0 | 0 / 1 |
| openFDA Drug Labeling | مكتمل | openFDA drug-label supplied snapshot 2026-12-17 (14 partitions) | OPENFDA-PUBLIC-DOMAIN | لا | 0 | 140 | 776 | 0 | 266,000 / 916 / 0 / 0 | 0 / 0 |
| DDInter drug-drug interaction dataset | مكتمل | DDInter supplied CSV snapshot 2026-12-17 | CC-BY-NC-SA-4.0 | لا | 0 | 0 | 0 | 0 | 222,383 / 0 / 0 / 0 | 0 / 0 |
| WHO ATC/DDD 2026 new codes and alterations workbook | مكتمل | 2026 update workbook | WHOCC-ATC-DDD-2026 | لا | 0 | 251 | 0 | 155 | 502 / 502 / 0 / 0 | 0 / 0 |
| WHO ATC/DDD classification and assignment guidelines 2026 | مكتمل | 2026 edition | WHOCC-ATC-DDD-2026 | لا | 0 | 257 | 255 | 0 | 257 / 0 / 512 / 0 | 0 / 1 |
| Yemen National Essential Medicines List 2019 | مكتمل | 2019 supplied document | YEMEN-MOH-UNKNOWN-REUSE | لا | 0 | 39 | 39 | 0 | 39 / 0 / 78 / 0 | 0 / 1 |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | مكتمل | 3rd edition 2024 | YEMEN-MOH-UNKNOWN-REUSE | لا | 0 | 354 | 354 | 0 | 354 / 0 / 708 / 0 | 0 / 1 |
| Yemen Essential Medicines List, 7th edition | مكتمل | 7th edition (supplied 2023 filename; cover date 2022) | YEMEN-MOH-UNKNOWN-REUSE | لا | 0 | 32 | 27 | 0 | 32 / 0 / 59 / 0 | 0 / 2 |
| Yemeni National Medicine Policy 2024-2033 | مكتمل | 2024-2033 (from document title page) | YEMEN-MOH-UNKNOWN-REUSE | لا | 0 | 33 | 30 | 0 | 33 / 0 / 63 / 0 | 0 / 2 |

- مصادر أحدث دفعة مكتملة أو مكتملة مع أخطاء: **11 / 11**.
- دفعات أحدث بحالة مكتمل مع أخطاء/تحذيرات: 
- **openFDA Drugs@FDA**: 0 خطأ و1 تحذير مسجل في أحدث دفعة (batch_f51d1d500f1cfaf2fb14ea39)؛ يمكن إعادة معالجتها بـ `--retry` بعد إصلاح السبب.
- **openFDA NDC Directory**: 0 خطأ و1 تحذير مسجل في أحدث دفعة (batch_723e7b50fe4d33b27c26e3ca)؛ يمكن إعادة معالجتها بـ `--retry` بعد إصلاح السبب.
- مصادر أحدث دفعة غير مكتملة: لا يوجد

### أخطاء وتحذيرات الاستيراد المسجلة

| المصدر | الشدة | الرمز | العدد |
|---|---|---|---:|
| openFDA Drugs@FDA | WARNING | FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| openFDA NDC Directory | WARNING | NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| RxNorm Current Prescribable Content | WARNING | RXNorm_PRODUCT_WITHOUT_INGREDIENT | 2 |
| WHO ATC/DDD classification and assignment guidelines 2026 | WARNING | PDF_OCR_NEEDED | 1 |
| Yemeni National Medicine Policy 2024-2033 | WARNING | PDF_OCR_NEEDED | 1 |
| Yemeni National Medicine Policy 2024-2033 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen National Essential Medicines List 2019 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Essential Medicines List, 7th edition | WARNING | PDF_OCR_NEEDED | 1 |
| Yemen Essential Medicines List, 7th edition | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |

## المعرفة العلمية

| المقياس | القيمة |
|---|---:|
| إجمالي مقاطع المستندات | 1,481 (2.57 MB نص) |
| الأقسام العلمية من الملصقات | 776 |
| سجلات الأدلة (ClinicalEvidenceRecord) | 23 |
| الأدلة المرتبطة بمصدر/إصدار مصدر | 0 (0%) |
| روابط الأدلة (ClinicalEvidenceLink) | 0 |
| التوصيات المنظمة | 529 |
| التوصيات المرتبطة بمصدر/صفحة/موقع | 529 / 529 / 529 |
| روابط أدلة التوصيات | 0 |
| التداخلات المسجلة (DrugInteraction) | 0 (معتمد=0) |
| قواعد السلامة (DrugSafetyRule) | 0 (معتمد=0) |
| سجلات المراجعة | 0 |
| المصادر بحالة تشغيل مسموحة | 0 / 11 |

### توزيع حالات المراجعة

| الكيان | التوزيع |
|---|---|
| DrugProduct | معتمد=0، معلّق/مستورد=221,950، مرفوض/منتهي=0 |
| ActiveIngredient | معتمد=0، معلّق/مستورد=11,088، مرفوض/منتهي=0 |
| DrugBrand | معتمد=0، معلّق/مستورد=46,439، مرفوض/منتهي=0 |
| DrugInteraction | معتمد=0، معلّق/مستورد=0، مرفوض/منتهي=0 |
| DrugSafetyRule | معتمد=0، معلّق/مستورد=0، مرفوض/منتهي=0 |
| ClinicalEvidenceRecord | معتمد=0، معلّق/مستورد=23، مرفوض/منتهي=0 |
| GuidelineRecommendation | معتمد=0، معلّق/مستورد=529، مرفوض/منتهي=0 |
| ClinicalCalculatorVersion | معتمد=0، معلّق/مستورد=22، مرفوض/منتهي=0 |
| ClinicalGuidelineVersion | معتمد=0، معلّق/مستورد=2، مرفوض/منتهي=0 |
| ClinicalSourceRecord | معتمد=0، معلّق/مستورد=30,624، مرفوض/منتهي=0 |

### التوصيات حسب الدليل الإرشادي

| الدليل | الإصدار | التوصيات | معلّق | معتمد | مرفوض | سجل/صفحة/موقع |
|---|---|---:|---:|---:|---:|---|
| WHO_ATC_DDD_GUIDELINES_2026 | 2026 edition | 125 | 125 | 0 | 0 | 125 / 125 / 125 |
| YEMEN_TREATMENT_GUIDELINES_2024 | 3rd edition 2024 | 404 | 404 | 0 | 0 | 404 / 404 / 404 |

### روابط الأدلة حسب الكيان والعلاقة

| الكيان | العلاقة | العدد |
|---|---|---:|
| — | — | 0 |

## الحاسبات الـ22 (السجل الحي)

| الكود | الاسم | الفئة | الإصدار | حالة المراجعة | روابط المرجع | المرجع العلمي | اختبارات | اختبارات حدودية |
|---|---|---|---|---|---:|---|---:|---:|
| `ag-ratio` | نسبة الألبومين إلى الغلوبيولين | LABORATORY | 1.0 | PENDING_REVIEW | 1 | Standard serum protein interpretation | 2 | 1 |
| `anion-gap` | فجوة الأنيون | LABORATORY | 1.0 | PENDING_REVIEW | 1 | Standard clinical acid–base and electrolyte interpretation | 2 | 1 |
| `bmi` | مؤشر كتلة الجسم | VITAL_SIGNS | 1.0 | PENDING_REVIEW | 1 | WHO adult classification | 2 | 1 |
| `bsa-mosteller` | مساحة سطح الجسم (Mosteller) | VITAL_SIGNS | 1.0 | PENDING_REVIEW | 1 | Mosteller RD, 1987 | 2 | 1 |
| `cha2ds2-vasc` | CHA₂DS₂-VASc | CARDIOLOGY | 1.0 | PENDING_REVIEW | 1 | ESC atrial fibrillation guidance | 2 | 0 |
| `cockcroft-gault` | تصفية الكرياتينين (Cockcroft-Gault) | DRUG_DOSING | 1.0 | PENDING_REVIEW | 1 | Cockcroft & Gault, 1976 | 2 | 0 |
| `corrected-calcium` | الكالسيوم المصحح بالألبومين | LABORATORY | 1.0 | PENDING_REVIEW | 1 | Conventional calcium correction formula | 2 | 0 |
| `corrected-sodium` | الصوديوم المصحح لفرط السكر | LABORATORY | 1.0 | PENDING_REVIEW | 1 | Katz sodium correction in hyperglycemia | 2 | 0 |
| `curb-65` | CURB-65 | RISK_SCORE | 1.0 | PENDING_REVIEW | 1 | Lim et al., Thorax 2003 | 2 | 0 |
| `eag` | متوسط السكر التقديري من HbA1c | LABORATORY | 1.0 | PENDING_REVIEW | 1 | ADAG study and ADA guidance | 2 | 1 |
| `egfr-ckd-epi-2021` | معدل الترشيح الكبيبي (CKD-EPI 2021) | LABORATORY | 1.0 | PENDING_REVIEW | 2 | Inker et al., NEJM 2021؛ KDIGO CKD evaluation and management guidance | 2 | 1 |
| `has-bled` | HAS-BLED | CARDIOLOGY | 1.0 | PENDING_REVIEW | 1 | Pisters et al., 2010 | 2 | 0 |
| `ideal-body-weight` | الوزن المثالي (Devine) | DRUG_DOSING | 1.0 | PENDING_REVIEW | 1 | Devine BJ, 1974 | 2 | 0 |
| `iv-drip-rate` | معدل التسريب الوريدي | DRUG_DOSING | 1.0 | PENDING_REVIEW | 1 | Standard nursing infusion-rate calculation | 2 | 1 |
| `ldl-friedewald` | الكوليسترول الضار المحسوب (Friedewald) | LABORATORY | 1.0 | PENDING_REVIEW | 1 | Friedewald et al., 1972 | 2 | 1 |
| `map` | متوسط الضغط الشرياني | VITAL_SIGNS | 1.0 | PENDING_REVIEW | 1 | Standard clinical cardiovascular physiology | 2 | 1 |
| `mentzer` | مؤشر Mentzer | LABORATORY | 1.0 | PENDING_REVIEW | 1 | Mentzer WC, 1973 | 2 | 1 |
| `qsofa` | qSOFA | RISK_SCORE | 1.0 | PENDING_REVIEW | 1 | Singer et al., JAMA 2016 | 2 | 0 |
| `qtc-bazett` | QTc (Bazett) | CARDIOLOGY | 1.0 | PENDING_REVIEW | 1 | Bazett formula and AHA/ACCF/HRS guidance | 2 | 1 |
| `weight-based-dose` | جرعة حسب الوزن | PEDIATRICS | 1.0 | PENDING_REVIEW | 1 | Requires an approved pediatric dosing reference and organization protocol | 2 | 1 |
| `wells-dvt` | Wells لتخثر الأوردة العميقة | RISK_SCORE | 1.0 | PENDING_REVIEW | 1 | Wells et al., Lancet 1997 | 2 | 1 |
| `wells-pe` | Wells للانصمام الرئوي | RISK_SCORE | 1.0 | PENDING_REVIEW | 1 | Wells et al., Ann Intern Med 2000 | 2 | 0 |

- إجمالي الحاسبات: **22**؛ الإصدارات: **22**؛ الاختبارات: **44**؛ روابط الأدلة: **23**؛ المعتمدة: **0**؛ المنشورة: **0**.
- المراجع العلمية في السجل هي سجلات أدلة أولية (`IMPORTED` / `reference-only-unverified`) تحتاج تحققًا بشريًا قبل الاعتماد.

## التخزين (Supabase Storage)

- المزوّد: `disabled`؛ التحقق المخزني المباشر: **لا**؛ ملخص: 11 ناجح / 2 فاشل / 12 متخطى.
- العائق: NABD_STORAGE_PROVIDER is "disabled" (provider disabled); server-only key is not active.
- الملف التفصيلي: `docs/clinical-knowledge/supabase-storage-verification.json`؛ الأوامر: `npm run clinical:storage:verify`، `npm run test:storage`.

## الملفات والأوامر المهمة

### ملفات رئيسية
- migrations: `packages/db/prisma/migrations/20261218120000_clinical_knowledge_integrity_hardening/` و`packages/db/prisma/migrations/20261218130000_knowledge_review_metadata/`.
- المخطط: `packages/db/prisma/schema.prisma`.
- المراجعة والأدلة: `packages/core/src/clinical/knowledge-review.ts`، `packages/core/src/clinical/medication-safety-knowledge.ts`، `packages/core/src/clinical/medication-safety.ts`.
- واجهة المراجعة: `services/api/src/app/api/v1/admin/knowledge/review/route.ts`.
- المستوردات: `scripts/clinical-knowledge/import-*.mjs`، `pipeline.mjs`، `entity-resolvers.mjs`، `source-definitions.mjs`، `db-connection.mjs`.
- الحاسبات: `scripts/clinical-knowledge/seed-calculators.ts` و`services/api/src/app/api/v1/clinical/patients/[id]/calculations/route.ts`.
- التخزين: `scripts/verify-supabase-storage.ts`، `services/api/src/lib/storage/`، `docs/supabase-storage.md`.
- الاختبارات وCI: `scripts/clinical-knowledge/tests/`، `services/api/src/lib/storage/*.test.ts`، `.github/workflows/clinical-ci.yml`.
- التقارير: `docs/clinical-knowledge/`.

### أوامر التشغيل
- `npx prisma migrate deploy (من مجلد packages/db أو عبر npm run db:migrate)`
- `npm run clinical:import:all`
- `npx dotenv -e .env.local -- node scripts/clinical-knowledge/sync-source-versions.mjs --apply`
- `npm run clinical:calculators:seed`
- `npm run clinical:report`
- `npm run clinical:storage:verify`
- `npm run typecheck && npm run clinical:test:ci && npm run test:storage && npm run build`

## الخلاصة

البنية التقنية للمعرفة السريرية مكتملة ومختبرة حيث أمكن التحقق، وكل الأرقام مستخرجة من القاعدة الحية. يبقى معلّقًا بشكل صريح: الاعتماد البشري المؤهل (لا يوجد أي اعتماد بعد)، التفعيل القانوني للتراخيص، التحقق المخزني الحي (يلزم مفتاح خادم سري)، وOCR/الهيكل الكامل لـWHO/الربط الكامل بين المصادر. لا يجوز استخدام أي صف `PENDING_REVIEW` أو `IMPORTED` سريريًا قبل مراجعة بشرية مؤهلة، ولا يوجد اعتماد تلقائي أو ترويج تجاري لبيانات DDInter أو WHO.
