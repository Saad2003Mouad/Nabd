import { prisma } from '@nabd/db';
import { searchApprovedReferenceSections } from '@nabd/core';
import type { AuthenticatedUser } from '@nabd/auth';
import type { AiLocale, AiSurface } from './config';
import type { GroqToolDefinition, GroqToolResult } from './groq';

const TIME_ZONE = process.env.NABD_DEFAULT_TIMEZONE || 'Asia/Aden';

export type AiAction = {
  label: string;
  href: string;
  kind?: 'primary' | 'secondary';
};

export type AiSource = {
  name: string;
  summary: string;
  ok: boolean;
};

export type RoleContext = {
  surface: AiSurface;
  locale: AiLocale;
  displayName: string;
  contextText: string;
  sources: AiSource[];
  suggestions: string[];
  actions: AiAction[];
  tools: GroqToolDefinition[];
  executeTool?: (name: string, args: Record<string, unknown>) => Promise<GroqToolResult>;
  patientProfileId?: string;
  doctorProfileId?: string;
  organizationId?: string;
};

function dateParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function todayRange(now = new Date()) {
  const { year, month, day } = dateParts(now);
  // Asia/Aden has no daylight saving time; a fixed offset keeps day boundaries
  // correct even when the server runs in UTC.
  const start = new Date(`${year}-${month}-${day}T00:00:00+03:00`);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60_000) };
}

