import { addDays, atTime } from './format';

export type DemoOrganization = {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  type: 'CLINIC' | 'HOSPITAL' | 'LABORATORY' | 'IMAGING_CENTER' | 'MEDICAL_CENTER';
  typeLabel: string;
  city: string;
  area: string;
  rating: number;
  reviews: number;
  doctors: number;
  services: number;
  verified: boolean;
  description: string;
  tags: string[];
  accent: string;
};

export type DemoDoctor = {
  id: string;
  name: string;
  nameEn: string;
  title: string;
  specialty: string;
  specialtyEn: string;
  organization: string;
  organizationSlug: string;
  branch: string;
  city: string;
  rating: number;
  reviews: number;
  experience: number;
  languages: string[];
  fee: number;
  nextSlot: string;
  verified: boolean;
  bio: string;
  services: string[];
  accent: string;
  photo: string;
  photoPosition?: string;
  sponsored?: boolean;
};

const today = new Date();

export const demoOrganizations: DemoOrganization[] = [
  {
    id: 'org_nabd_demo',
    slug: 'nabd-demo-clinic',
    name: 'مركز نبض الطبي',
    nameEn: 'NABD Medical Center',
    type: 'MEDICAL_CENTER',
    typeLabel: 'مركز طبي',
    city: 'صنعاء',
    area: 'حدة',
    rating: 4.9,
    reviews: 218,
    doctors: 18,
    services: 32,
    verified: true,
    description: 'رعاية متكاملة تجمع الطب العام والأسرة والقلب والأطفال في بيئة رقمية واحدة.',
    tags: ['طب الأسرة', 'القلب', 'الأطفال', 'مختبر'],
    accent: 'from-blue-100 to-blue-50',
  },
  {
    id: 'org_raha',
    slug: 'raha-hospital',
    name: 'مستشفى راحة',
    nameEn: 'Raha Hospital',
    type: 'HOSPITAL',
    typeLabel: 'مستشفى',
    city: 'صنعاء',
    area: 'الستين',
    rating: 4.7,
    reviews: 164,
    doctors: 42,
    services: 58,
    verified: true,
    description: 'مستشفى خاص بخدمات الطوارئ والجراحة والباطنة والعناية المركزة.',
    tags: ['طوارئ', 'جراحة', 'باطنة', 'عناية'],
    accent: 'from-red-50 to-slate-50',
  },
  {
    id: 'org_salam',
    slug: 'salam-specialist',
    name: 'عيادة السلام التخصصية',
    nameEn: 'Salam Specialist Clinic',
    type: 'CLINIC',
    typeLabel: 'عيادة تخصصية',
    city: 'عدن',
    area: 'المنصورة',
    rating: 4.8,
    reviews: 97,
    doctors: 9,
    services: 16,
    verified: true,
    description: 'عيادات تخصصية في الجلدية والتجميل والصحة النفسية والعلاج الطبيعي.',
    tags: ['جلدية', 'نفسية', 'تجميل'],
    accent: 'from-blue-50 to-slate-50',
  },
  {
    id: 'org_ameen_lab',
    slug: 'ameen-lab',
    name: 'مختبر أمين الطبي',
    nameEn: 'Ameen Medical Lab',
    type: 'LABORATORY',
    typeLabel: 'مختبر طبي',
    city: 'تعز',
    area: 'الحوبان',
    rating: 4.6,
    reviews: 73,
    doctors: 4,
    services: 24,
    verified: true,
    description: 'تحاليل مخبرية دقيقة مع سحب عينات من المنزل وتقارير رقمية.',
    tags: ['تحاليل', 'سحب منزلي', 'تقارير'],
    accent: 'from-emerald-50 to-slate-50',
  },
  {
    id: 'org_scan',
    slug: 'scan-imaging',
    name: 'مركز سكان للأشعة',
    nameEn: 'Scan Imaging Center',
    type: 'IMAGING_CENTER',
    typeLabel: 'مركز أشعة',
    city: 'صنعاء',
    area: 'شارع تعز',
    rating: 4.8,
    reviews: 61,
    doctors: 6,
    services: 14,
    verified: true,
    description: 'أشعة رنين وأشعة مقطعية وسونار مع تقارير استشاريين.',
    tags: ['رنين', 'مقطعية', 'سونار'],
    accent: 'from-blue-50 to-blue-100/50',
  },
  {
    id: 'org_shifa',
    slug: 'shifa-family',
    name: 'عيادة الشفاء للطب الأسرة',
    nameEn: 'Shifa Family Clinic',
    type: 'CLINIC',
    typeLabel: 'عيادة',
    city: 'إب',
    area: 'المشهد',
    rating: 4.5,
    reviews: 54,
    doctors: 5,
    services: 11,
    verified: false,
    description: 'رعاية أولية وطب أسرة ومتابعة الأمراض المزمنة.',
    tags: ['طب الأسرة', 'مزمن', 'أطفال'],
    accent: 'from-amber-50 to-slate-50',
  },
];

