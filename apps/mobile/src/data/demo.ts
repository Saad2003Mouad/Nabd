export type Doctor = {
  id: string;
  name: string;
  specialty: string;
  title: string;
  rating: number;
  reviews: number;
  experience: number;
  fee: number;
  currency: string;
  city: string;
  organization: string;
  bio: string;
  languages: string[];
  nextSlot: string;
  verified: boolean;
  initials: string;
};

export const doctors: Doctor[] = [
  {
    id: 'doctor-1',
    name: 'د. سارة العبسي',
    specialty: 'طب الأسرة',
    title: 'استشارية طب الأسرة',
    rating: 4.9,
    reviews: 184,
    experience: 12,
    fee: 8000,
    currency: 'ر.ي',
    city: 'صنعاء · حدة',
    organization: 'مركز نبض الطبي',
    bio: 'استشارية طب الأسرة مع خبرة في إدارة الأمراض المزمنة والرعاية الوقائية. تتبع نهجًا يركز على المريض ويجمع بين الطب الدقيق والتثقيف الصحي.',
    languages: ['العربية', 'الإنجليزية'],
    nextSlot: 'اليوم · 4:30 م',
    verified: true,
    initials: 'سع',
  },
  {
    id: 'doctor-2',
    name: 'د. أحمد الحداد',
    specialty: 'القلب',
    title: 'استشاري أمراض القلب',
    rating: 4.8,
    reviews: 142,
    experience: 15,
    fee: 12000,
    currency: 'ر.ي',
    city: 'صنعاء · السبعين',
    organization: 'مستشفى راحة',
    bio: 'استشاري قلب وأوعية دموية، متخصص في الوقاية الثانوية وارتفاع ضغط الدم وعدم انتظام النبض.',
    languages: ['العربية'],
    nextSlot: 'غدًا · 9:00 ص',
    verified: true,
    initials: 'أح',
  },
  {
    id: 'doctor-3',
    name: 'د. مريم الشامي',
    specialty: 'الأطفال',
    title: 'استشارية طب الأطفال',
    rating: 4.9,
    reviews: 231,
    experience: 10,
    fee: 7000,
    currency: 'ر.ي',
    city: 'صنعاء · حدة',
    organization: 'مركز نبض الطبي',
    bio: 'رعاية حديثي الولادة ونمو الطفل والتغذية والتحصين، مع متابعة دقيقة للتاريخ المرضي لكل طفل.',
    languages: ['العربية', 'الإنجليزية'],
    nextSlot: 'اليوم · 6:00 م',
    verified: true,
    initials: 'مش',
  },
  {
    id: 'doctor-4',
    name: 'د. نور القدسي',
    specialty: 'الصحة النفسية',
    title: 'أخصائية الطب النفسي',
    rating: 4.9,
    reviews: 96,
    experience: 8,
    fee: 10000,
    currency: 'ر.ي',
    city: 'عن بُعد',
    organization: 'عيادة السلام التخصصية',
    bio: 'علاج القلق والاكتئاب واضطرابات النوم عبر جلسات آمنة وسرية، حضوريًا أو عن بُعد.',
    languages: ['العربية', 'الإنجليزية'],
    nextSlot: 'غدًا · 11:00 ص',
    verified: true,
    initials: 'نق',
  },
  {
    id: 'doctor-5',
    name: 'د. يوسف الريمي',
    specialty: 'الباطنة',
    title: 'استشاري الطب الباطني',
    rating: 4.7,
    reviews: 118,
    experience: 14,
    fee: 9000,
    currency: 'ر.ي',
    city: 'عدن · المنصورة',
    organization: 'عيادة السلام التخصصية',
    bio: 'إدارة السكري وأمراض الغدد والجهاز الهضمي، مع خطة علاج مكتوبة ومتابعة عن بُعد.',
    languages: ['العربية'],
    nextSlot: 'الخميس · 10:00 ص',
    verified: true,
    initials: 'ير',
  },
  {
    id: 'doctor-6',
    name: 'د. هدى الشرعبي',
    specialty: 'النساء والولادة',
    title: 'استشارية النساء والولادة',
    rating: 4.9,
    reviews: 204,
    experience: 13,
    fee: 11000,
    currency: 'ر.ي',
    city: 'صنعاء · الحصبة',
    organization: 'مستشفى راحة',
    bio: 'رعاية الحمل والولادة وصحة المرأة، مع احترام الخصوصية ومشاركة القرار العلاجي.',
    languages: ['العربية'],
    nextSlot: 'اليوم · 5:15 م',
    verified: true,
    initials: 'هش',
  },
];