function fmtDate(date: Date | null | undefined, locale: AiLocale) {
  if (!date) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-GB', {
    timeZone: TIME_ZONE,
    numberingSystem: 'latn',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function fmtTime(date: Date | null | undefined, locale: AiLocale) {
  if (!date) return '—';
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-YE' : 'en-GB', {
    timeZone: TIME_ZONE,
    numberingSystem: 'latn',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function fmtDateTime(date: Date | null | undefined, locale: AiLocale) {
  return `${fmtDate(date, locale)} · ${fmtTime(date, locale)}`;
}

function money(value: unknown, currency = 'YER') {
  const amount = Number(value ?? 0);
  return `${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${currency}`;
}

function lines(items: Array<string | null | undefined | false>) {
  return items.filter(Boolean).join('\n');
}

function appointmentStatusLabel(status: string, locale: AiLocale) {
  const map: Record<string, { ar: string; en: string }> = {
    PENDING: { ar: 'بانتظار التأكيد', en: 'pending confirmation' },
    CONFIRMED: { ar: 'مؤكد', en: 'confirmed' },
    CHECKED_IN: { ar: 'وصل', en: 'checked in' },
    IN_PROGRESS: { ar: 'جارٍ', en: 'in progress' },
    COMPLETED: { ar: 'مكتمل', en: 'completed' },
    CANCELLED: { ar: 'ملغى', en: 'cancelled' },
    NO_SHOW: { ar: 'لم يحضر', en: 'no-show' },
    RESCHEDULED: { ar: 'أعيدت جدولته', en: 'rescheduled' },
  };
  return map[status]?.[locale] ?? status;
}

function surfaceLabel(surface: AiSurface, locale: AiLocale) {
  const map: Record<AiSurface, { ar: string; en: string }> = {
    public: { ar: 'المساعد العام لمنصة نبض', en: 'NABD public assistant' },
    patient: { ar: 'المساعد الصحي الشخصي للمريض', en: 'personal patient assistant' },
    doctor: { ar: 'المساعد السريري للطبيب', en: 'clinical doctor assistant' },
    org: { ar: 'مساعد إدارة المنشأة', en: 'organization operations assistant' },
    admin: { ar: 'مساعد إدارة المنصة', en: 'platform administration assistant' },
  };
  return map[surface][locale];
}

function pickActions(locale: AiLocale, surface: AiSurface): AiAction[] {
  if (surface === 'public') {
    return [
      { label: locale === 'ar' ? 'دليل الأطباء' : 'Doctor directory', href: '/doctors' },
      { label: locale === 'ar' ? 'المؤسسات' : 'Organizations', href: '/organizations' },
      { label: locale === 'ar' ? 'احجز موعدًا' : 'Book an appointment', href: '/patient/book', kind: 'primary' },
    ];
  }
  if (surface === 'patient') {
    return [
      { label: locale === 'ar' ? 'مواعيدي' : 'My appointments', href: '/patient/appointments' },
      { label: locale === 'ar' ? 'ملفي الصحي' : 'Health record', href: '/patient/records' },
      { label: locale === 'ar' ? 'حجز موعد' : 'Book appointment', href: '/patient/book', kind: 'primary' },
    ];
  }
  if (surface === 'doctor') {
    return [
      { label: locale === 'ar' ? 'طابور اليوم' : "Today's queue", href: '/doctor/queue' },
      { label: locale === 'ar' ? 'جدولي' : 'My schedule', href: '/doctor/schedule' },
    ];
  }
  if (surface === 'org') {
    return [
      { label: locale === 'ar' ? 'مواعيد المنشأة' : 'Organization appointments', href: '/org/appointments' },
      { label: locale === 'ar' ? 'الفريق' : 'Staff', href: '/org/staff' },
    ];
  }
  return [
    { label: locale === 'ar' ? 'طلبات التوثيق' : 'Verification queue', href: '/admin/verification' },
    { label: locale === 'ar' ? 'المؤسسات' : 'Organizations', href: '/admin/organizations' },
  ];
}

export async function buildPublicContext(locale: AiLocale): Promise<RoleContext> {
  const [doctorResult, organizationResult] = await Promise.allSettled([
    prisma.doctorProfile.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        availabilities: { some: { isActive: true, isApproved: true } },
        organizations: {
          some: {
            status: 'ACTIVE',
            branchId: { not: null },
            branch: { isActive: true },
            organization: { status: 'APPROVED', isPublished: true },
            authorizedServices: {
              some: { isActive: true, service: { isActive: true, isBookable: true } },
            },
          },
        },
      },
      orderBy: [{ yearsOfExperience: 'desc' }, { createdAt: 'asc' }],
      take: 8,
      include: {
        user: { select: { name: true } },
        organizations: {
          where: {
            status: 'ACTIVE',
            branchId: { not: null },
            branch: { isActive: true },
            organization: { status: 'APPROVED', isPublished: true },
            authorizedServices: {
              some: { isActive: true, service: { isActive: true, isBookable: true } },
            },
          },
          include: {
            organization: { select: { name: true, city: true, slug: true } },
            branch: { select: { name: true, city: true } },
          },
        },
      },
    }),
    prisma.organization.findMany({
      where: { status: 'APPROVED', isPublished: true },
      orderBy: { approvedAt: 'desc' },
      take: 6,
      include: {
        branches: { where: { isActive: true }, orderBy: { isPrimary: 'desc' }, take: 2 },
        services: { where: { isActive: true, isBookable: true }, take: 6, orderBy: { name: 'asc' } },
        _count: {
          select: {
            doctorOrganizations: {
              where: {
                status: 'ACTIVE',
                branchId: { not: null },
                branch: { isActive: true },
                doctorProfile: { verificationStatus: 'VERIFIED' },
                authorizedServices: {
                  some: { isActive: true, service: { isActive: true, isBookable: true } },
                },
              },
            },
            services: { where: { isActive: true, isBookable: true } },
          },
        },
      },
    }),
  ]);
  const doctorsAvailable = doctorResult.status === 'fulfilled';
  const organizationsAvailable = organizationResult.status === 'fulfilled';
  const doctors = doctorsAvailable ? doctorResult.value : [];
  const organizations = organizationsAvailable ? organizationResult.value : [];
  if (!doctorsAvailable || !organizationsAvailable) {
    console.error('[ai] public directory data could not be loaded', {
      doctorsAvailable,
      organizationsAvailable,
    });
  }

  const specialtySet = new Set<string>();
  doctors.forEach((doctor) => doctor.specialties.forEach((item) => specialtySet.add(item)));

  const doctorLines = doctors.map((doctor) => {
    const org = doctor.organizations[0];
    return `- ${doctor.user.name} | ${doctor.specialties.join('، ') || '—'} | ${org?.organization.name ?? '—'}${org?.branch?.name ? ` (${org.branch.name})` : ''} | ${org?.organization.city ?? '—'} | ${doctor.yearsOfExperience} ${locale === 'ar' ? 'سنة خبرة' : 'years'}`;
  });

  const orgLines = organizations.map((organization) => {
    const services = organization.services.map((service) => service.name).slice(0, 3).join('، ');
    return `- ${organization.name} | ${organization.type} | ${organization.city ?? '—'} | ${locale === 'ar' ? 'أطباء' : 'doctors'}: ${organization._count.doctorOrganizations} | ${locale === 'ar' ? 'خدمات' : 'services'}: ${services || '—'}`;
  });

  const contextText = lines([
    `PLATFORM: NABD (نبض) — bilingual digital healthcare platform in Yemen.`,
    `TODAY: ${fmtDate(new Date(), locale)}`,
    `SPECIALTIES: ${Array.from(specialtySet).join('، ') || '—'}`,
    ``,
    `VERIFIED DOCTORS:`,
    ...(doctorsAvailable ? (doctorLines.length ? doctorLines : ['- none']) : ['- UNAVAILABLE: directory data could not be loaded; do not infer that no doctors exist.']),
    ``,
    `APPROVED ORGANIZATIONS:`,
    ...(organizationsAvailable ? (orgLines.length ? orgLines : ['- none']) : ['- UNAVAILABLE: directory data could not be loaded; do not infer that no organizations exist.']),
    ``,
    `BOOKING: /patient/book — account required to confirm a real appointment.`,
    `PAYMENTS: disabled by default; fees are recorded manually by the organization. Do not claim card payment works.`,
  ]);

  return {
    surface: 'public',
    locale,
    displayName: locale === 'ar' ? 'مساعد نبض' : 'NABD Assistant',
    contextText,
    sources: [
      {
        name: 'doctors',
        ok: doctorsAvailable,
        summary: doctorsAvailable
          ? `${locale === 'ar' ? 'أطباء موثقون' : 'verified doctors'}: ${doctors.length}`
          : (locale === 'ar' ? 'دليل الأطباء غير متاح مؤقتًا' : 'doctor directory temporarily unavailable'),
      },
      {
        name: 'organizations',
        ok: organizationsAvailable,
        summary: organizationsAvailable
          ? `${locale === 'ar' ? 'منشآت معتمدة' : 'approved organizations'}: ${organizations.length}`
          : (locale === 'ar' ? 'دليل المؤسسات غير متاح مؤقتًا' : 'organization directory temporarily unavailable'),
      },
    ],
    suggestions: locale === 'ar'
    ? ['ابحث عن طبيب حسب التخصص والمدينة', 'ما التخصصات المتاحة في نبض؟', 'كيف أحجز موعدًا؟', 'هل الدفع الإلكتروني متاح؟']
      : ['Which doctor should I see for recurring headaches?', 'What specialties are available?', 'How do I book an appointment?', 'Is online payment available?'],
    actions: pickActions(locale, 'public'),
    tools: [
      {
        type: 'function',
        function: {
          name: 'search_public_doctors',
          description: 'Search verified NABD doctors by name, specialty, or city. Use this after the initial list when the user asks for a specific match.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Doctor name or free-text keyword' },
              specialty: { type: 'string', description: 'Medical specialty in Arabic or English' },
              city: { type: 'string', description: 'City name' },
            },
            additionalProperties: false,
          },
        },
      },
    ],
    executeTool: async (name, args) => {
      if (name !== 'search_public_doctors') {
        return { name, ok: false, summary: 'Unknown tool' };
      }
      if (!doctorsAvailable) {
        return {
          name,
          ok: false,
          summary: locale === 'ar' ? 'دليل الأطباء غير متاح مؤقتًا' : 'Doctor directory temporarily unavailable',
        };
      }
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      const specialty = typeof args.specialty === 'string' ? args.specialty.trim() : '';
      const city = typeof args.city === 'string' ? args.city.trim() : '';
      const matches = doctors.flatMap((doctor) => {
        const queryMatchesDoctor = [
          doctor.user.name,
          ...doctor.specialties,
        ].join(' ').toLowerCase();
        const queryText = query.toLocaleLowerCase();
        const specialtyText = specialty.toLocaleLowerCase();
        const cityText = city.toLocaleLowerCase();
        const queryLocations = doctor.organizations.filter((link) =>
          [link.organization.name, link.organization.city ?? '', link.branch?.name ?? '', link.branch?.city ?? '']
            .join(' ')
            .toLocaleLowerCase()
            .includes(queryText),
        );
        const queryMatches = !query || queryMatchesDoctor.includes(queryText) || queryLocations.length > 0;
        const specialtyMatches = !specialty || doctor.specialties.some((item) => item.toLocaleLowerCase().includes(specialtyText));
        const locations = doctor.organizations.filter((link) => {
          const matchesCity = !city || [link.organization.city, link.branch?.city].some((value) => value?.toLocaleLowerCase().includes(cityText));
          const matchesQuery = !query || queryMatchesDoctor.includes(queryText) || queryLocations.includes(link);
          return matchesCity && matchesQuery;
        });
        if (!queryMatches || !specialtyMatches || (city && !locations.length)) return [];
        return [{ doctor, locations }];
      });
      return {
        name,
        ok: true,
        summary: `${matches.length} ${locale === 'ar' ? 'نتيجة' : 'matches'}`,
        data: matches.slice(0, 5).map(({ doctor, locations }) => ({
          name: doctor.user.name,
          specialties: doctor.specialties,
          experience: doctor.yearsOfExperience,
          locations: locations.map((link) => ({
            organization: link.organization.name,
            branch: link.branch?.name ?? null,
            city: link.branch?.city ?? link.organization.city ?? null,
          })),
          profile: `/doctors/${doctor.id}`,
        })),
      };
    },
  };
}