export const demoDoctors: DemoDoctor[] = [
  {
    id: 'doc_sara',
    name: 'د. سارة العبسي',
    nameEn: 'Dr. Sara Alabsi',
    title: 'استشارية طب الأسرة',
    specialty: 'طب الأسرة',
    specialtyEn: 'Family Medicine',
    organization: 'مركز نبض الطبي',
    organizationSlug: 'nabd-demo-clinic',
    branch: 'الفرع الرئيسي — حدة',
    city: 'صنعاء',
    rating: 4.9,
    reviews: 126,
    experience: 12,
    languages: ['العربية', 'English'],
    fee: 8000,
    nextSlot: 'اليوم ٤:٣٠ م',
    verified: true,
    bio: 'استشارية طب أسرة بخبرة 12 عامًا في الرعاية الوقائية وإدارة الأمراض المزمنة وصحة المرأة.',
    services: ['استشارة طب أسرة', 'متابعة أمراض مزمنة', 'فحص شامل'],
    accent: 'from-blue-100 to-blue-50',
    photo: '/images/doctors/sara.jpg',
    photoPosition: 'center 20%',
  },
  {
    id: 'doc_ahmed',
    name: 'د. أحمد الحداد',
    nameEn: 'Dr. Ahmed Alhaddad',
    title: 'استشاري القلب والأوعية',
    specialty: 'القلب',
    specialtyEn: 'Cardiology',
    organization: 'مستشفى راحة',
    organizationSlug: 'raha-hospital',
    branch: 'المبنى الرئيسي',
    city: 'صنعاء',
    rating: 4.8,
    reviews: 98,
    experience: 16,
    languages: ['العربية', 'English'],
    fee: 12000,
    nextSlot: 'غدًا ٩:٠٠ ص',
    verified: true,
    bio: 'استشاري قلب وأوعية دموية، متخصص في ارتفاع ضغط الدم وقصور القلب والوقاية القلبية.',
    services: ['استشارة قلب', 'تخطيط القلب', 'متابعة ضغط الدم'],
    accent: 'from-red-50 to-slate-50',
    photo: '/images/doctors/ahmed.jpg',
    photoPosition: 'center 18%',
    sponsored: true,
  },
  {
    id: 'doc_mariam',
    name: 'د. مريم الشامي',
    nameEn: 'Dr. Mariam Alshami',
    title: 'أخصائية طب الأطفال',
    specialty: 'الأطفال',
    specialtyEn: 'Pediatrics',
    organization: 'مركز نبض الطبي',
    organizationSlug: 'nabd-demo-clinic',
    branch: 'الفرع الرئيسي — حدة',
    city: 'صنعاء',
    rating: 4.9,
    reviews: 143,
    experience: 9,
    languages: ['العربية'],
    fee: 7000,
    nextSlot: 'اليوم ٦:٠٠ م',
    verified: true,
    bio: 'أخصائية طب أطفال وحديثي الولادة، متابعة النمو والتطعيمات والأمراض التنفسية.',
    services: ['استشارة أطفال', 'متابعة نمو', 'تطعيمات'],
    accent: 'from-blue-50 to-slate-50',
    photo: '/images/doctors/mariam.jpg',
    photoPosition: 'center 16%',
  },
  {
    id: 'doc_khalid',
    name: 'د. خالد الصبري',
    nameEn: 'Dr. Khalid Alsabri',
    title: 'استشاري الجراحة العامة',
    specialty: 'الجراحة',
    specialtyEn: 'General Surgery',
    organization: 'مستشفى راحة',
    organizationSlug: 'raha-hospital',
    branch: 'المبنى الرئيسي',
    city: 'صنعاء',
    rating: 4.7,
    reviews: 81,
    experience: 18,
    languages: ['العربية', 'English'],
    fee: 15000,
    nextSlot: 'الأحد ١٠:٣٠ ص',
    verified: true,
    bio: 'استشاري جراحة عامة وجراحة المناظير، خبرة واسعة في جراحات البطن والفتق.',
    services: ['استشارة جراحة', 'جراحة مناظير', 'متابعة ما بعد العملية'],
    accent: 'from-slate-100 to-slate-50',
    photo: '/images/doctors/khalid.jpg',
    photoPosition: 'center 22%',
  },
  {
    id: 'doc_noor',
    name: 'د. نور القدسي',
    nameEn: 'Dr. Noor Alqudsi',
    title: 'أخصائية الصحة النفسية',
    specialty: 'الصحة النفسية',
    specialtyEn: 'Mental Health',
    organization: 'عيادة السلام التخصصية',
    organizationSlug: 'salam-specialist',
    branch: 'فرع المنصورة',
    city: 'عدن',
    rating: 4.9,
    reviews: 57,
    experience: 8,
    languages: ['العربية', 'English'],
    fee: 10000,
    nextSlot: 'غدًا ١١:٠٠ ص',
    verified: true,
    bio: 'أخصائية نفسية سريرية، تقديم دعم للقلق والاكتئاب والضغوط الحياتية بخصوصية تامة.',
    services: ['استشارة نفسية', 'جلسات متابعة', 'دعم القلق'],
    accent: 'from-blue-100 to-blue-50',
    photo: '/images/doctors/noor.jpg',
    photoPosition: 'center 24%',
  },
  {
    id: 'doc_lina',
    name: 'د. لينا المقطري',
    nameEn: 'Dr. Lina Almuqtari',
    title: 'أخصائية الجلدية',
    specialty: 'الجلدية',
    specialtyEn: 'Dermatology',
    organization: 'عيادة السلام التخصصية',
    organizationSlug: 'salam-specialist',
    branch: 'فرع المنصورة',
    city: 'عدن',
    rating: 4.8,
    reviews: 66,
    experience: 7,
    languages: ['العربية', 'English'],
    fee: 9000,
    nextSlot: 'اليوم ٥:٠٠ م',
    verified: true,
    bio: 'أخصائية أمراض جلدية وتجميل طبي، علاج حب الشباب والأكزيما والتصبغات.',
    services: ['استشارة جلدية', 'علاج حب الشباب', 'فحص شامات'],
    accent: 'from-blue-50 to-slate-50',
    photo: '/images/doctors/lina.jpg',
    photoPosition: 'center 18%',
  },
  {
    id: 'doc_yousef',
    name: 'د. يوسف الريمي',
    nameEn: 'Dr. Yousef Alrimi',
    title: 'استشاري الباطنة',
    specialty: 'الباطنة',
    specialtyEn: 'Internal Medicine',
    organization: 'مركز نبض الطبي',
    organizationSlug: 'nabd-demo-clinic',
    branch: 'الفرع الرئيسي — حدة',
    city: 'صنعاء',
    rating: 4.7,
    reviews: 74,
    experience: 14,
    languages: ['العربية'],
    fee: 9000,
    nextSlot: 'غدًا ٨:٣٠ ص',
    verified: true,
    bio: 'استشاري باطنة، متابعة السكري وضغط الدم وأمراض الجهاز الهضمي.',
    services: ['استشارة باطنة', 'متابعة سكري', 'فحص عام'],
    accent: 'from-slate-100 to-slate-50',
    photo: '/images/doctors/yousef.jpg',
    photoPosition: 'center 20%',
  },
  {
    id: 'doc_huda',
    name: 'د. هدى الشرعبي',
    nameEn: 'Dr. Huda Alsharabi',
    title: 'أخصائية النساء والولادة',
    specialty: 'النساء والولادة',
    specialtyEn: 'Obstetrics & Gynecology',
    organization: 'مستشفى راحة',
    organizationSlug: 'raha-hospital',
    branch: 'المبنى الرئيسي',
    city: 'صنعاء',
    rating: 4.9,
    reviews: 112,
    experience: 13,
    languages: ['العربية', 'English'],
    fee: 11000,
    nextSlot: 'اليوم ٧:٠٠ م',
    verified: true,
    bio: 'استشارية نساء وولادة، رعاية الحمل والولادة وصحة المرأة.',
    services: ['استشارة نساء', 'متابعة حمل', 'سونار'],
    accent: 'from-blue-100 to-blue-50',
    photo: '/images/doctors/huda.jpg',
    photoPosition: 'center 22%',
  },
];