export const specialties = [
  { id: 'family', name: 'طب الأسرة', icon: 'medkit-outline', count: 42 },
  { id: 'cardio', name: 'القلب', icon: 'heart-outline', count: 18 },
  { id: 'pediatrics', name: 'الأطفال', icon: 'happy-outline', count: 26 },
  { id: 'mental', name: 'الصحة النفسية', icon: 'leaf-outline', count: 12 },
  { id: 'internal', name: 'الباطنة', icon: 'body-outline', count: 22 },
  { id: 'women', name: 'النساء والولادة', icon: 'woman-outline', count: 15 },
];

export type Appointment = {
  id: string;
  doctor: string;
  specialty: string;
  organization: string;
  branch: string;
  date: string;
  time: string;
  status: 'upcoming' | 'completed' | 'cancelled';
  type: 'in-person' | 'video';
  reference: string;
};

export const appointments: Appointment[] = [
  {
    id: 'apt-1',
    doctor: 'د. سارة العبسي',
    specialty: 'طب الأسرة',
    organization: 'مركز نبض الطبي',
    branch: 'فرع حدة',
    date: 'اليوم',
    time: '4:30 م',
    status: 'upcoming',
    type: 'in-person',
    reference: 'NBD-APT-1042',
  },
  {
    id: 'apt-2',
    doctor: 'د. مريم الشامي',
    specialty: 'الأطفال',
    organization: 'مركز نبض الطبي',
    branch: 'فرع حدة',
    date: 'الخميس 17 ديسمبر',
    time: '11:00 ص',
    status: 'upcoming',
    type: 'video',
    reference: 'NBD-APT-1051',
  },
  {
    id: 'apt-3',
    doctor: 'د. سارة العبسي',
    specialty: 'طب الأسرة',
    organization: 'مركز نبض الطبي',
    branch: 'فرع حدة',
    date: '2 نوفمبر 2026',
    time: '10:00 ص',
    status: 'completed',
    type: 'in-person',
    reference: 'NBD-APT-0987',
  },
  {
    id: 'apt-4',
    doctor: 'د. أحمد الحداد',
    specialty: 'القلب',
    organization: 'مستشفى راحة',
    branch: 'الفرع الرئيسي',
    date: '14 سبتمبر 2026',
    time: '9:30 ص',
    status: 'completed',
    type: 'in-person',
    reference: 'NBD-APT-0912',
  },
  {
    id: 'apt-5',
    doctor: 'د. يوسف الريمي',
    specialty: 'الباطنة',
    organization: 'عيادة السلام التخصصية',
    branch: 'فرع عدن',
    date: '3 أغسطس 2026',
    time: '1:00 م',
    status: 'cancelled',
    type: 'video',
    reference: 'NBD-APT-0884',
  },
];

export type RecordEntry = {
  id: string;
  date: string;
  type: 'visit' | 'lab' | 'prescription' | 'imaging';
  title: string;
  doctor: string;
  organization: string;
  summary: string;
  status: string;
  attachments?: number;
};

export const records: RecordEntry[] = [
  {
    id: 'rec-1',
    date: '2 نوفمبر 2026',
    type: 'visit',
    title: 'متابعة ضغط الدم',
    doctor: 'د. سارة العبسي',
    organization: 'مركز نبض الطبي',
    summary: 'الضغط 128/82. الاستمرار على نفس الجرعة مع تقليل الملح ومتابعة أسبوعية للقياس المنزلي.',
    status: 'موقّع',
    attachments: 1,
  },
  {
    id: 'rec-2',
    date: '2 نوفمبر 2026',
    type: 'lab',
    title: 'صورة دم كاملة + سكر صائم',
    doctor: 'د. سارة العبسي',
    organization: 'مركز نبض الطبي',
    summary: 'الهيموغلوبين 13.2، السكر الصائم 96 mg/dL. كل القيم داخل المعدل الطبيعي.',
    status: 'جاهز',
    attachments: 2,
  },
  {
    id: 'rec-3',
    date: '14 سبتمبر 2026',
    type: 'prescription',
    title: 'أملوديبين 5mg',
    doctor: 'د. أحمد الحداد',
    organization: 'مستشفى راحة',
    summary: 'قرص واحد يوميًا صباحًا لمدة 30 يومًا. إعادة التقييم بعد أسبوعين.',
    status: 'نشطة',
  },
  {
    id: 'rec-4',
    date: '20 يوليو 2026',
    type: 'imaging',
    title: 'تخطيط قلب كهربائي',
    doctor: 'د. أحمد الحداد',
    organization: 'مستشفى راحة',
    summary: 'إيقاع جيبي طبيعي، لا تغييرات إقفارية حادة. معدل النبض 74.',
    status: 'جاهز',
    attachments: 1,
  },
];