export async function buildPatientContext(user: AuthenticatedUser, locale: AiLocale): Promise<RoleContext> {
  const profile = await prisma.patientProfile.findUnique({
    where: { userId: user.id },
    include: {
      user: { select: { name: true } },
      organizationPatients: {
        include: {
          organization: { select: { id: true, name: true, slug: true } },
          allergies: true,
          conditions: true,
          medications: { where: { isActive: true }, take: 12, orderBy: { createdAt: 'desc' } },
        },
      },
      consents: {
        where: { status: 'ACTIVE' },
        orderBy: { grantedAt: 'desc' },
        take: 10,
        include: { granteeOrganization: { select: { name: true } } },
      },
    },
  });

  if (!profile) {
    return {
      surface: 'patient',
      locale,
      displayName: locale === 'ar' ? 'مساعدك الصحي' : 'Your health assistant',
      contextText: 'No patient profile is linked to this account.',
      sources: [{ name: 'profile', ok: false, summary: locale === 'ar' ? 'لا يوجد ملف مريض' : 'No patient profile' }],
      suggestions: locale === 'ar' ? ['ما هي خدمات نبض؟', 'كيف أنشئ ملفًا صحيًا؟'] : ['What does NABD offer?', 'How do I create a health profile?'],
      actions: pickActions(locale, 'patient'),
      tools: [],
    };
  }

  const now = new Date();
  const [appointments, encounters, unreadNotifications] = await Promise.all([
    prisma.appointment.findMany({
      where: { organizationPatient: { patientProfileId: profile.id } },
      orderBy: { startAt: 'asc' },
      take: 30,
      include: {
        organization: { select: { name: true } },
        branch: { select: { name: true, city: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        service: { select: { name: true, durationMinutes: true } },
      },
    }),
    prisma.clinicalEncounter.findMany({
      where: { organizationPatient: { patientProfileId: profile.id }, status: 'SIGNED' },
      orderBy: { signedAt: 'desc' },
      take: 5,
      include: {
        organization: { select: { name: true } },
        doctorProfile: { include: { user: { select: { name: true } } } },
        diagnoses: { take: 4 },
      },
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  const upcoming = appointments.filter((item) => item.startAt >= now && item.status !== 'CANCELLED' && item.status !== 'COMPLETED');
  const past = appointments.filter((item) => item.startAt < now || item.status === 'COMPLETED').slice(-5).reverse();
  const orgPatients = profile.organizationPatients;
  const allergies = orgPatients.flatMap((item) => item.allergies.map((allergy) => `${allergy.substance}${allergy.severity ? ` (${allergy.severity})` : ''}`));
  const conditions = orgPatients.flatMap((item) => item.conditions.filter((condition) => condition.status === 'ACTIVE').map((condition) => condition.name));
  const medications = orgPatients.flatMap((item) => item.medications.map((medication) => `${medication.name}${medication.dose ? ` ${medication.dose}` : ''}`));

  const appointmentLine = (item: (typeof appointments)[number]) => {
    const doctor = item.doctorProfile.user.name;
    return `- ${fmtDateTime(item.startAt, locale)} | ${doctor} | ${item.service.name} | ${item.organization.name}${item.branch?.name ? ` — ${item.branch.name}` : ''} | ${appointmentStatusLabel(item.status, locale)} | ${item.reference}`;
  };

  const contextText = lines([
    `PATIENT: ${profile.user.name} | ${locale === 'ar' ? 'معرّف الملف' : 'profile'}: ${profile.id}`,
    `CITY: ${profile.city ?? '—'} | BLOOD TYPE: ${profile.bloodType ?? '—'} | ALLERGIES: ${allergies.join('، ') || '—'} | ACTIVE CONDITIONS: ${conditions.join('، ') || '—'}`,
    `ACTIVE MEDICATIONS: ${medications.join('، ') || '—'}`,
    ``,
    `UPCOMING APPOINTMENTS (${upcoming.length}):`,
    ...(upcoming.length ? upcoming.slice(0, 6).map(appointmentLine) : ['- none']),
    ``,
    `PAST APPOINTMENTS (${past.length}):`,
    ...(past.length ? past.slice(0, 5).map(appointmentLine) : ['- none']),
    ``,
    `SIGNED ENCOUNTERS (MEDICAL RECORDS) (${encounters.length}):`,
    ...(encounters.length
      ? encounters.map((encounter) => `- ${fmtDate(encounter.signedAt ?? encounter.createdAt, locale)} | ${encounter.doctorProfile.user.name} | ${encounter.organization.name} | ${encounter.diagnoses.map((diagnosis) => diagnosis.description).join('، ') || encounter.chiefComplaint || '—'}`)
      : ['- none']),
    ``,
    `ACTIVE CONSENTS (${profile.consents.length}):`,
    ...(profile.consents.length
      ? profile.consents.map((consent) => `- ${consent.granteeOrganization.name} | ${consent.scope} | ${consent.expiresAt ? `expires ${fmtDate(consent.expiresAt, locale)}` : 'no expiry'}`)
      : ['- none']),
    ``,
    `APPOINTMENTS ARE NOT MEDICAL RECORDS. Only the SIGNED ENCOUNTERS list contains medical records.`,
    ``,
    `UNREAD NOTIFICATIONS: ${unreadNotifications}`,
    `Organizations: ${orgPatients.map((item) => `${item.organization.name} (${item.fileNumber})`).join('، ') || '—'}`,
  ]);

  return {
    surface: 'patient',
    locale,
    displayName: locale === 'ar' ? 'مساعدك الصحي' : 'Your health assistant',
    contextText,
    sources: [
      { name: 'appointments', ok: true, summary: `${locale === 'ar' ? 'مواعيد قادمة' : 'upcoming appointments'}: ${upcoming.length}` },
      { name: 'records', ok: true, summary: `${locale === 'ar' ? 'زيارات موقعة' : 'signed encounters'}: ${encounters.length}` },
      { name: 'consents', ok: true, summary: `${locale === 'ar' ? 'موافقات نشطة' : 'active consents'}: ${profile.consents.length}` },
    ],
    suggestions: locale === 'ar'
      ? ['لخّص مواعيدي القادمة', 'ما أحدث سجلاتي الطبية؟', 'ابحث عن طبيب حسب التخصص', 'أريد حجز موعد جديد']
      : ['Summarize my upcoming appointments', 'What are my latest medical records?', 'Find a doctor by specialty', 'I want to book a new appointment'],
    actions: pickActions(locale, 'patient'),
    tools: [
      {
        type: 'function',
        function: {
          name: 'search_verified_doctors',
          description: 'Search public profiles of verified doctors with an active affiliation to a published, approved organization. Use when the patient asks to find a doctor by name, specialty, or city. Never invent availability or fees.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Doctor name or exact specialty phrase' },
              specialty: { type: 'string', description: 'Exact medical specialty as written on doctor profiles' },
              city: { type: 'string', description: 'Practice city' },
            },
            additionalProperties: false,
          },
        },
      },
    ],
    executeTool: async (name, args) => {
      if (name !== 'search_verified_doctors') {
        return { name, ok: false, summary: locale === 'ar' ? 'الأداة غير متاحة لهذا الدور' : 'Tool unavailable for this role' };
      }

      const query = typeof args.query === 'string' ? args.query.trim() : '';
      const specialty = typeof args.specialty === 'string' ? args.specialty.trim() : '';
      const city = typeof args.city === 'string' ? args.city.trim() : '';
      if (!query && !specialty && !city) {
        return { name, ok: false, summary: locale === 'ar' ? 'حدد اسم طبيب أو تخصصًا أو مدينة' : 'Provide a doctor name, specialty, or city' };
      }

      const affiliationFilter = {
        status: 'ACTIVE' as const,
        organization: {
          status: 'APPROVED' as const,
          isPublished: true,
          ...(city ? { city: { contains: city, mode: 'insensitive' as const } } : {}),
        },
      };
      const doctors = await prisma.doctorProfile.findMany({
        where: {
          verificationStatus: 'VERIFIED',
          organizations: { some: affiliationFilter },
          ...(specialty ? { specialties: { has: specialty } } : {}),
          ...(query
            ? {
                OR: [
                  { user: { name: { contains: query, mode: 'insensitive' } } },
                  { specialties: { has: query } },
                ],
              }
            : {}),
        },
        orderBy: [{ yearsOfExperience: 'desc' }, { createdAt: 'asc' }],
        take: 8,
        include: {
          user: { select: { name: true } },
          organizations: {
            where: affiliationFilter,
            take: 3,
            include: {
              organization: { select: { name: true, city: true } },
              branch: { select: { name: true, city: true } },
            },
          },
        },
      });

      const matches = doctors.map((doctor) => ({
        name: doctor.user.name,
        specialties: doctor.specialties,
        locations: doctor.organizations.map((affiliation) => ({
          organization: affiliation.organization.name,
          branch: affiliation.branch?.name ?? null,
          city: affiliation.branch?.city ?? affiliation.organization.city,
        })),
        profile: `/doctors/${doctor.id}`,
      }));

      return {
        name,
        ok: true,
        summary: `${matches.length} ${locale === 'ar' ? 'أطباء مطابقين' : 'matching doctors'}`,
        data: matches,
      };
    },
    patientProfileId: profile.id,
  };
}

export async function buildDoctorContext(user: AuthenticatedUser, locale: AiLocale): Promise<RoleContext> {
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: user.id },
    include: {
      user: { select: { name: true } },
      organizations: {
        where: { status: 'ACTIVE' },
        include: {
          organization: { select: { id: true, name: true, city: true } },
          branch: { select: { id: true, name: true } },
        },
      },
      _count: {
        select: {
          encounters: { where: { status: 'DRAFT' } },
          labOrders: { where: { status: { in: ['ORDERED', 'COLLECTED', 'IN_PROGRESS'] } } },
          imagingOrders: { where: { status: { in: ['ORDERED', 'IN_PROGRESS'] } } },
        },
      },
    },
  });

  if (!doctor) {
    return {
      surface: 'doctor',
      locale,
      displayName: locale === 'ar' ? 'المساعد السريري' : 'Clinical assistant',
      contextText: 'No doctor profile is linked to this account.',
      sources: [{ name: 'profile', ok: false, summary: locale === 'ar' ? 'لا يوجد ملف طبيب' : 'No doctor profile' }],
      suggestions: locale === 'ar' ? ['ما هي خدمات نبض؟'] : ['What does NABD offer?'],
      actions: pickActions(locale, 'doctor'),
      tools: [],
    };
  }

  const { start, end } = todayRange();
  const orgIds = doctor.organizations.map((item) => item.organization.id);
  const todayAppointments = await prisma.appointment.findMany({
    where: { doctorProfileId: doctor.id, startAt: { gte: start, lt: end } },
    orderBy: { startAt: 'asc' },
    include: {
      organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
      organization: { select: { name: true } },
      branch: { select: { name: true } },
      service: { select: { name: true } },
    },
  });
  const queueAppointments = todayAppointments.filter(
    (item) => item.status === 'CHECKED_IN' || item.status === 'IN_PROGRESS',
  );
  const draftEncounters = doctor._count.encounters;
  const pendingLabs = doctor._count.labOrders;
  const pendingImaging = doctor._count.imagingOrders;

  const appointmentLine = (item: (typeof todayAppointments)[number]) =>
    `- ${fmtTime(item.startAt, locale)} | ${item.organizationPatient.patientProfile.user.name} | ${item.organizationPatient.fileNumber} | ${item.service.name} | ${appointmentStatusLabel(item.status, locale)} | ${item.organization.name}${item.branch?.name ? ` — ${item.branch.name}` : ''}`;

  const contextText = lines([
    `DOCTOR: ${doctor.user.name} | SPECIALTIES: ${doctor.specialties.join('، ') || '—'} | EXPERIENCE: ${doctor.yearsOfExperience} years`,
    `ORGANIZATIONS: ${doctor.organizations.map((item) => `${item.organization.name}${item.branch?.name ? ` (${item.branch.name})` : ''}`).join('، ') || '—'}`,
    `TODAY: ${fmtDate(new Date(), locale)}`,
    ``,
    `TODAY'S APPOINTMENTS (${todayAppointments.length}):`,
    ...todayAppointments.map(appointmentLine),
    ``,
    `CURRENT QUEUE (${queueAppointments.length}):`,
    ...queueAppointments.map((item) => `- ${fmtTime(item.startAt, locale)} | ${item.organizationPatient.patientProfile.user.name} | ${item.organizationPatient.fileNumber} | ${item.service.name} | ${appointmentStatusLabel(item.status, locale)}`),
    ``,
    `PENDING WORK: draft encounters=${draftEncounters}, open labs=${pendingLabs}, open imaging=${pendingImaging}`,
  ]);

  const context: RoleContext = {
    surface: 'doctor',
    locale,
    displayName: locale === 'ar' ? 'المساعد السريري' : 'Clinical assistant',
    contextText,
    sources: [
      { name: 'schedule', ok: true, summary: `${locale === 'ar' ? 'مواعيد اليوم' : "today's appointments"}: ${todayAppointments.length}` },
      { name: 'queue', ok: true, summary: `${locale === 'ar' ? 'في الطابور' : 'in queue'}: ${queueAppointments.length}` },
      { name: 'pending', ok: true, summary: `${locale === 'ar' ? 'مهام معلقة' : 'pending items'}: ${draftEncounters + pendingLabs + pendingImaging}` },
    ],
    suggestions: locale === 'ar'
      ? ['لخّص جدول اليوم', 'من في الطابور الآن؟', 'ابحث عن ملف مريض بالاسم أو الرقم', 'ما المهام المعلقة؟']
      : ["Summarize today's schedule", 'Who is in the queue now?', 'Find a patient by name or file number', 'What is pending?'],
    actions: pickActions(locale, 'doctor'),
    tools: [
      {
        type: 'function',
        function: {
          name: 'lookup_doctor_patient',
          description: 'Find a patient chart inside the doctor organizations by name or file number, then return a concise clinical snapshot.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Patient name or file number' },
            },
            required: ['query'],
            additionalProperties: false,
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'search_approved_references',
          description: 'Search operationally licensed medical guidelines and reference sections with exact page and source citations.',
          parameters: {
            type: 'object',
            properties: {
              query: { type: 'string', description: 'Clinical topic, drug, or guideline keywords' },
            },
            required: ['query'],
            additionalProperties: false,
          },
        },
      },
    ],
    executeTool: async (name, args) => {
      if (name === 'search_approved_references') {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        if (query.length < 2) {
          return { name, ok: false, summary: locale === 'ar' ? 'أدخل عبارة بحث طبية صالحة' : 'Provide valid search keywords' };
        }
        const result = await searchApprovedReferenceSections(prisma, query, { limit: 5 });
        return {
          name,
          ok: true,
          summary: `${result.hits.length} citations (${result.operationalDocumentCount} operational / ${result.blockedDocumentCount} license-blocked)`,
          data: result,
        };
      }
      if (name !== 'lookup_doctor_patient') return { name, ok: false, summary: 'Unknown tool' };
      const query = typeof args.query === 'string' ? args.query.trim() : '';
      if (query.length < 2 || !orgIds.length) {
        return { name, ok: false, summary: locale === 'ar' ? 'أدخل اسمًا أو رقم ملف صالحًا' : 'Provide a valid name or file number' };
      }
      const matches = await prisma.organizationPatient.findMany({
        where: {
          organizationId: { in: orgIds },
          OR: [
            { fileNumber: { contains: query, mode: 'insensitive' } },
            { patientProfile: { user: { name: { contains: query, mode: 'insensitive' } } } },
          ],
        },
        take: 3,
        include: {
          organization: { select: { name: true } },
          patientProfile: { include: { user: { select: { name: true } } } },
          allergies: true,
          conditions: true,
          medications: { where: { isActive: true }, take: 8 },
          appointments: { where: { startAt: { gte: new Date() } }, orderBy: { startAt: 'asc' }, take: 4, include: { service: { select: { name: true } } } },
          encounters: { where: { status: 'SIGNED' }, orderBy: { signedAt: 'desc' }, take: 3, include: { diagnoses: true } },
        },
      });
      return {
        name,
        ok: true,
        summary: `${matches.length} ${locale === 'ar' ? 'ملف مطابق' : 'matching charts'}`,
        data: matches.map((item) => ({
          patient: item.patientProfile.user.name,
          fileNumber: item.fileNumber,
          organization: item.organization.name,
          allergies: item.allergies.map((allergy) => allergy.substance),
          conditions: item.conditions.filter((condition) => condition.status === 'ACTIVE').map((condition) => condition.name),
          medications: item.medications.map((medication) => medication.name),
          upcoming: item.appointments.map((appointment) => ({
            at: appointment.startAt.toISOString(),
            service: appointment.service.name,
            status: appointment.status,
          })),
          recentEncounters: item.encounters.map((encounter) => ({
            at: (encounter.signedAt ?? encounter.createdAt).toISOString(),
            diagnoses: encounter.diagnoses.map((diagnosis) => diagnosis.description),
          })),
        })),
      };
    },
  };

  context.doctorProfileId = doctor.id;
  return context;
}

