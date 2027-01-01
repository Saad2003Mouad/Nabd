import type { Locale } from '@/lib/i18n';

/**
 * Editorial health library. The admin-managed HealthArticle table is the
 * primary source; these bundled articles remain as sourced fallback content
 * when the table has no published row for a slug/locale. Every article cites
 * public health sources and avoids individual diagnosis.
 */

type Bilingual = { ar: string; en: string };

export interface StaticHealthArticleSource {
  title: Bilingual;
  url: string;
}

export interface StaticHealthArticleSection {
  heading: Bilingual;
  paragraphs: Bilingual[];
}

export interface StaticHealthArticle {
  slug: string;
  category: Bilingual;
  title: Bilingual;
  summary: Bilingual;
  image: string;
  imageAlt: Bilingual;
  publishedAt: string;
  readMinutes: number;
  intro: Bilingual;
  sections: StaticHealthArticleSection[];
  keyPoints: { ar: string[]; en: string[] };
  seekCare: { ar: string[]; en: string[] };
  sources: StaticHealthArticleSource[];
}

export interface LocalizedHealthArticle {
  slug: string;
  category: string;
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  publishedAt: string;
  readMinutes: number;
  intro: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  keyPoints: string[];
  seekCare: string[];
  sources: Array<{ title: string; url: string }>;
}