export const demoSpecialties = [
  { name: 'طب الأسرة', nameEn: 'Family Medicine', count: 34, key: 'family' },
  { name: 'القلب', nameEn: 'Cardiology', count: 18, key: 'heart' },
  { name: 'الأطفال', nameEn: 'Pediatrics', count: 26, key: 'child' },
  { name: 'الباطنة', nameEn: 'Internal Medicine', count: 31, key: 'internal' },
  { name: 'الجلدية', nameEn: 'Dermatology', count: 14, key: 'skin' },
  { name: 'الصحة النفسية', nameEn: 'Mental Health', count: 11, key: 'mind' },
  { name: 'النساء والولادة', nameEn: 'Obstetrics', count: 16, key: 'women' },
  { name: 'الجراحة', nameEn: 'Surgery', count: 12, key: 'surgery' },
];

export const patientProfile = {
  name: 'أمل محمد الحميري',
  nameEn: 'Amal Mohammed Alhimiari',
  fileNumber: 'NBD-10428',
  phone: '+967 77 123 4567',
  email: 'patient@nabd.test',
  bloodType: 'O+',
  age: 32,
  city: 'صنعاء',
  memberSince: 'مايو 2025',
  allergies: ['البنسلين'],
  conditions: ['ارتفاع ضغط الدم'],
  medications: ['أملوديبين 5mg'],
};