export type Conversation = {
  id: string;
  name: string;
  role: string;
  initials: string;
  lastMessage: string;
  time: string;
  unread: number;
  online: boolean;
};

export const conversations: Conversation[] = [
  {
    id: 'chat-1',
    name: 'د. سارة العبسي',
    role: 'طب الأسرة · مركز نبض الطبي',
    initials: 'سع',
    lastMessage: 'تذكير: موعدك اليوم 4:30 م. يرجى إحضار قراءات الضغط المنزلية.',
    time: '10:12 ص',
    unread: 2,
    online: true,
  },
  {
    id: 'chat-2',
    name: 'مركز نبض الطبي',
    role: 'الاستقبال',
    initials: 'نب',
    lastMessage: 'تم تأكيد موعدك يوم الخميس مع د. مريم الشامي.',
    time: 'أمس',
    unread: 0,
    online: true,
  },
  {
    id: 'chat-3',
    name: 'د. أحمد الحداد',
    role: 'القلب · مستشفى راحة',
    initials: 'أح',
    lastMessage: 'نتيجة تخطيط القلب سليمة، سنراجع الخطة في الزيارة القادمة.',
    time: 'الاثنين',
    unread: 0,
    online: false,
  },
];

export const chatMessages = [
  { id: 'm1', from: 'doctor' as const, text: 'أهلًا أمل، كيف حالك اليوم؟ هل التزمت بقياس الضغط صباحًا ومساءً؟', time: '9:58 ص' },
  { id: 'm2', from: 'patient' as const, text: 'أهلًا دكتورة، نعم. القراءات آخر أسبوع بين 125/80 و135/85.', time: '10:03 ص' },
  { id: 'm3', from: 'doctor' as const, text: 'ممتاز، هذا ضمن النطاق المستهدف. استمري على تقليل الملح والمشي 20 دقيقة يوميًا.', time: '10:06 ص' },
  { id: 'm4', from: 'doctor' as const, text: 'تذكير: موعدك اليوم 4:30 م. يرجى إحضار قراءات الضغط المنزلية.', time: '10:12 ص' },
];

export const organizations = [
  { id: 'org-1', name: 'مركز نبض الطبي', type: 'مركز طبي', city: 'صنعاء · حدة', doctors: 18, rating: 4.9, verified: true, initials: 'نب' },
  { id: 'org-2', name: 'مستشفى راحة', type: 'مستشفى', city: 'صنعاء · السبعين', doctors: 42, rating: 4.8, verified: true, initials: 'رح' },
  { id: 'org-3', name: 'عيادة السلام التخصصية', type: 'عيادة', city: 'عدن · المنصورة', doctors: 9, rating: 4.8, verified: true, initials: 'سل' },
];

export const healthTips = [
  { id: 'tip-1', title: 'قياس الضغط الصحيح', body: 'اجلس 5 دقائق قبل القياس، والذراع في مستوى القلب، وسجّل القراءتين صباحًا ومساءً.', icon: 'pulse-outline' },
  { id: 'tip-2', title: 'ترطيب في الشتاء', body: 'لا تنسَ شرب الماء حتى دون عطش. 8 أكواب موزعة على اليوم تكفي لمعظم البالغين.', icon: 'water-outline' },
  { id: 'tip-3', title: 'نوم منتظم', body: '7–9 ساعات في توقيت ثابت تحسّن ضغط الدم والمناعة والتركيز.', icon: 'moon-outline' },
];