export const staticHealthArticles: StaticHealthArticle[] = [
  {
    slug: 'blood-pressure',
    category: { ar: 'صحة القلب', en: 'Heart health' },
    title: {
      ar: 'ضغط الدم: أرقام تفهمها وخطوات تساعدك',
      en: 'Blood pressure: numbers you can understand, steps that help',
    },
    summary: {
      ar: 'ما يعنيه ضغط الدم المرتفع، وكيف تقيسه بطريقة صحيحة، والعادات اليومية التي تدعم صحتك — مع علامات تستوجب رعاية عاجلة.',
      en: 'What high blood pressure means, how to measure it correctly, and the daily habits that support your health — plus warning signs that need urgent care.',
    },
    image: '/images/articles/blood-pressure.jpg',
    imageAlt: {
      ar: 'قياس ضغط الدم لشخص باستخدام جهاز الضغط التقليدي',
      en: 'A person having their blood pressure measured with a cuff',
    },
    publishedAt: '2026-11-03',
    readMinutes: 5,
    intro: {
      ar: 'ضغط الدم هو قوة تدفق الدم في الشرايين. ارتفاعه المستمر لا يسبب أعراضًا غالبًا، لذلك يُكتشف كثيرًا عن طريق القياس المنتظم فقط. معرفة أرقامك خطوة أولى نحو قرارات صحية أفضل.',
      en: 'Blood pressure is the force of blood flowing through your arteries. Persistently high blood pressure often causes no symptoms, so regular measurement is the only reliable way to know your numbers. Knowing them is a first step toward better decisions.',
    },
    sections: [
      {
        heading: { ar: 'ماذا تعني الأرقام؟', en: 'What the numbers mean' },
        paragraphs: [
          {
            ar: 'يُكتب ضغط الدم برقمين: الانقباضي (الرقم العلوي) والانبساطي (الرقم السفلي)، بوحدة ملم زئبق. تصنّف منظمة الصحة العالمية ارتفاع ضغط الدم عندما يبلغ الانقباضي 140 أو أكثر، أو الانبساطي 90 أو أكثر، عند قياسه بشكل صحيح ومتكرر.',
            en: 'Blood pressure is written as two numbers — systolic (top) and diastolic (bottom), in millimetres of mercury. The World Health Organization classifies hypertension when systolic pressure is 140 or higher, or diastolic pressure is 90 or higher, on correctly repeated measurements.',
          },
          {
            ar: 'قراءة واحدة مرتفعة لا تكفي للحكم؛ يحتاج الطبيب إلى قراءات متعددة أو قياس منزلي منظم قبل تأكيد التشخيص واختيار الخطة المناسبة.',
            en: 'One high reading is not enough to make a decision. Your clinician needs repeated readings or a structured home record before confirming a diagnosis and agreeing on a plan.',
          },
        ],
      },
      {
        heading: { ar: 'قِس بطريقة صحيحة', en: 'Measure it correctly' },
        paragraphs: [
          {
            ar: 'اجلس بهدوء خمس دقائق، وأسند ذراعك على مستوى القلب، وتجنّب القهوة والتدخين والرياضة قبل القياس بنحو 30 دقيقة. استخدم كفة مناسبة لحجم ذراعك، وسجّل قراءتين بفاصل دقيقة، ثم شارك السجل مع طبيبك.',
            en: 'Sit quietly for five minutes, rest your arm at heart level, and avoid coffee, smoking, and exercise for about 30 minutes beforehand. Use a cuff that fits your arm, record two readings a minute apart, and share the log with your clinician.',
          },
        ],
      },
      {
        heading: { ar: 'عادات تدعم ضغطك', en: 'Habits that support your blood pressure' },
        paragraphs: [
          {
            ar: 'تقليل الملح والأطعمة المصنعة، والإكثار من الخضار والفواكه، والمشي المنتظم، والنوم الكافي، والإقلاع عن التدخين — خطوات مثبتة تساعد في خفض الضغط ودعم صحة القلب.',
            en: 'Reducing salt and processed foods, eating more vegetables and fruit, walking regularly, getting enough sleep, and stopping smoking are evidence-based steps that help lower blood pressure and support heart health.',
          },
          {
            ar: 'إذا وصف لك الطبيب دواءً، فالتزامك به جزء أساسي من العلاج. لا توقف الدواء أو تغيّر جرعته من تلقاء نفسك حتى لو شعرت أنك أفضل.',
            en: 'If your clinician prescribes medication, taking it as agreed is a core part of care. Do not stop it or change the dose on your own, even if you feel better.',
          },
        ],
      },
    ],
    keyPoints: {
      ar: [
        'ارتفاع الضغط غالبًا بلا أعراض، والقياس المنتظم هو الطريقة لاكتشافه.',
        'قراءة واحدة مرتفعة لا تعني تشخيصًا؛ يحتاج الطبيب إلى قياسات متكررة.',
        'تقليل الملح، الحركة، والنوم الجيد تدعم خطة العلاج ولا تستبدلها.',
        'لا توقف دواء الضغط أو تغيّر جرعته دون استشارة الطبيب.',
      ],
      en: [
        'High blood pressure usually has no symptoms; regular measurement is how it is found.',
        'One high reading is not a diagnosis; repeated measurements matter.',
        'Less salt, regular movement, and good sleep support your care plan — they do not replace it.',
        'Never stop blood-pressure medication or change its dose without medical advice.',
      ],
    },
    seekCare: {
      ar: [
        'ألم شديد في الصدر أو ضيق نفس مفاجئ.',
        'صداع شديد مفاجئ، تشوّش في الرؤية، أو ضعف في الوجه أو الكلام أو الأطراف.',
        'قراءة مرتفعة جدًا مع أعراض، أو قراءة لا تتحسن مع إعادة القياس.',
      ],
      en: [
        'Severe chest pain or sudden shortness of breath.',
        'A sudden severe headache, vision changes, or weakness in the face, speech, or limbs.',
        'A very high reading with symptoms, or one that does not settle on repeat measurement.',
      ],
    },
    sources: [
      {
        title: { ar: 'منظمة الصحة العالمية: ارتفاع ضغط الدم', en: 'WHO: Hypertension' },
        url: 'https://www.who.int/news-room/fact-sheets/detail/hypertension',
      },
      {
        title: { ar: 'هيئة الصحة البريطانية: ارتفاع ضغط الدم', en: 'NHS: High blood pressure' },
        url: 'https://www.nhs.uk/conditions/high-blood-pressure-hypertension/',
      },
      {
        title: { ar: 'جمعية القلب الأمريكية: ارتفاع ضغط الدم', en: 'American Heart Association: High blood pressure' },
        url: 'https://www.heart.org/en/health-topics/high-blood-pressure',
      },
    ],
  },
  {
    slug: 'sleep',
    category: { ar: 'نمط الحياة', en: 'Lifestyle' },
    title: {
      ar: 'نوم أفضل: روتين بسيط يبدأ قبل السرير',
      en: 'Better sleep: a simple routine that starts before bed',
    },
    summary: {
      ar: 'كم يحتاج البالغ من النوم؟ ولماذا يستحق روتينك الليلي اهتمامك؟ خطوات عملية لتحسين جودة النوم، وعلامات تستدعي استشارة طبيب.',
      en: 'How much sleep do adults need, and why does your evening routine matter? Practical steps for better sleep, and signs that deserve medical advice.',
    },
    image: '/images/articles/sleep.jpg',
    imageAlt: {
      ar: 'شخص مستلقٍ بهدوء على وسادة بيضاء في سرير مريح',
      en: 'A person resting calmly on a white pillow in a comfortable bed',
    },
    publishedAt: '2026-11-10',
    readMinutes: 5,
    intro: {
      ar: 'النوم ليس وقتًا ضائعًا؛ إنه جزء نشط من صحة الجسم والذاكرة والمزاج والمناعة. معظم البالغين يحتاجون سبع إلى تسع ساعات في الليلة، لكن جودة النوم لا تقل أهمية عن عدده.',
      en: 'Sleep is not lost time; it is an active part of physical health, memory, mood, and immunity. Most adults need seven to nine hours a night, but quality matters as much as quantity.',
    },
    sections: [
      {
        heading: { ar: 'روتين ثابت', en: 'A steady routine' },
        paragraphs: [
          {
            ar: 'اذهب إلى الفراش واستيقظ في وقت متقارب حتى في الإجازات؛ فانتظام الساعة البيولوجية يسهّل النوم. خصص نصف ساعة قبل النوم للتهدئة بعيدًا عن الشاشات والأعمال.',
            en: 'Go to bed and wake up at roughly the same times, even on days off; a steady body clock makes falling asleep easier. Set aside half an hour before bed to wind down away from screens and work.',
          },
        ],
      },
      {
        heading: { ar: 'بيئة تساعد على النوم', en: 'An environment that helps' },
        paragraphs: [
          {
            ar: 'اجعل الغرفة مظلمة وهادئة وباردة نسبيًا، وخفّض الإضاءة مساءً. تجنّب القيلولة الطويلة في النهار إن كانت تصعّب نومك ليلًا.',
            en: 'Keep the room dark, quiet, and relatively cool, and dim the lights in the evening. Avoid long daytime naps if they make night sleep harder.',
          },
        ],
      },
      {
        heading: { ar: 'ما تأكله وتشربه', en: 'Food and drink' },
        paragraphs: [
          {
            ar: 'قلّل الكافيين مساءً (القهوة والشاي والمشروبات الغازية)، وتجنّب الوجبات الثقيلة قبل النوم. المشروبات الكحولية قد تشعرك بالنعاس مؤقتًا لكنها تقطّع النوم لاحقًا، والأفضل تجنّبها.',
            en: 'Limit caffeine in the evening — coffee, tea, and soft drinks — and avoid heavy meals close to bedtime. Alcohol may make you feel sleepy at first, but it fragments sleep later; it is best avoided.',
          },
        ],
      },
      {
        heading: { ar: 'متى تراجع طبيبًا؟', en: 'When to see a clinician' },
        paragraphs: [
          {
            ar: 'إذا استمر الأرق أكثر من ثلاثة أشهر وأثّر في نهارك، أو كان الشخير شديدًا مع توقف في التنفس أو نعاس نهاري شديد، فالأفضل تقييم طبي. بعض اضطرابات النوم تحتاج علاجًا متخصصًا، وليس مجرد تغيير العادات.',
            en: 'If insomnia lasts more than three months and affects your daytime, or if loud snoring comes with pauses in breathing or severe daytime sleepiness, seek medical assessment. Some sleep disorders need specific treatment, not only habit changes.',
          },
        ],
      },
    ],
    keyPoints: {
      ar: [
        'البالغون يحتاجون غالبًا سبع إلى تسع ساعات نوم.',
        'وقت نوم واستيقاظ ثابت يصنع فرقًا أكبر من محاولة النوم مبكرًا فجأة.',
        'قلّل الكافيين والشاشات قبل النوم.',
        'الأرق المستمر أو الشخير مع توقف التنفس يحتاج تقييمًا طبيًا.',
      ],
      en: [
        'Most adults need seven to nine hours of sleep.',
        'Consistent sleep and wake times help more than a sudden early night.',
        'Limit caffeine and screens before bed.',
        'Persistent insomnia, or snoring with pauses in breathing, needs medical assessment.',
      ],
    },
    seekCare: {
      ar: [
        'نعاس شديد أثناء القيادة أو العمل.',
        'شخير عالٍ مع لهاث أو توقف ملحوظ للتنفس أثناء النوم.',
        'أرق مستمر مع توتر أو مزاج منخفض أو تأثير واضح على الحياة اليومية.',
      ],
      en: [
        'Severe sleepiness while driving or working.',
        'Loud snoring with gasping or noticeable pauses in breathing during sleep.',
        'Persistent insomnia with low mood or a clear impact on daily life.',
      ],
    },
    sources: [
      {
        title: { ar: 'هيئة الصحة البريطانية: نصائح لنوم أفضل', en: 'NHS: How to get to sleep' },
        url: 'https://www.nhs.uk/live-well/sleep-and-tiredness/how-to-get-to-sleep/',
      },
      {
        title: { ar: 'مراكز CDC الأمريكية: النوم', en: 'CDC: About sleep' },
        url: 'https://www.cdc.gov/sleep/about/index.html',
      },
    ],
  },
  {
    slug: 'antibiotics',
    category: { ar: 'الأدوية', en: 'Medicines' },
    title: {
      ar: 'المضادات الحيوية: متى تنفع ومتى لا تنفع؟',
      en: 'Antibiotics: when they help and when they do not',
    },
    summary: {
      ar: 'المضاد الحيوي دواء للعدوى البكتيرية فقط. تعرّف على الفرق، وأسباب مقاومة المضادات، وكيف تستخدمها بأمان.',
      en: 'Antibiotics treat bacterial infections, not every illness. Understand the difference, why resistance matters, and how to use them safely.',
    },
    image: '/images/articles/antibiotics.jpg',
    imageAlt: {
      ar: 'يد تحمل كبسولات دواء بيضاء فوق خلفية فاتحة',
      en: 'A hand holding white medicine capsules against a soft background',
    },
    publishedAt: '2026-11-17',
    readMinutes: 5,
    intro: {
      ar: 'المضادات الحيوية من أهم الإنجازات الطبية، لكنها لا تعالج كل شيء. سوء استخدامها يجعل العدوى البكتيرية أصعب علاجًا للجميع، ويُضعف فعالية الأدوية مع الوقت.',
      en: 'Antibiotics are one of medicine’s greatest achievements, but they do not treat everything. Misuse makes bacterial infections harder to treat for everyone and weakens these medicines over time.',
    },
    sections: [
      {
        heading: { ar: 'بكتيريا أم فيروس؟', en: 'Bacteria or virus?' },
        paragraphs: [
          {
            ar: 'الإنفلونزا والزكام ومعظم التهابات الحلق والسعال هي عدوى فيروسية، والمضاد الحيوي لا يؤثر فيها. الطبيب وحده يقرر متى تكون هناك حاجة إليه بحسب الأعراض والفحص.',
            en: 'Influenza, the common cold, and most sore throats and coughs are viral infections, and antibiotics do not affect them. A clinician decides when an antibiotic is genuinely needed, based on symptoms and examination.',
          },
        ],
      },
      {
        heading: { ar: 'استخدمها كما وُصفت', en: 'Use them as prescribed' },
        paragraphs: [
          {
            ar: 'إذا وصف الطبيب مضادًا حيويًا، فالتزم بالجرعة ومواعيدها. لا تشارك دواءك مع غيرك، ولا تستخدم بقايا علاج قديم، ولا تضغط على الطبيب لوصف مضاد لا تحتاجه.',
            en: 'If a clinician prescribes an antibiotic, follow the dose and timing. Do not share it with others, do not use old leftover medicine, and do not pressure a clinician for an antibiotic you do not need.',
          },
        ],
      },
      {
        heading: { ar: 'المقاومة تبدأ من الاستخدام الخاطئ', en: 'Resistance starts with misuse' },
        paragraphs: [
          {
            ar: 'كل استخدام غير ضروري يمنح البكتيريا فرصة للتعلم والنجاة. غسل اليدين، التطعيمات، تغطية الفم عند السعال، والنوم الجيد تقلل العدوى وتقلل الحاجة إلى المضادات الحيوية.',
            en: 'Every unnecessary course gives bacteria a chance to survive and adapt. Handwashing, vaccines, covering coughs, and good sleep reduce infections and the need for antibiotics.',
          },
        ],
      },
      {
        heading: { ar: 'آثار جانبية تحتاج انتباهًا', en: 'Side effects to watch' },
        paragraphs: [
          {
            ar: 'قد يصاب بعض الناس باضطراب معدي بسيط أو حساسية. إذا ظهر طفح واسع أو تورم في الوجه أو الشفاه أو صعوبة تنفس، فاطلب رعاية عاجلة. وإذا كان المضاد موصوفًا لك، لا توقفه من تلقاء نفسك؛ تواصل مع الطبيب أولًا.',
            en: 'Some people get mild stomach upset or a rash. If a widespread rash, swelling of the face or lips, or difficulty breathing appears, seek urgent care. If an antibiotic has been prescribed for you, do not stop it on your own; contact your clinician first.',
          },
        ],
      },
    ],
    keyPoints: {
      ar: [
        'المضادات الحيوية تعالج العدوى البكتيرية وليس الزكام أو الإنفلونزا.',
        'لا تشارك دواءك ولا تستخدم وصفة قديمة.',
        'أكمل العلاج كما وصفه الطبيب ولا تغيّر الجرعة بنفسك.',
        'الطفح الواسع أو تورم الوجه أو صعوبة التنفس علامات حساسية تستوجب إسعافًا.',
      ],
      en: [
        'Antibiotics treat bacterial infections, not colds or flu.',
        'Do not share your medicine or use an old prescription.',
        'Complete treatment as prescribed and never change the dose yourself.',
        'A widespread rash, facial swelling, or difficulty breathing needs urgent care.',
      ],
    },
    seekCare: {
      ar: [
        'ضيق تنفس أو تورم في الوجه أو الشفاه أو اللسان.',
        'حمّى مستمرة أو تدهور سريع في الحالة العامة.',
        'إسهال شديد أو جفاف أثناء أو بعد استخدام المضاد الحيوي.',
      ],
      en: [
        'Difficulty breathing, or swelling of the face, lips, or tongue.',
        'Persistent fever or rapid deterioration in how you feel.',
        'Severe diarrhoea or signs of dehydration during or after antibiotics.',
      ],
    },
    sources: [
      {
        title: { ar: 'منظمة الصحة العالمية: مقاومة مضادات الميكروبات', en: 'WHO: Antimicrobial resistance' },
        url: 'https://www.who.int/news-room/fact-sheets/detail/antimicrobial-resistance',
      },
      {
        title: { ar: 'مراكز CDC الأمريكية: الاستخدام المناسب للمضادات الحيوية', en: 'CDC: Antibiotic use' },
        url: 'https://www.cdc.gov/antibiotic-use/about/index.html',
      },
      {
        title: { ar: 'هيئة الصحة البريطانية: المضادات الحيوية', en: 'NHS: Antibiotics' },
        url: 'https://www.nhs.uk/medicines/antibiotics/',
      },
    ],
  },
  {
    slug: 'diabetes',
    category: { ar: 'الصحة المزمنة', en: 'Long-term health' },
    title: {
      ar: 'السكري: فهم المرض وأولى خطوات المتابعة الموثوقة',
      en: 'Diabetes: understanding the condition and the first steps to reliable care',
    },
    summary: {
      ar: 'ما الفرق بين أنواع السكري؟ وما الأعراض التي تستحق الفحص؟ وكيف تُبنى خطة المتابعة اليومية دون مبالغة أو وعود وهمية.',
      en: 'What are the main types of diabetes, which symptoms deserve testing, and how is a reliable day-to-day care plan built without hype or false promises?',
    },
    image: '/images/articles/diabetes.jpg',
    imageAlt: {
      ar: 'شخص يفحص سكر الدم بوخز الإصبع وجهاز قياس السكر',
      en: 'A person checking blood sugar with a finger prick and glucose meter',
    },
    publishedAt: '2026-11-24',
    readMinutes: 6,
    intro: {
      ar: 'السكري حالة يختل فيها تنظيم سكر الدم. النوع الأول والنوع الثاني وسكري الحمل هي الأكثر شيوعًا. التشخيص يحتاج فحص دم ومراجعة طبية، وليس تخمينًا من الأعراض وحدها.',
      en: 'Diabetes is a condition in which the body cannot regulate blood sugar properly. Type 1, type 2, and gestational diabetes are the main types. Diagnosis needs a blood test and medical review, not guesswork from symptoms alone.',
    },
    sections: [
      {
        heading: { ar: 'قد يمرّ صامتًا', en: 'It can be silent' },
        paragraphs: [
          {
            ar: 'كثير من الحالات لا تظهر لها أعراض في البداية. عند حدوثها قد تشمل زيادة العطش والتبول، التعب، تشوّش الرؤية، أو بطء شفاء الجروح، أو تنميلًا في القدمين. الفحص المبكر مهم لمن لديهم عوامل خطر مثل التاريخ العائلي أو زيادة الوزن.',
            en: 'Many cases have no symptoms at first. When symptoms appear, they may include increased thirst and urination, tiredness, blurred vision, slow-healing wounds, or numbness in the feet. Early testing matters for people with risk factors such as family history or excess weight.',
          },
        ],
      },
      {
        heading: { ar: 'المتابعة ليست دواءً فقط', en: 'Care is more than medicine' },
        paragraphs: [
          {
            ar: 'الخطة تشمل الغذاء المتوازن، النشاط البدني المنتظم، النوم، ومراقبة ضغط الدم، إضافة إلى الأدوية أو الإنسولين عند الحاجة. اختيار نوع الدواء وجرعته قرار طبي يعتمد على حالتك وتحاليلك.',
            en: 'The plan includes balanced meals, regular activity, sleep, and blood-pressure monitoring, alongside medicines or insulin when needed. Choosing the type and dose of medicine is a clinical decision based on your tests and circumstances.',
          },
        ],
      },
      {
        heading: { ar: 'احمِ قدميك وعينيك', en: 'Protect your feet and eyes' },
        paragraphs: [
          {
            ar: 'الفحص الدوري للقدمين والعينين والكلى يساعد في اكتشاف المضاعفات مبكرًا. افحص قدميك يوميًا بحثًا عن جروح أو احمرار أو تنميل، وتوقّف عن التدخين، وحافظ على مواعيد المتابعة حتى لو شعرت أنك بخير.',
            en: 'Regular checks of your feet, eyes, and kidneys help find complications early. Inspect your feet daily for cuts, redness, or numbness, stop smoking, and keep follow-up appointments even when you feel well.',
          },
        ],
      },
      {
        heading: { ar: 'انخفاض السكر وارتفاعه', en: 'Low and high blood sugar' },
        paragraphs: [
          {
            ar: 'إذا كنت تستخدم الإنسولين أو بعض الحبوب، فقد يحدث انخفاض في السكر (رجفة، تعرّق، جوع، تشوّش). ارتفاع السكر الشديد قد يسبب جفافًا وغثيانًا وصعوبة تنفس في بعض الحالات، وهو حالة طارئة.',
            en: 'If you use insulin or certain tablets, blood sugar can drop (shakiness, sweating, hunger, confusion). Very high blood sugar can cause dehydration, vomiting, and breathing difficulty in some cases and is an emergency.',
          },
        ],
      },
    ],
    keyPoints: {
      ar: [
        'التشخيص يحتاج تحليل دم وتقييم الطبيب، وليس أعراضًا فقط.',
        'الغذاء المتوازن والحركة والدواء الموصوف أركان المتابعة.',
        'افحص قدميك وعينيك والكلى بانتظام.',
        'أعراض انخفاض السكر تستدعي سكرًا سريعًا وطلب مساعدة عند عدم التحسن.',
      ],
      en: [
        'Diagnosis needs a blood test and medical review, not symptoms alone.',
        'Balanced meals, activity, and prescribed medicine are the foundations of care.',
        'Check your feet, eyes, and kidneys regularly.',
        'Low blood sugar needs fast-acting sugar and help if it does not improve.',
      ],
    },
    seekCare: {
      ar: [
        'غثيان وقيء أو تنفس سريع عميق أو رائحة فاكهية في النفس أو الخمول الشديد.',
        'انخفاض في السكر لا يتحسن بعد تناول سكر سريع، أو فقدان للوعي.',
        'جرح في القدم لا يلتئم أو يظهر فيه احمرار أو تورم أو إفرازات.',
      ],
      en: [
        'Vomiting, deep rapid breathing, fruity-smelling breath, or severe drowsiness.',
        'Low blood sugar that does not improve after fast sugar, or fainting.',
        'A foot wound that is not healing, or redness, swelling, or discharge.',
      ],
    },
    sources: [
      {
        title: { ar: 'منظمة الصحة العالمية: داء السكري', en: 'WHO: Diabetes' },
        url: 'https://www.who.int/news-room/fact-sheets/detail/diabetes',
      },
      {
        title: {
          ar: 'المعهد الوطني الأمريكي للسكري وأمراض الكلى والهضم: السكري',
          en: 'NIDDK: Diabetes',
        },
        url: 'https://www.niddk.nih.gov/health-information/diabetes',
      },
    ],
  },
  {
    slug: 'headache',
    category: { ar: 'صحة الأعصاب', en: 'Brain & nerves' },
    title: {
      ar: 'الصداع: متى يكون عارضًا بسيطًا ومتى يستدعي الطبيب؟',
      en: 'Headache: when it is simple and when it needs a doctor',
    },
    summary: {
      ar: 'أكثر حالات الصداع شائعة لكنها ليست كلها متشابهة. تعرّف على الأنواع الشائعة، وخطوات عملية للتخفيف، وعلامات لا تُنتظر.',
      en: 'Most headaches are common, but they are not all alike. Learn the usual patterns, practical ways to ease them, and warning signs that should not wait.',
    },
    image: '/images/articles/headache.jpg',
    imageAlt: {
      ar: 'امرأة تضع يدها على صدغيها مع إحساس بصداع',
      en: 'A woman holding her temples with a headache',
    },
    publishedAt: '2026-12-01',
    readMinutes: 5,
    intro: {
      ar: 'الصداع من أكثر الأسباب انتشارًا لمراجعة العيادات. غالبًا ما يكون شدّيًا بسيطًا مرتبطًا بالإجهاد أو قلة النوم أو الجفاف، لكن بعض الأنماط تستدعي تقييمًا طبيًا عاجلًا.',
      en: 'Headache is one of the most common reasons people consult a clinician. Many are simple tension-type headaches linked to stress, poor sleep, or dehydration, but some patterns need urgent medical assessment.',
    },
    sections: [
      {
        heading: { ar: 'أنواع شائعة', en: 'Common patterns' },
        paragraphs: [
          {
            ar: 'الصداع التوتري شائع ويوصف بضغط أو شدّ حول الرأس. الصداع النصفي غالبًا على جانب واحد ونابض، وقد يصاحبه غثيان وحساسية للضوء أو الصوت. الصداع العنقودي أقل شيوعًا وأشد إيلامًا.',
            en: 'Tension-type headache is common and often feels like pressure or tightness around the head. Migraine is usually throbbing and on one side, sometimes with nausea and sensitivity to light or sound. Cluster headache is less common and much more severe.',
          },
        ],
      },
      {
        heading: { ar: 'خطوات قد تساعد', en: 'Steps that may help' },
        paragraphs: [
          {
            ar: 'اشرب ماءً كافيًا، لا تُهمل الوجبات، ونم بانتظام. جرّب فترات راحة قصيرة من الشاشات، وضع كمادة باردة على الجبهة، وخفّض الإجهاد إن أمكن. دوّن وقت الصداع وما سبقه لتفهم النمط مع طبيبك.',
            en: 'Drink enough water, do not skip meals, and keep regular sleep hours. Take short breaks from screens, try a cold compress on the forehead, and reduce stress where possible. Note when headaches happen and what preceded them so you can review the pattern with your clinician.',
          },
        ],
      },
      {
        heading: { ar: 'احذر الإفراط في المسكنات', en: 'Beware of overusing painkillers' },
        paragraphs: [
          {
            ar: 'تناول المسكنات لأيام كثيرة في الشهر قد يؤدي إلى «صداع فرط الاستخدام» الذي يزيد الحالات سوءًا. لا تجعلها عادة يومية، واستشر الطبيب إذا احتجت إليها كثيرًا.',
            en: 'Using painkillers on many days each month can cause medication-overuse headache, which makes headaches worse. Do not make them a daily habit, and seek advice if you need them often.',
          },
        ],
      },
      {
        heading: { ar: 'متى يكون الصداع علامة إنذار؟', en: 'When a headache is a warning sign' },
        paragraphs: [
          {
            ar: 'صداع مفاجئ شديد جدًا وكأنه «ضربة برق»، أو صداع مع حمّى وتيبّس رقبة، أو بعد إصابة في الرأس، أو مع ضعف أو تنميل أو اضطراب كلام أو فقدان رؤية، أو صداع جديد ومتغير بعد الخمسين — كلها أسباب لطلب رعاية عاجلة.',
            en: 'A sudden, extremely severe “thunderclap” headache; headache with fever and a stiff neck; headache after a head injury; headache with weakness, numbness, trouble speaking, or vision loss; or a new or changing headache after age 50 — all are reasons to seek urgent care.',
          },
        ],
      },
    ],
    keyPoints: {
      ar: [
        'معظم الصداع شدّي ويمكن أن يستفيد من الماء والنوم وتنظيم الوجبات.',
        'دوّن الأعراض والمحفزات لتفهم النمط مع طبيبك.',
        'الإفراط في المسكنات قد يزيد الصداع سوءًا.',
        'الصداع المفاجئ الشديد أو مع أعراض عصبية يستدعي الرعاية العاجلة فورًا.',
      ],
      en: [
        'Most headaches are tension-type and may improve with water, sleep, and regular meals.',
        'Keep a note of symptoms and triggers to review with your clinician.',
        'Overusing painkillers can make headaches worse.',
        'A sudden severe headache or one with neurological symptoms needs urgent care.',
      ],
    },
    seekCare: {
      ar: [
        'صداع شديد مفاجئ خلال ثوانٍ أو دقائق.',
        'صداع مع حمّى وتيبّس في الرقبة أو طفح جلدي.',
        'ضعف أو تنميل في الوجه أو الأطراف، أو اضطراب في الكلام أو الرؤية.',
        'صداع بعد ضربة على الرأس أو مع تشوّش أو فقدان وعي.',
      ],
      en: [
        'A severe headache that peaks within seconds or minutes.',
        'Headache with fever and a stiff neck, or with a rash.',
        'Weakness or numbness in the face or limbs, or trouble speaking or seeing.',
        'Headache after a head injury, or with confusion or loss of consciousness.',
      ],
    },
    sources: [
      {
        title: { ar: 'منظمة الصحة العالمية: اضطرابات الصداع', en: 'WHO: Headache disorders' },
        url: 'https://www.who.int/news-room/fact-sheets/detail/headache-disorders',
      },
      {
        title: { ar: 'هيئة الصحة البريطانية: الصداع النصفي', en: 'NHS: Migraine' },
        url: 'https://www.nhs.uk/conditions/migraine/',
      },
      {
        title: {
          ar: 'المعهد الوطني الأمريكي للاضطرابات العصبية: الصداع',
          en: 'NINDS: Headache',
        },
        url: 'https://www.ninds.nih.gov/health-information/disorders/headache',
      },
    ],
  },
  {
    slug: 'checkup',
    category: { ar: 'الطب الوقائي', en: 'Preventive care' },
    title: {
      ar: 'الفحص الدوري: ما فائدته وما الذي يستحق المتابعة؟',
      en: 'Routine checkups: what helps and what is worth following up',
    },
    summary: {
      ar: 'الفحص الدوري ليس قائمة تحاليل متطابقة للجميع. تعرّف على ما يُناقش عادة مع طبيبك، وكيف تحوّل الفحص إلى خطوة صحية مفيدة.',
      en: 'A routine checkup is not the same list of tests for everyone. Learn what is usually discussed, and how to make a checkup a useful health step.',
    },
    image: '/images/articles/checkup.jpg',
    imageAlt: {
      ar: 'طبيب يتحدث مع مريض خلال موعد فحص دوري',
      en: 'A doctor talking with a patient during a routine visit',
    },
    publishedAt: '2026-12-08',
    readMinutes: 5,
    intro: {
      ar: 'الفحص الدوري فرصة للمراجعة والوقاية، وليس مجرد تحاليل تُطلب بالجملة. القرار الصحيح لما تحتاجه يعتمد على عمرك وتاريخك الصحي والعائلي وأعراضك.',
      en: 'A routine checkup is an opportunity to review your health and prevent problems, not just a batch of tests. What you need depends on your age, personal and family history, and symptoms.',
    },
    sections: [
      {
        heading: { ar: 'ماذا يُناقش في الفحص؟', en: 'What a checkup can cover' },
        paragraphs: [
          {
            ar: 'غالبًا يشمل قياس ضغط الدم والوزن، ومراجعة الأدوية والحساسية، ومناقشة التطعيمات، وتقييم عوامل الخطر مثل التدخين والتوتر والنوم. قد يقترح الطبيب فحوصات بحسب العمر والجنس — مثل سكر الدم أو الكوليسترول أو فحوصات السرطان المناسبة.',
            en: 'It often includes measuring blood pressure and weight, reviewing medicines and allergies, discussing vaccines, and assessing risk factors such as smoking, stress, and sleep. Your clinician may suggest tests based on your age and sex — such as blood sugar, cholesterol, or appropriate cancer screening.',
          },
        ],
      },
      {
        heading: { ar: 'لا تشترِ فحوصات بلا سبب', en: 'Do not buy tests without a reason' },
        paragraphs: [
          {
            ar: 'حزم الفحوصات الشاملة أو الأشعة التسويقية قد تجرّ مخاوف ونتائج غير مهمة. اسأل: لماذا هذا الفحص؟ وما الذي سيتغير إذا ظهرت النتيجة؟',
            en: 'Package checkups or marketed scans can create anxiety and unimportant findings. Ask: why this test, and what would change if the result is abnormal?',
          },
        ],
      },
      {
        heading: { ar: 'استعد لزيارتك', en: 'Prepare for your visit' },
        paragraphs: [
          {
            ar: 'اكتب أدويتك وجرعاتها، وأي أعراض جديدة، وأسئلتك. اصطحب نتائجك السابقة. الطبيب الجيد يحب أن يفهم قصة صحتك، لا أن يقرأ تحليلًا واحدًا فقط.',
            en: 'Write down your medicines and doses, any new symptoms, and your questions. Bring previous results. A good consultation is about understanding your health story, not reading one test in isolation.',
          },
        ],
      },
      {
        heading: { ar: 'المتابعة بعد الفحص', en: 'Following up on results' },
        paragraphs: [
          {
            ar: 'النتائج غير الطبيعية الطفيفة قد تحتاج إعادة قياس لا علاجًا. أما النتائج الواضحة أو الأعراض المقلقة فتحتاج خطة متابعة. لا تؤجل العودة لمناقشة النتائج.',
            en: 'Slightly abnormal results may need a repeat test rather than treatment. Clearly abnormal results or concerning symptoms need a follow-up plan. Do not delay reviewing the results with your clinician.',
          },
        ],
      },
    ],
    keyPoints: {
      ar: [
        'الفحص الدوري مُخصص لعمرك وعوامل خطرك وليس قائمة موحدة.',
        'اسأل عن فائدة كل فحص قبل القيام به.',
        'اصطحب قائمة أدويتك وأسئلتك إلى الموعد.',
        'النتائج تحتاج متابعة وتفسيرًا، لا قراءة متسرعة.',
      ],
      en: [
        'A checkup is tailored to your age and risk factors, not one fixed list.',
        'Ask what each test is for before doing it.',
        'Bring your medicine list and your questions to the visit.',
        'Results need follow-up and interpretation, not a rushed reading.',
      ],
    },
    seekCare: {
      ar: [
        'أعراض جديدة أو متفاقمة لا تنتظر موعد الفحص الدوري.',
        'ألم صدر، ضيق نفس، أو أعراض جلطة مثل ضعف مفاجئ أو اضطراب كلام.',
        'نتيجة تحليل مقلقة مع أعراض أو دون تفسير واضح.',
      ],
      en: [
        'New or worsening symptoms should not wait for a routine visit.',
        'Chest pain, shortness of breath, or stroke signs such as sudden weakness or trouble speaking.',
        'A concerning result with symptoms, or one that has not been explained.',
      ],
    },
    sources: [
      {
        title: { ar: 'هيئة الصحة البريطانية: الفحص الصحي', en: 'NHS: NHS Health Check' },
        url: 'https://www.nhs.uk/conditions/nhs-health-check/',
      },
      {
        title: {
          ar: 'فرقة الخدمات الوقائية الأمريكية: التوصيات',
          en: 'US Preventive Services Task Force: Recommendations',
        },
        url: 'https://www.uspreventiveservicestaskforce.org/uspstf/',
      },
      {
        title: { ar: 'منظمة الصحة العالمية: تعزيز الصحة', en: 'WHO: Health promotion' },
        url: 'https://www.who.int/health-topics/health-promotion',
      },
    ],
  },
];