export const patientAppointments = [
  {
    id: 'apt_1',
    doctor: 'د. سارة العبسي',
    specialty: 'طب الأسرة',
    organization: 'مركز نبض الطبي',
    branch: 'الفرع الرئيسي — حدة',
    date: atTime(addDays(today, 0), 16, 30),
    type: 'IN_PERSON',
    status: 'CONFIRMED',
    reason: 'متابعة ضغط الدم',
  },
  {
    id: 'apt_2',
    doctor: 'د. مريم الشامي',
    specialty: 'الأطفال',
    organization: 'مركز نبض الطبي',
    branch: 'الفرع الرئيسي — حدة',
    date: atTime(addDays(today, 8), 10, 0),
    type: 'IN_PERSON',
    status: 'PENDING',
    reason: 'متابعة تطعيم',
  },
  {
    id: 'apt_3',
    doctor: 'د. أحمد الحداد',
    specialty: 'القلب',
    organization: 'مستشفى راحة',
    branch: 'المبنى الرئيسي',
    date: atTime(addDays(today, -18), 9, 30),
    type: 'IN_PERSON',
    status: 'COMPLETED',
    reason: 'فحص قلب دوري',
  },
];

export const patientRecords = [
  {
    id: 'enc_1',
    date: atTime(addDays(today, -18), 9, 30),
    doctor: 'د. أحمد الحداد',
    specialty: 'القلب',
    organization: 'مستشفى راحة',
    diagnosis: 'ارتفاع ضغط الدم — مستقر',
    summary: 'الضغط 128/82، نبض منتظم. الاستمرار على الأملوديبين ومتابعة بعد 3 أشهر.',
    type: 'encounter',
  },
  {
    id: 'lab_1',
    date: atTime(addDays(today, -20), 8, 0),
    doctor: 'مختبر أمين الطبي',
    specialty: 'تحاليل',
    organization: 'مختبر أمين الطبي',
    diagnosis: 'صورة دم كاملة + سكر صائم',
    summary: 'الهيموغلوبين 12.8، السكر الصائم 96. النتائج ضمن المعدل الطبيعي.',
    type: 'lab',
  },
  {
    id: 'rx_1',
    date: atTime(addDays(today, -18), 10, 0),
    doctor: 'د. أحمد الحداد',
    specialty: 'القلب',
    organization: 'مستشفى راحة',
    diagnosis: 'وصفة طبية',
    summary: 'أملوديبين 5mg — قرص واحد يوميًا لمدة 90 يومًا.',
    type: 'prescription',
  },
  {
    id: 'img_1',
    date: atTime(addDays(today, -90), 11, 0),
    doctor: 'مركز سكان للأشعة',
    specialty: 'أشعة',
    organization: 'مركز سكان للأشعة',
    diagnosis: 'أشعة صدر',
    summary: 'لا توجد تغيرات التهابيه حادة. القلب بحجم طبيعي.',
    type: 'imaging',
  },
];