export async function buildOrgContext(user: AuthenticatedUser, locale: AiLocale): Promise<RoleContext> {
  const membership = user.memberships.find((item) => item.organizationId !== 'platform');
  if (!membership) {
    return {
      surface: 'org',
      locale,
      displayName: locale === 'ar' ? 'مساعد المنشأة' : 'Organization assistant',
      contextText: 'No organization membership is linked to this account.',
      sources: [{ name: 'organization', ok: false, summary: locale === 'ar' ? 'لا توجد عضوية منشأة' : 'No organization membership' }],
      suggestions: locale === 'ar' ? ['كيف أنشئ منشأة؟'] : ['How do I create an organization?'],
      actions: pickActions(locale, 'org'),
      tools: [],
    };
  }

  const organizationId = membership.organizationId;
  const { start, end } = todayRange();
  const [organization, todayAppointments, services, openInvoices] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: organizationId },
      include: { branches: { where: { isActive: true } }, _count: { select: { services: true, doctorOrganizations: true, patients: true, memberships: true } } },
    }),
    prisma.appointment.findMany({
      where: { organizationId, startAt: { gte: start, lt: end } },
      orderBy: { startAt: 'asc' },
      take: 15,
      include: {
        doctorProfile: { include: { user: { select: { name: true } } } },
        organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
        service: { select: { name: true } },
        branch: { select: { name: true } },
      },
    }),
    prisma.organizationService.findMany({ where: { organizationId, isActive: true }, orderBy: { name: 'asc' }, take: 12 }),
    prisma.invoice.findMany({
      where: { organizationId, status: { in: ['ISSUED', 'PARTIALLY_PAID'] } },
      select: { total: true, currency: true, payments: { select: { amount: true } } },
    }),
  ]);

  const activeDoctors = organization?._count.doctorOrganizations ?? 0;
  const patients = organization?._count.patients ?? 0;
  const staff = organization?._count.memberships ?? 0;

  const outstanding = openInvoices.reduce((sum, invoice) => {
    const paid = invoice.payments.reduce((paidSum, payment) => paidSum + Number(payment.amount), 0);
    return sum + Math.max(0, Number(invoice.total) - paid);
  }, 0);

  const contextText = lines([
    `ORGANIZATION: ${organization?.name ?? membership.organizationName} | TYPE: ${organization?.type ?? '—'} | CITY: ${organization?.city ?? '—'} | STATUS: ${organization?.status ?? '—'}`,
    `BRANCHES: ${organization?.branches.map((branch) => `${branch.name}${branch.city ? ` (${branch.city})` : ''}`).join('، ') || '—'}`,
    `TODAY: ${fmtDate(new Date(), locale)}`,
    `COUNTS (CURRENT TOTAL RECORDS, NOT NECESSARILY ACTIVE): doctors=${activeDoctors}, registered patients=${patients}, staff memberships=${staff}, active services=${services.length}`,
    `FINANCE (MANUALLY RECORDED; ONLINE PAYMENT DISABLED):`,
    `- open invoices: ${openInvoices.length}`,
    `- outstanding balance: ${money(outstanding, openInvoices[0]?.currency ?? organization?.currency ?? 'YER')}`,
    `- overdue balance: NOT TRACKED in this dataset`,
    `- payments collected today: NOT TRACKED in this dataset`,
    ``,
    `TODAY'S APPOINTMENTS (${todayAppointments.length}):`,
    ...todayAppointments.map((item) => `- ${fmtTime(item.startAt, locale)} | ${item.organizationPatient.patientProfile.user.name} | ${item.doctorProfile.user.name} | ${item.service.name} | ${appointmentStatusLabel(item.status, locale)}${item.branch?.name ? ` | ${item.branch.name}` : ''}`),
    ``,
    `SERVICES:`,
    ...services.map((service) => `- ${service.name} | ${service.durationMinutes} min | ${service.price ? money(service.price, service.currency) : 'price not set'}`),
  ]);

  return {
    surface: 'org',
    locale,
    displayName: locale === 'ar' ? 'مساعد المنشأة' : 'Organization assistant',
    contextText,
    sources: [
      { name: 'appointments', ok: true, summary: `${locale === 'ar' ? 'مواعيد اليوم' : "today's appointments"}: ${todayAppointments.length}` },
      { name: 'finance', ok: true, summary: `${money(outstanding, organization?.currency ?? 'YER')} ${locale === 'ar' ? 'مستحقات مسجلة' : 'recorded outstanding'}` },
      { name: 'team', ok: true, summary: `${locale === 'ar' ? 'أطباء مسجلون' : 'registered doctors'}: ${activeDoctors}` },
    ],
    suggestions: locale === 'ar'
      ? ['ملخص تشغيل اليوم', 'ما المستحقات المالية المسجلة؟', 'اعرض الخدمات والأسعار', 'كم عدد الأطباء والمرضى؟']
      : ["Today's operations summary", 'What is the recorded outstanding balance?', 'Show services and prices', 'How many doctors and patients?'],
    actions: pickActions(locale, 'org'),
    tools: [
      {
        type: 'function',
        function: {
          name: 'list_org_appointments',
          description: 'List the organization appointments for a specific date (YYYY-MM-DD) or today, optionally filtered by status.',
          parameters: {
            type: 'object',
            properties: {
              date: { type: 'string', description: 'Date in YYYY-MM-DD format; omit for today' },
              status: { type: 'string', description: 'Appointment status such as PENDING, CONFIRMED, CHECKED_IN, COMPLETED, CANCELLED' },
            },
            additionalProperties: false,
          },
        },
      },
    ],
    executeTool: async (name, args) => {
      if (name !== 'list_org_appointments') return { name, ok: false, summary: 'Unknown tool' };
      const dateInput = typeof args.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.date) ? args.date : null;
      const status = typeof args.status === 'string' ? args.status.toUpperCase() : '';
      const startAt = dateInput ? new Date(`${dateInput}T00:00:00+03:00`) : start;
      const endAt = dateInput ? new Date(startAt.getTime() + 24 * 60 * 60_000) : end;
      const items = await prisma.appointment.findMany({
        where: {
          organizationId,
          startAt: { gte: startAt, lt: endAt },
          ...(status ? { status: status as never } : {}),
        },
        orderBy: { startAt: 'asc' },
        take: 30,
        include: {
          doctorProfile: { include: { user: { select: { name: true } } } },
          organizationPatient: { include: { patientProfile: { include: { user: { select: { name: true } } } } } },
          service: { select: { name: true } },
        },
      });
      return {
        name,
        ok: true,
        summary: `${items.length} ${locale === 'ar' ? 'موعد' : 'appointments'}`,
        data: items.map((item) => ({
          time: item.startAt.toISOString(),
          patient: item.organizationPatient.patientProfile.user.name,
          fileNumber: item.organizationPatient.fileNumber,
          doctor: item.doctorProfile.user.name,
          service: item.service.name,
          status: item.status,
        })),
      };
    },
    organizationId,
  };
}