export function localizeHealthArticle(article: StaticHealthArticle, locale: Locale): LocalizedHealthArticle {
  const pick = (value: Bilingual) => (locale === 'ar' ? value.ar : value.en);
  return {
    slug: article.slug,
    category: pick(article.category),
    title: pick(article.title),
    summary: pick(article.summary),
    image: article.image,
    imageAlt: pick(article.imageAlt),
    publishedAt: article.publishedAt,
    readMinutes: article.readMinutes,
    intro: pick(article.intro),
    sections: article.sections.map((section) => ({
      heading: pick(section.heading),
      paragraphs: section.paragraphs.map(pick),
    })),
    keyPoints: locale === 'ar' ? article.keyPoints.ar : article.keyPoints.en,
    seekCare: locale === 'ar' ? article.seekCare.ar : article.seekCare.en,
    sources: article.sources.map((source) => ({ title: pick(source.title), url: source.url })),
  };
}

export function getStaticHealthArticles(locale: Locale): LocalizedHealthArticle[] {
  return [...staticHealthArticles]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .map((article) => localizeHealthArticle(article, locale));
}

export function getStaticHealthArticle(slug: string, locale: Locale): LocalizedHealthArticle | null {
  const article = staticHealthArticles.find((item) => item.slug === slug);
  return article ? localizeHealthArticle(article, locale) : null;
}