export const patientConsents = [
  {
    id: 'consent_1',
    organization: 'مستشفى راحة',
    scope: 'الزيارات والوصفات',
    grantedAt: atTime(addDays(today, -18), 9, 0),
    expiresAt: atTime(addDays(today, 72), 9, 0),
    status: 'ACTIVE',
  },
  {
    id: 'consent_2',
    organization: 'مختبر أمين الطبي',
    scope: 'نتائج المختبر فقط',
    grantedAt: atTime(addDays(today, -20), 8, 0),
    expiresAt: atTime(addDays(today, 40), 8, 0),
    status: 'ACTIVE',
  },
  {
    id: 'consent_3',
    organization: 'عيادة السلام التخصصية',
    scope: 'السجل الكامل',
    grantedAt: atTime(addDays(today, -120), 10, 0),
    expiresAt: atTime(addDays(today, -30), 10, 0),
    status: 'EXPIRED',
  },
];

export const patientNotifications = [
  { id: 'n1', title: 'تذكير بموعدك', body: 'موعدك مع د. سارة العبسي اليوم 4:30 م.', time: 'قبل ساعتين', unread: true },
  { id: 'n2', title: 'نتيجة تحليل جاهزة', body: 'نتائج صورة الدم الكاملة متاحة الآن.', time: 'أمس', unread: true },
  { id: 'n3', title: 'تم تأكيد الموعد', body: 'تم تأكيد موعدك مع د. مريم الشامي.', time: 'قبل 3 أيام', unread: false },
];

export type DoctorQueueItem = {
  id: string;
  time: string;
  patient: string;
  fileNumber: string;
  reason: string;
  status: 'WAITING' | 'IN_PROGRESS' | 'DONE' | 'UPCOMING';
  type: string;
};

export const doctorToday: DoctorQueueItem[] = [
  { id: 'q1', time: '09:00', patient: 'أمل الحميري', fileNumber: 'NBD-10428', reason: 'متابعة ضغط الدم', status: 'DONE', type: 'حضوري' },
  { id: 'q2', time: '09:30', patient: 'محمد الصلاحي', fileNumber: 'NBD-10311', reason: 'فحص شامل', status: 'DONE', type: 'حضوري' },
  { id: 'q3', time: '10:00', patient: 'هدى العزي', fileNumber: 'NBD-10502', reason: 'صداع متكرر', status: 'IN_PROGRESS', type: 'حضوري' },
  { id: 'q4', time: '10:30', patient: 'خالد الشرعبي', fileNumber: 'NBD-10290', reason: 'متابعة سكري', status: 'WAITING', type: 'حضوري' },
  { id: 'q5', time: '11:00', patient: 'ريم القاضي', fileNumber: 'NBD-10611', reason: 'استشارة عن بُعد', status: 'UPCOMING', type: 'عن بُعد' },
  { id: 'q6', time: '11:30', patient: 'عبدالله المطري', fileNumber: 'NBD-10188', reason: 'نتائج تحاليل', status: 'UPCOMING', type: 'حضوري' },
];

export const doctorStats = {
  todayCount: 14,
  completed: 8,
  waiting: 3,
  noShow: 1,
  avgVisit: 18,
  weekPatients: 62,
  pendingLabs: 5,
  pendingImaging: 2,
};

