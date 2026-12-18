# التقرير النهائي — قاعدة المعرفة الدوائية السريرية في NABD

**تاريخ التوليد:** 2026-12-18T00:07:22.500Z

## 1. تصحيح النطاق

تم إلغاء نطاق السوق الدوائي اليمني بالكامل: لا أسعار، لا توافر تجاري، لا مخزون صيدليات، لا وكلاء أو موزعون، لا سلسلة إمداد، لا مبيعات أو مشتريات، لا إدارة عبوات تجارية، ولا إدارة منتجات سوقية. النطاق الحالي هو **قاعدة معرفة دوائية علمية** مبنية على مصادر موثقة، مع فصل كامل بين المعرفة السريرية والبيانات التجارية. كما لم يتم إنشاء قاعدة بيانات ثانية، ولم يُستخدم `prisma migrate reset` أو `db push` أو `migrate dev`، ولم تُحذف بيانات الاختبار الحالية.

## 2. ما تم إنجازه

- تطبيق الـ migrations المطلوبة على قاعدة الاختبار/التطوير الحالية: **14** migration مطبقة (إجمالي السجلات في `_prisma_migrations`: 17، منها 3 محاولات سابقة متراجعة)، بما فيها migration قاعدة المعرفة السريرية وstaging.
- بناء خط استيراد قابل للاستكمال (`resume`/`retry`) مع checksums، ومعرّفات حتمية، وcheckpoints، وتسجيل أخطاء/تحذيرات، وstaging، وعدم اعتماد تلقائي.
- إكمال **11 من 11** مصدراً بدفعة مكتملة أو مكتملة مع تحذيرات/أخطاء (التفاصيل في الجدول أدناه).
- استيراد RxNorm: 11,088 مادة فعالة، 8,487 مرادفاً، 46,439 علامة تجارية، 221,950 منتجاً، 324,240 رابط مادة/منتج، 232,006 معرف مصدر.
- استيراد openFDA (Drugs@FDA وNDC وLabels) وفق السياسات المعلنة: كل صفوف Labels مفهرسة بهوية مختصرة داخل metadata وثائق الأقسام المصدرية (266,000 صفاً؛ حجم metadata الفهارس 13,226,467 بايت)، بينما يُحفظ `ClinicalSourceRecord` ومقاطع السلامة النصية المختارة لعينة حتمية محدودة فقط لكل قسم مصدري (140 سجل عينة محفوظ؛ 776 مقطع نص محفوظ)، وبيانات packaging في NDC لا تُخزّن لأن إدارة العبوات التجارية خارج النطاق.
- استيراد **DDInter** إلى فهرسي metadata مقيّدين بالترخيص فقط (المطابق وغير المطابق) دون أي صفوف staging فردية: 160,235 زوجاً فريداً محفوظاً (124,736 matched and 35,499 unmatched candidate pair(s) retained only in license-restricted `ClinicalSourceDocument.metadata` indexes (`matchedPairIndex` + `unmatchedPairIndex`, 968,183 metadata bytes; 1,540 ingredient dictionary IDs, 1,939 drug directory entries); 0 row(s) in `ClinicalImportStagedRecord`; 160,235 unique candidate pairs preserved; promoted to `DrugInteraction`: 0؛ 0 صفوف staging فردية؛ الحفظ في فهرسي metadata المقيّدين (matchedPairIndex وunmatchedPairIndex))، دون ترقية أي تفاعل إلى `DrugInteraction` أو Medication Safety أو CDS، التزاماً بترخيص CC BY-NC-SA 4.0 غير التجاري.
- استيراد **WHO ATC/DDD 2026** كتحديث فقط: 96 تصنيفاً؛ روابط الأب المستنتجة: **0** (`parentId = null` لكل الصفوف)، و155 صفاً من أوراق التعديلات في staging/سجلات `PENDING_REVIEW`.
- استخراج نصوص **5 ملفات PDF** صفحة بصفحة: 715 صفحة مسجلة، منها 10 صفحة فارغة/بلا نص مسجلة بصدق دون اختراع نص؛ جميع الصفحات `PENDING_REVIEW`، وبلا OCR.
- إبقاء جميع الصفوف المستوردة بحالة `IMPORTED` أو `PENDING_REVIEW`: لا توجد حالة `APPROVED` تلقائية. حالة سجلات المصدر: `IMPORTED` = 29,754، `PENDING_REVIEW` = 870.
- توليد التقارير المطلوبة الثمانية إضافة إلى هذا التقرير العربي من استعلامات قاعدة البيانات الحية، وتشغيل التحقق الفني (`prisma validate` و`prisma generate` والاختبارات والـ typecheck/build) قبل إصدار هذا التقرير.

