import type { AuthenticatedUser } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import {
  externalAiAllowed,
  getAiConfig,
  type AiLocale,
  type AiSurface,
} from './config';
import {
  buildAdminContext,
  buildDoctorContext,
  buildOrgContext,
  buildPatientContext,
  buildPublicContext,
  surfaceLabelForPrompt,
  type AiAction,
  type AiSource,
  type RoleContext,
} from './context';
import { runGroqAgent } from './groq';
import {
  buildGroundedAnswer,
  buildSystemPrompt,
  sanitizeAnswer,
  shouldUseGroundedAnswer,
} from './prompts';

export type AiChatTurn = {
  role: 'user' | 'assistant';
  content: string;
};

export type AiChatResult = {
  answer: string;
  surface: AiSurface;
  displayName: string;
  mode: 'external-ai' | 'grounded';
  model: string | null;
  sources: AiSource[];
  suggestions: string[];
  actions: AiAction[];
  disclaimer: string;
  toolsUsed: Array<{ name: string; ok: boolean; summary: string }>;
};

const DISCLAIMERS: Record<AiSurface, { ar: string; en: string }> = {
  public: {
    ar: 'إرشاد عام فقط، وليس تشخيصًا أو وصفة. للحالات الطارئة اتصل بالطوارئ.',
    en: 'General guidance only, not a diagnosis or prescription. For emergencies, contact emergency services.',
  },
  patient: {
    ar: 'ملخص من سجلك الصحي، وليس تشخيصًا جديدًا. راجع طبيبك لأي قرار علاجي.',
    en: 'A summary from your record, not a new diagnosis. See your clinician for treatment decisions.',
  },
  doctor: {
    ar: 'يعرض المساعد بيانات مسجلة؛ القرار السريري وتوقيع الملاحظات مسؤوليتك.',
    en: 'The assistant surfaces recorded data; clinical decisions and note signing remain your responsibility.',
  },
  org: {
    ar: 'الأرقام المالية مسجلة يدويًا والدفع الإلكتروني معطّل. راجع الفواتير قبل أي إجراء.',
    en: 'Financial figures are manually recorded and online payment is disabled. Review invoices before acting.',
  },
  admin: {
    ar: 'المساعد لا يوافق أو يرفض الطلبات؛ المراجعة النهائية مسؤولية فريق الامتثال.',
    en: 'The assistant does not approve or reject requests; final review belongs to the compliance team.',
  },
};

function bestSurface(user: AuthenticatedUser | null): AiSurface {
  if (!user) return 'public';
  if (user.platformRole) return 'admin';
  if (user.memberships.some((membership) => membership.organizationId !== 'platform')) return 'org';
  if (user.doctorProfileId) return 'doctor';
  if (user.patientProfileId) return 'patient';
  return 'public';
}

function canUseSurface(user: AuthenticatedUser | null, surface: AiSurface) {
  if (!user) return surface === 'public';
  if (surface === 'public') return true;
  if (surface === 'admin') return Boolean(user.platformRole);
  if (surface === 'org') return user.memberships.some((membership) => membership.organizationId !== 'platform');
  if (surface === 'doctor') return Boolean(user.doctorProfileId);
  if (surface === 'patient') return Boolean(user.patientProfileId);
  return false;
}

function resolveSurface(user: AuthenticatedUser | null, requested?: AiSurface) {
  if (!requested) return bestSurface(user);
  if (canUseSurface(user, requested)) return requested;
  return bestSurface(user);
}

async function contextFor(surface: AiSurface, user: AuthenticatedUser | null, locale: AiLocale) {
  if (surface === 'patient' && user) return buildPatientContext(user, locale);
  if (surface === 'doctor' && user) return buildDoctorContext(user, locale);
  if (surface === 'org' && user) return buildOrgContext(user, locale);
  if (surface === 'admin' && user) return buildAdminContext(user, locale);
  return buildPublicContext(locale);
}