export const doctorPatientChart = {
  name: 'أمل محمد الحميري',
  nameEn: 'Amal Mohammed Alhimiari',
  fileNumber: 'NBD-10428',
  age: 32,
  gender: 'أنثى',
  phone: '+967 77 123 4567',
  bloodType: 'O+',
  allergies: ['البنسلين'],
  conditions: ['ارتفاع ضغط الدم'],
  medications: ['أملوديبين 5mg'],
  lastVisit: atTime(addDays(today, -18), 9, 30),
  vitals: [
    { label: 'ضغط الدم', value: '128/82', unit: 'mmHg', tone: 'normal' },
    { label: 'النبض', value: '78', unit: 'bpm', tone: 'normal' },
    { label: 'الحرارة', value: '36.8', unit: '°C', tone: 'normal' },
    { label: 'السكر الصائم', value: '96', unit: 'mg/dL', tone: 'normal' },
  ],
  timeline: [
    { date: atTime(addDays(today, -18), 9, 30), title: 'استشارة قلب', doctor: 'د. أحمد الحداد', summary: 'ضغط الدم مستقر. الاستمرار على العلاج.' },
    { date: atTime(addDays(today, -20), 8, 0), title: 'تحاليل مخبرية', doctor: 'مختبر أمين', summary: 'صورة دم كاملة وسكر صائم — طبيعية.' },
    { date: atTime(addDays(today, -90), 11, 0), title: 'أشعة صدر', doctor: 'مركز سكان', summary: 'لا توجد تغيرات حادة.' },
  ],
};

export const organizationBranches = [
  { id: 'b1', name: 'الفرع الرئيسي — حدة', city: 'صنعاء', address: 'شارع حدة، أمام مستشفى النور', phone: '+967 1 234 567', staff: 18, doctors: 9, status: 'نشط' },
  { id: 'b2', name: 'فرع السبعين', city: 'صنعاء', address: 'شارع السبعين، جوار البنك اليمني', phone: '+967 1 234 568', staff: 11, doctors: 5, status: 'نشط' },
  { id: 'b3', name: 'فرع عدن — المنصورة', city: 'عدن', address: 'المنصورة، شارع الميناء', phone: '+967 2 345 678', staff: 7, doctors: 4, status: 'قيد التجهيز' },
];

export const organizationStaff = [
  { id: 's1', name: 'د. سارة العبسي', role: 'مالك المؤسسة / طبيبة', email: 'owner@nabd.test', status: 'ACTIVE', lastActive: 'الآن' },
  { id: 's2', name: 'أ. محمد الأهدل', role: 'مدير العمليات', email: 'manager@nabd.test', status: 'ACTIVE', lastActive: 'قبل 12 دقيقة' },
  { id: 's3', name: 'أ. رنا الحكيمي', role: 'استقبال', email: 'reception@nabd.test', status: 'ACTIVE', lastActive: 'قبل 3 دقائق' },
  { id: 's4', name: 'أ. سامي القباطي', role: 'محاسب', email: 'finance@nabd.test', status: 'ACTIVE', lastActive: 'أمس' },
  { id: 's5', name: 'د. مريم الشامي', role: 'طبيبة أطفال', email: 'mariam@nabd.test', status: 'ACTIVE', lastActive: 'قبل ساعة' },
  { id: 's6', name: 'أ. نجلاء السقاف', role: 'ممرضة', email: 'nurse@nabd.test', status: 'ACTIVE', lastActive: '—' },
];

export const organizationServices = [
  { id: 'sv1', name: 'استشارة طب أسرة', department: 'طب الأسرة', duration: 30, price: 8000, status: 'نشط', bookings: 124 },
  { id: 'sv2', name: 'استشارة أطفال', department: 'الأطفال', duration: 30, price: 7000, status: 'نشط', bookings: 98 },
  { id: 'sv3', name: 'متابعة أمراض مزمنة', department: 'الباطنة', duration: 20, price: 5000, status: 'نشط', bookings: 76 },
  { id: 'sv4', name: 'فحص شامل', department: 'طب الأسرة', duration: 45, price: 15000, status: 'نشط', bookings: 41 },
  { id: 'sv5', name: 'استشارة عن بُعد', department: 'طب الأسرة', duration: 20, price: 6000, status: 'نشط', bookings: 33 },
  { id: 'sv6', name: 'تخطيط قلب', department: 'القلب', duration: 15, price: 4000, status: 'متوقف', bookings: 0 },
];