## 3. نتائج قاعدة البيانات المتحقق منها

- حجم قاعدة البيانات الحالي: **414 MB** (434,222,771 بايت)، ضمن حد التخطيط 500MB؛ الهامش المتبقي **85.9 MB** (المطلوب ≥70 MB، والسقف الفعلي ~430 MB).
- عدد المصادر: 11؛ إصدارات المصادر: 11؛ التراخيص: 11.
- وثائق المصادر: 24؛ سجلات المصادر: 30,624؛ مقاطع النصوص: 1,481 (2.57 MB نص).
- المواد الفعالة: 11,088؛ المرادفات: 8,487؛ العلامات: 46,439؛ الشركات المصنعة: 9,970؛ أشكال الجرعات: 307؛ الطرق: 30.
- المنتجات الدوائية: 221,950؛ روابط المنتج/المادة: 324,240؛ معرفات المصدر: 232,006.
- المنتجات بلا رابط مادة فعالة: **2,561** (openFDA Drugs@FDA: 1؛ openFDA NDC Directory: 2,560)؛ تركت للمراجعة ولم يُخمّن لها. روابط المادة/المنتج بلا قوة مُحللة: 120,758 (openFDA Drugs@FDA: 20,160؛ openFDA NDC Directory: 81,018؛ RxNorm Current Prescribable Content: 19,580).
- التفاعلات `DrugInteraction`: **0**؛ قواعد السلامة `DrugSafetyRule`: **0**؛ سجلات staging: 155؛ أخطاء/تحذيرات الاستيراد المسجلة: 8.
- التصنيفات الدوائية: 96؛ الأدلة الإرشادية `ClinicalGuideline`: 2؛ إصداراتها: 2.
- جداول السوق القديمة `LocalMarketProduct` و`LocalProductPrice`: 0 و0 صفاً، أي أنها بقيت فارغة ولم تُستخدم.

## 4. حالة المصادر

| المصدر | حالة الدفعة | معرفات المصدر | سجلات المصدر | مقاطع النص | صفوف staging |
|---|---|---:|---:|---:|---:|
| RxNorm Current Prescribable Content | مكتمل مع تحذيرات/أخطاء، مكتمل | 43,350 | 0 | 0 | 0 |
| openFDA Drugs@FDA | مكتمل مع تحذيرات/أخطاء | 52,123 | 29,518 | 0 | 0 |
| openFDA NDC Directory | مكتمل مع تحذيرات/أخطاء | 136,533 | 0 | 0 | 0 |
| openFDA Drug Labeling | مكتمل | 0 | 140 | 776 | 0 |
| DDInter drug-drug interaction dataset | مكتمل | 0 | 0 | 0 | 0 |
| WHO ATC/DDD 2026 new codes and alterations workbook | مكتمل | 0 | 251 | 0 | 155 |
| WHO ATC/DDD classification and assignment guidelines 2026 | مكتمل | 0 | 257 | 255 | 0 |
| Yemen National Essential Medicines List 2019 | مكتمل | 0 | 39 | 39 | 0 |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | مكتمل | 0 | 354 | 354 | 0 |
| Yemen Essential Medicines List, 7th edition | مكتمل | 0 | 32 | 27 | 0 |
| Yemeni National Medicine Policy 2024-2033 | مكتمل | 0 | 33 | 30 | 0 |


## 5. لماذا قد لا يكتمل مصدر أو تظهر تحذيرات؟