export async function runAiChat(input: {
  user: AuthenticatedUser | null;
  requestedSurface?: AiSurface;
  locale?: AiLocale;
  patientDataConsent?: boolean;
  message: string;
  history?: AiChatTurn[];
  request?: Request;
}): Promise<AiChatResult> {
  const startedAt = Date.now();
  const locale: AiLocale = input.locale ?? input.user?.locale ?? 'ar';
  const surface = resolveSurface(input.user, input.requestedSurface);
  const context = await contextFor(surface, input.user, locale);
  const config = getAiConfig();

  let answer = '';
  let usedExternal = false;
  let model: string | null = null;
  let toolsUsed: Array<{ name: string; ok: boolean; summary: string }> = [];
  let fallbackReason: string | null = null;
  const useGroundedAnswer = shouldUseGroundedAnswer(surface, input.message);

  if (!useGroundedAnswer && externalAiAllowed(surface, input.patientDataConsent ?? false)) {
    const run = await runGroqAgent({
      systemPrompt: buildSystemPrompt(context),
      history: input.history ?? [],
      userMessage: input.message,
      tools: context.tools,
      executeTool: context.executeTool,
      maxTokens: surface === 'public' ? 600 : 900,
    });

    if (run.ok) {
      answer = sanitizeAnswer(run.answer, locale, surface);
      usedExternal = true;
      model = run.model;
      toolsUsed = run.toolsUsed.map((item) => ({ name: item.name, ok: item.ok, summary: item.summary }));

      // Never let free-form model text override the result of a live doctor
      // directory lookup. This keeps names and locations tied to verified data.
      if (surface === 'public') {
        const doctorSearch = run.toolsUsed.find((item) => item.name === 'search_public_doctors');
        if (doctorSearch) {
          answer = formatPublicDoctorSearch(doctorSearch, locale);
        } else if (asksForPublicDoctor(input.message)) {
          answer = sanitizeAnswer(buildGroundedAnswer(context, input.message), locale, surface);
          usedExternal = false;
          model = null;
          fallbackReason = 'doctor-directory-not-used';
        }
      }
    } else {
      fallbackReason = run.error;
      console.warn('[ai] falling back to grounded mode', { surface, error: run.error });
    }
  } else {
    fallbackReason = useGroundedAnswer
      ? 'grounded-intent'
      : config.featureEnabled ? 'phi-disallowed-or-no-key' : 'feature-disabled';
  }

  if (!answer) {
    answer = sanitizeAnswer(buildGroundedAnswer(context, input.message), locale, surface);
  }

  const result: AiChatResult = {
    answer,
    surface,
    displayName: context.displayName,
    mode: usedExternal ? 'external-ai' : 'grounded',
    model,
    sources: context.sources,
    suggestions: context.suggestions,
    actions: context.actions,
    disclaimer: DISCLAIMERS[surface][locale],
    toolsUsed,
  };

  try {
    await writeAudit({
      actorUserId: input.user?.id ?? null,
      action: 'ai.chat',
      entity: 'AiChat',
      metadata: {
        surface,
        mode: result.mode,
        label: surfaceLabelForPrompt(surface, locale),
        locale,
        patientDataConsent: surface === 'patient' ? Boolean(input.patientDataConsent) : undefined,
        messageLength: input.message.length,
        tools: toolsUsed.map((tool) => tool.name),
        fallbackReason,
        latencyMs: Date.now() - startedAt,
      },
      ip: input.request?.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null,
      userAgent: input.request?.headers.get('user-agent') ?? null,
    });
  } catch (error) {
    console.error('[ai] audit failed', error);
  }

  return result;
}

function asksForPublicDoctor(message: string) {
  return /طبيب|طبيبة|دكتور|دكتورة|أطباء|الاطباء|الأطباء|doctor|physician|specialt(y|ies|ies)/i.test(message);
}

function formatPublicDoctorSearch(
  result: { ok: boolean; data?: unknown },
  locale: AiLocale,
) {
  const ar = locale === 'ar';
  if (!result.ok) {
    return ar
      ? 'تعذر تحميل دليل الأطباء الآن، لذلك لا أستطيع تأكيد أسماء أو توفر الأطباء. جرّب الدليل بعد قليل.'
      : 'The doctor directory is unavailable, so I cannot confirm doctor names or availability. Please try again shortly.';
  }

  if (!Array.isArray(result.data)) {
    return ar
      ? 'لم أتمكن من التحقق من نتائج البحث الآن. افتح دليل الأطباء لتصفية النتائج مباشرة.'
      : 'I could not verify the search results. Open the doctor directory to filter results directly.';
  }

  const doctors = result.data.filter((item): item is Record<string, unknown> =>
    Boolean(item && typeof item === 'object' && !Array.isArray(item)),
  );
  if (!doctors.length) {
    return ar
      ? 'لا توجد نتائج مطابقة لمعايير البحث الحالية. جرّب مدينة أو تخصصًا آخر، أو استخدم [دليل الأطباء](/doctors) لتعديل المرشحات.'
      : 'No doctors match those search criteria right now. Try another city or specialty, or use the [doctor directory](/doctors) to adjust your filters.';
  }

  const rows = doctors.slice(0, 5).map((doctor) => {
    const name = typeof doctor.name === 'string' ? doctor.name : (ar ? 'طبيب موثق' : 'Verified doctor');
    const specialties = Array.isArray(doctor.specialties)
      ? doctor.specialties.filter((value): value is string => typeof value === 'string').join(ar ? '، ' : ', ')
      : '';
    const places = Array.isArray(doctor.locations)
      ? doctor.locations
          .filter((value): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value)))
          .map((location) => [location.organization, location.branch, location.city]
            .filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
            .join(' · '))
          .filter(Boolean)
      : [];
    const profile = typeof doctor.profile === 'string' && /^\/doctors\/[a-zA-Z0-9_-]+$/.test(doctor.profile)
      ? doctor.profile
      : null;
    const label = profile ? `[${name}](${profile})` : `**${name}**`;
    return [`- ${label}${specialties ? ` — ${specialties}` : ''}`, ...places.map((place) => `  - ${place}`)].join('\n');
  });

  return `${ar ? 'هذه النتائج المطابقة في دليل الأطباء الموثق:' : 'Matching doctors in the verified directory:'}\n\n${rows.join('\n')}\n\n${ar ? 'تحقق من موقع العيادة والموعد المتاح في صفحة الطبيب قبل الحجز.' : 'Confirm the practice location and available time on the doctor’s page before booking.'}`;
}

export function aiStatus() {
  const config = getAiConfig();
  const mode = config.featureEnabled && config.configured ? 'external-ai' : 'grounded';
  return {
    enabled: config.featureEnabled && config.configured,
    mode,
    provider: config.provider,
    model: config.configured ? config.model : null,
    phiAllowed: config.phiAllowed,
    surfaces: ['public', 'patient', 'doctor', 'org', 'admin'],
  };
}