export const organizationAppointments = [
  { id: 'oa1', time: '09:00', patient: 'أمل الحميري', doctor: 'د. سارة العبسي', service: 'متابعة ضغط', status: 'مكتمل', branch: 'حدة' },
  { id: 'oa2', time: '09:30', patient: 'محمد الصلاحي', doctor: 'د. يوسف الريمي', service: 'فحص شامل', status: 'مكتمل', branch: 'حدة' },
  { id: 'oa3', time: '10:00', patient: 'هدى العزي', doctor: 'د. سارة العبسي', service: 'صداع متكرر', status: 'جارٍ', branch: 'حدة' },
  { id: 'oa4', time: '10:30', patient: 'خالد الشرعبي', doctor: 'د. يوسف الريمي', service: 'متابعة سكري', status: 'بانتظار', branch: 'حدة' },
  { id: 'oa5', time: '11:00', patient: 'ريم القاضي', doctor: 'د. سارة العبسي', service: 'استشارة عن بُعد', status: 'مؤكد', branch: 'حدة' },
  { id: 'oa6', time: '11:30', patient: 'عبدالله المطري', doctor: 'د. مريم الشامي', service: 'نتائج تحاليل', status: 'مؤكد', branch: 'السبعين' },
];

export const organizationInvoices = [
  { id: 'inv1', number: 'NBD-INV-1024', patient: 'أمل الحميري', total: 8000, paid: 8000, status: 'مدفوعة', date: atTime(addDays(today, -2), 12, 0) },
  { id: 'inv2', number: 'NBD-INV-1025', patient: 'محمد الصلاحي', total: 15000, paid: 5000, status: 'جزئية', date: atTime(addDays(today, -1), 14, 0) },
  { id: 'inv3', number: 'NBD-INV-1026', patient: 'هدى العزي', total: 8000, paid: 0, status: 'غير مدفوعة', date: atTime(addDays(today, 0), 9, 0) },
  { id: 'inv4', number: 'NBD-INV-1027', patient: 'خالد الشرعبي', total: 5000, paid: 5000, status: 'مدفوعة', date: atTime(addDays(today, 0), 10, 0) },
];

export const organizationStats = {
  todayAppointments: 24,
  patients: 1248,
  doctors: 18,
  staff: 36,
  revenueMonth: 1840000,
  pendingInvoices: 7,
  occupancy: 78,
  noShowRate: 4.2,
};

export const adminStats = {
  organizations: 48,
  pendingOrganizations: 7,
  doctors: 312,
  pendingDoctors: 14,
  users: 18420,
  appointments: 128400,
  gmv: 184000000,
  subscriptions: 41,
  activeAds: 12,
  uptime: 99.97,
};

export const adminOrganizations = [
  { id: 'ao1', name: 'مركز نبض الطبي', type: 'مركز طبي', city: 'صنعاء', submitted: 'قبل يومين', status: 'UNDER_REVIEW', docs: 5 },
  { id: 'ao2', name: 'مستشفى الحياة', type: 'مستشفى', city: 'عدن', submitted: 'قبل 4 أيام', status: 'ADDITIONAL_INFO_REQUIRED', docs: 3 },
  { id: 'ao3', name: 'مختبر النور', type: 'مختبر', city: 'تعز', submitted: 'قبل 6 ساعات', status: 'SUBMITTED', docs: 4 },
  { id: 'ao4', name: 'مركز الشفاء', type: 'مركز طبي', city: 'إب', submitted: 'أمس', status: 'UNDER_REVIEW', docs: 6 },
  { id: 'ao5', name: 'عيادة السلام', type: 'عيادة', city: 'عدن', submitted: 'قبل 3 أيام', status: 'ADDITIONAL_INFO_REQUIRED', docs: 2 },
];

export const adminDoctors = [
  { id: 'ad1', name: 'د. سارة العبسي', specialty: 'طب الأسرة', license: 'YE-MD-88421', submitted: 'قبل يوم', status: 'UNDER_REVIEW', docs: 4 },
  { id: 'ad2', name: 'د. أحمد الحداد', specialty: 'القلب', license: 'YE-MD-77120', submitted: 'قبل 3 أيام', status: 'SUBMITTED', docs: 5 },
  { id: 'ad3', name: 'د. نور القدسي', specialty: 'الصحة النفسية', license: 'YE-MD-90112', submitted: 'قبل 5 ساعات', status: 'UNDER_REVIEW', docs: 3 },
  { id: 'ad4', name: 'د. خالد الصبري', specialty: 'الجراحة', license: 'YE-MD-65004', submitted: 'أمس', status: 'ADDITIONAL_INFO_REQUIRED', docs: 2 },
];