/** Shape of a persisted HealthArticle row used by the public template. */
export interface DbHealthArticleRecord {
  slug: string;
  locale: string;
  title: string;
  summary: string;
  body: string;
  category: string;
  coverImageUrl: string | null;
  coverImageAlt: string | null;
  readMinutes: number | null;
  keyPoints: unknown;
  seekCare: unknown;
  sourceReferences: unknown;
  publishedAt: Date | string | null;
  updatedAt?: Date | string | null;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : [];
}

function sourceList(value: unknown): Array<{ title: string; url: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const record = item as { title?: unknown; url?: unknown };
    if (typeof record.title !== 'string' || typeof record.url !== 'string') return [];
    return [{ title: record.title, url: record.url }];
  });
}

/**
 * Plain-text/Markdown-lite body parsing for admin-authored articles.
 * Optional `## Heading` lines create sections; everything else becomes
 * paragraphs separated by blank lines, matching the editorial template.
 */
export function parseHealthArticleBody(body: string): {
  sections: Array<{ heading: string; paragraphs: string[] }>;
  paragraphs: string[];
} {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const sections: Array<{ heading: string; paragraphs: string[] }> = [];
  const lead: string[] = [];
  let current: { heading: string; lines: string[] } | null = null;

  const pushCurrent = () => {
    if (!current) return;
    const paragraphs = current.lines
      .join('\n')
      .split(/\n{2,}/)
      .map((value) => value.trim())
      .filter(Boolean);
    if (paragraphs.length) sections.push({ heading: current.heading, paragraphs });
    current = null;
  };

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading) {
      pushCurrent();
      current = { heading: heading[1], lines: [] };
    } else if (current) {
      current.lines.push(line);
    } else {
      lead.push(line);
    }
  }
  pushCurrent();

  const paragraphs = lead
    .join('\n')
    .split(/\n{2,}/)
    .map((value) => value.trim())
    .filter(Boolean);
  return { sections, paragraphs };
}

export function dbHealthArticleToLocalized(article: DbHealthArticleRecord): LocalizedHealthArticle {
  const parsed = parseHealthArticleBody(article.body);
  return {
    slug: article.slug,
    category: article.category,
    title: article.title,
    summary: article.summary,
    image: article.coverImageUrl || '/images/articles/checkup.jpg',
    imageAlt: article.coverImageAlt || article.title,
    publishedAt: article.publishedAt ? new Date(article.publishedAt).toISOString() : new Date().toISOString(),
    readMinutes: article.readMinutes ?? Math.max(1, Math.round(article.body.split(/\s+/).length / 200)),
    intro: parsed.paragraphs.length > 0 && parsed.sections.length > 0 ? parsed.paragraphs.join('\n\n') : '',
    sections: parsed.sections,
    keyPoints: stringList(article.keyPoints),
    seekCare: stringList(article.seekCare),
    sources: sourceList(article.sourceReferences),
  };
}

export function formatHealthArticleDate(value: string | Date | null | undefined, locale: Locale): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(`${value}T00:00:00Z`) : value;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'UTC',
    numberingSystem: 'latn',
  }).format(date);
}