export async function buildAdminContext(user: AuthenticatedUser, locale: AiLocale): Promise<RoleContext> {
  const { start, end } = todayRange();
  const [users, organizations, doctors, appointmentsToday, pendingOrganizations, pendingDoctors, pendingDocuments, openTickets, activeSubscriptions] = await Promise.all([
    prisma.user.count(),
    prisma.organization.count(),
    prisma.doctorProfile.count(),
    prisma.appointment.count({ where: { startAt: { gte: start, lt: end } } }),
    prisma.organization.findMany({
      where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
      orderBy: { createdAt: 'asc' },
      take: 6,
      select: { name: true, city: true, type: true, status: true, createdAt: true },
    }),
    prisma.doctorProfile.findMany({
      where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
      orderBy: { createdAt: 'asc' },
      take: 6,
      include: { user: { select: { name: true } } },
    }),
    prisma.verificationDocument.count({ where: { status: 'PENDING' } }),
    prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS', 'WAITING'] } } }),
    prisma.subscription.count({ where: { status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] } } }),
  ]);

  const contextText = lines([
    `PLATFORM ADMIN: ${user.name} | ROLE: ${user.platformRole ?? '—'}`,
    `TODAY: ${fmtDate(new Date(), locale)}`,
    `COUNTS (CURRENT TOTAL RECORDS, NOT NECESSARILY ACTIVE): users=${users}, organizations=${organizations}, doctors=${doctors}, appointments today=${appointmentsToday}, active subscriptions=${activeSubscriptions}`,
    `PENDING: organizations=${pendingOrganizations.length}, doctors=${pendingDoctors.length}, verification documents=${pendingDocuments}, open support tickets=${openTickets}`,
    ``,
    `ORGANIZATION VERIFICATION QUEUE:`,
    ...pendingOrganizations.map((item) => `- ${item.name} | ${item.type} | ${item.city ?? '—'} | ${item.status} | ${fmtDate(item.createdAt, locale)}`),
    ``,
    `DOCTOR VERIFICATION QUEUE:`,
    ...pendingDoctors.map((item) => `- ${item.user.name} | ${item.specialties.join('، ') || '—'} | ${item.verificationStatus} | ${fmtDate(item.createdAt, locale)}`),
  ]);

  return {
    surface: 'admin',
    locale,
    displayName: locale === 'ar' ? 'مساعد المنصة' : 'Platform assistant',
    contextText,
    sources: [
      { name: 'platform', ok: true, summary: `${users} ${locale === 'ar' ? 'مستخدم' : 'users'} · ${organizations} ${locale === 'ar' ? 'منشأة' : 'organizations'}` },
      { name: 'verification', ok: true, summary: `${locale === 'ar' ? 'طلبات توثيق معلقة' : 'pending verifications'}: ${pendingOrganizations.length + pendingDoctors.length}` },
    ],
    suggestions: locale === 'ar'
      ? ['ملخص صحة المنصة اليوم', 'ما طلبات التوثيق المعلقة؟', 'كم عدد المؤسسات والأطباء؟', 'ما حالة الاشتراكات والدعم؟']
      : ["Today's platform health summary", 'What verifications are pending?', 'How many organizations and doctors?', 'What is the subscription and support status?'],
    actions: pickActions(locale, 'admin'),
    tools: [
      {
        type: 'function',
        function: {
          name: 'list_pending_verifications',
          description: 'List pending organization or doctor verification requests with submitted dates.',
          parameters: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['organization', 'doctor'], description: 'Which queue to list' },
            },
            required: ['type'],
            additionalProperties: false,
          },
        },
      },
    ],
    executeTool: async (name, args) => {
      if (name !== 'list_pending_verifications') return { name, ok: false, summary: 'Unknown tool' };
      const type = args.type === 'doctor' ? 'doctor' : 'organization';
      if (type === 'doctor') {
        const items = await prisma.doctorProfile.findMany({
          where: { verificationStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
          orderBy: { createdAt: 'asc' },
          take: 20,
          include: { user: { select: { name: true } } },
        });
        return {
          name,
          ok: true,
          summary: `${items.length} ${locale === 'ar' ? 'طبيبًا' : 'doctors'}`,
          data: items.map((item) => ({
            name: item.user.name,
            specialties: item.specialties,
            status: item.verificationStatus,
            submittedAt: item.createdAt.toISOString(),
          })),
        };
      }
      const items = await prisma.organization.findMany({
        where: { status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'ADDITIONAL_INFO_REQUIRED'] } },
        orderBy: { createdAt: 'asc' },
        take: 20,
        select: { name: true, type: true, city: true, status: true, createdAt: true },
      });
      return {
        name,
        ok: true,
        summary: `${items.length} ${locale === 'ar' ? 'منشأة' : 'organizations'}`,
        data: items.map((item) => ({
          name: item.name,
          type: item.type,
          city: item.city,
          status: item.status,
          submittedAt: item.createdAt.toISOString(),
        })),
      };
    },
  };
}

export function surfaceLabelForPrompt(surface: AiSurface, locale: AiLocale) {
  return surfaceLabel(surface, locale);
}