- **حجم المصادر الكبيرة**: ملفات Labels وNDC وRxNorm ضخمة؛ استُخدمت معالجة streaming ونقاط حفظ، ولا يُدّعى حفظ نصوص Labels غير المأخوذة في العينة.
- **نقص/تعذر مطابقة البيانات**: 2,561 منتجاً بلا مادة فعالة (openFDA Drugs@FDA: 1؛ openFDA NDC Directory: 2,560) و120,758 رابطاً بلا قوة مُحللة. تبقى هذه الحالات للمراجعة/المطابقة اليدوية ولا يُستنتج لها شيء.
- **قيود الترخيص**: DDInter غير تجاري (CC BY-NC-SA 4.0) لذلك تبقى بياناته في فهرسي metadata مقيّدين بالترخيص فقط (124,736 matched and 35,499 unmatched candidate pair(s) retained only in license-restricted `ClinicalSourceDocument.metadata` indexes (`matchedPairIndex` + `unmatchedPairIndex`, 968,183 metadata bytes; 1,540 ingredient dictionary IDs, 1,939 drug directory entries); 0 row(s) in `ClinicalImportStagedRecord`; 160,235 unique candidate pairs preserved; promoted to `DrugInteraction`: 0) ولا تُرقّى إلى `DrugInteraction`. وثائق WHO ATC/DDD غير تجارية ولا يجوز إعادة توزيعها تجارياً.
- **هيكل WHO ناقص بطبيعته**: الكتاب المورّد تحديثي فقط وليس هيكلاً كاملاً؛ لذلك لم تُستنتج أي روابط أب (`parentId = null` للجميع). أوراق التعديلات (155 صف staging) تبقى `PENDING_REVIEW`.
- **ملفات PDF اليمنية**: لا يوجد نص ترخيص إعادة استخدام صريح في الملفات الموردة، لذلك الحقوق `NEEDS_REVIEW`؛ كما أن استخراج النص العربي قد يتأثر باتجاه RTL واللاصقات، ولم يُستخدم OCR. الصفحات الفارغة/المصورة (10 صفحة) مسجلة كسجلات بلا نص مُختلق.
- **أخطاء/تحذيرات الاستيراد المسجلة فعلياً**:

| المصدر | الشدة | الرمز | العدد |
|---|---|---|---:|
| openFDA Drugs@FDA | WARNING | FDA_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| openFDA NDC Directory | WARNING | NDC_PRODUCT_WITHOUT_ACTIVE_INGREDIENT | 1 |
| RxNorm Current Prescribable Content | WARNING | RXNorm_PRODUCT_WITHOUT_INGREDIENT | 2 |
| Yemeni National Medicine Policy 2024-2033 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen National Essential Medicines List 2019 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Essential Medicines List, 7th edition | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |
| Yemen Treatment Guidelines and Essential Medicines List, 3rd edition 2024 | WARNING | PDF_REUSE_LICENSE_NEEDS_REVIEW | 1 |

## 6. ما تبقّى

### أ) على مستوى الاستيراد

- لا توجد مصادر استيراد مطلوبة متبقية: جميع المصادر المسجلة (11 مصدراً) لها دفعة بحالة مكتمل أو مكتمل مع تحذيرات/أخطاء.

### ب) على مستوى المراجعة والاستخدام السريري

- مراجعة بشرية مؤهلة وموافقة صريحة على الصفوف المستوردة قبل أي استخدام سريري؛ جميع الصفوف الآن `IMPORTED` أو `PENDING_REVIEW` (منها 870 سجل مصدر `PENDING_REVIEW`).
- مراجعة الفهرس المطابق (124,736 زوجاً) والفهرس غير المطابق (35,499 زوجاً) في metadata الخاصة بـ DDInter يدوياً (لا توجد صفوف staging فردية: 0)؛ ولا يجوز ترقية أي منها إلى `DrugInteraction` أو CDS ضمن الترخيص الحالي.
- مراجعة/مطابقة المنتجات بلا مادة فعالة (2,561) والروابط بلا قوة مُحللة (120,758) يدوياً دون تخمين.
- مراجعة نصوص PDF العربية/المستخرجة، وتحديد حقوق إعادة الاستخدام للملفات اليمنية، وتقرير الحاجة إلى OCR/التحقق البشري للصفحات الفارغة (10 صفحة).
- إذا رغبتم بتخزين نصوص Labels الكاملة مستقبلاً، يلزم قرار تخزين/ترخيص منفصل؛ العينة الحالية محدودة ومقصودة.
- أنظمة CDS وقواعد السلامة وتعديل الحاسبات السريرية لم تكن ضمن النطاق ولم تُفعّل؛ لا تفعيل لأي اعتماد تلقائي.

## 7. الخلاصة

الأساس العلمي موجود، والبيانات المستوردة قابلة للتتبع إلى مصادرها، والقيود الترخيصية محفوظة. لا يجوز استخدام أي صف `PENDING_REVIEW` أو `IMPORTED` سريرياً قبل مراجعة بشرية مؤهلة. لا يوجد اعتماد تلقائي، ولا ترويج تجاري لبيانات DDInter أو WHO، ولا أي بيانات أسعار أو توافر يمني.