export const adminAudit = [
  { id: 'au1', actor: 'سالم الإداري', action: 'اعتماد مؤسسة', entity: 'مركز نبض الطبي', org: 'NABD', time: 'قبل 12 دقيقة' },
  { id: 'au2', actor: 'د. سارة العبسي', action: 'الاطلاع على سجل مريض', entity: 'أمل الحميري', org: 'مركز نبض الطبي', time: 'قبل 28 دقيقة' },
  { id: 'au3', actor: 'نظام نبض', action: 'إصدار فاتورة', entity: 'NBD-INV-1027', org: 'مركز نبض الطبي', time: 'قبل 45 دقيقة' },
  { id: 'au4', actor: 'مريم المشرفة', action: 'طلب مستندات إضافية', entity: 'مستشفى الحياة', org: 'NABD', time: 'قبل ساعة' },
  { id: 'au5', actor: 'أحمد الدعم', action: 'إغلاق تذكرة دعم', entity: '#SUP-2041', org: 'NABD', time: 'قبل ساعتين' },
];

export const planCards = [
  { key: 'starter', name: 'Starter', nameAr: 'البداية', price: 49, features: ['فرع واحد', '5 مستخدمين', '200 موعد شهريًا', 'دعم أساسي'], current: false },
  { key: 'professional', name: 'Professional', nameAr: 'الاحترافية', price: 129, features: ['3 فروع', '25 مستخدمًا', 'مواعيد غير محدودة', 'تقارير متقدمة', 'دعم أولوية'], current: true },
  { key: 'enterprise', name: 'Enterprise', nameAr: 'المؤسسات', price: 299, features: ['فروع غير محدودة', 'مستخدمون غير محدودين', 'تكاملات مخصصة', 'مدير حساب', 'SLA'], current: false },
];

export const adCampaigns = [
  { id: 'adc1', name: 'حملة طب الأسرة — صنعاء', type: 'طبيب', status: 'ACTIVE', budget: 500000, spent: 312000, impressions: 48200, clicks: 1840 },
  { id: 'adc2', name: 'الفحص الشامل — الربع الرابع', type: 'مؤسسة', status: 'ACTIVE', budget: 1200000, spent: 740000, impressions: 96400, clicks: 3120 },
  { id: 'adc3', name: 'عيادة الأطفال — عدن', type: 'مؤسسة', status: 'PAUSED', budget: 350000, spent: 118000, impressions: 22100, clicks: 640 },
];

export const supportTickets = [
  { id: 'SUP-2041', subject: 'مشكلة في ربط فرع عدن', org: 'مركز نبض الطبي', priority: 'HIGH', status: 'IN_PROGRESS', age: 'ساعتان' },
  { id: 'SUP-2039', subject: 'طلب تعديل باقة الاشتراك', org: 'مستشفى راحة', priority: 'NORMAL', status: 'OPEN', age: '5 ساعات' },
  { id: 'SUP-2036', subject: 'استفسار عن فاتورة المنصة', org: 'مختبر أمين', priority: 'LOW', status: 'WAITING', age: 'يوم' },
];

export const messages = [
  { id: 'm1', from: 'د. سارة العبسي', preview: 'أهلًا أمل، نتائج تحاليلك الأخيرة جيدة. هل لديك أي أعراض جديدة؟', time: '10:24 ص', unread: true, avatar: 'س' },
  { id: 'm2', from: 'مركز نبض الطبي', preview: 'تم تأكيد موعدك اليوم 4:30 م مع د. سارة العبسي.', time: '9:10 ص', unread: true, avatar: 'ن' },
  { id: 'm3', from: 'مختبر أمين الطبي', preview: 'نتائج تحليل صورة الدم الكاملة جاهزة للاطلاع.', time: 'أمس', unread: false, avatar: 'م' },
];

export const patientQuickActions = [
  { label: 'احجز موعدًا', href: '/patient/book', icon: 'calendar' },
  { label: 'ابحث عن طبيب', href: '/doctors', icon: 'search' },
  { label: 'ملفي الصحي', href: '/patient/records', icon: 'file' },
  { label: 'إدارة الخصوصية', href: '/patient/consent', icon: 'shield' },
];
