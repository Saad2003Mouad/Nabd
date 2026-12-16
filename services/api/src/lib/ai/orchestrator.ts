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
import { buildGroundedAnswer, buildSystemPrompt, sanitizeAnswer } from './prompts';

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

  if (externalAiAllowed(surface, input.patientDataConsent ?? false)) {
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
    } else {
      fallbackReason = run.error;
      console.warn('[ai] falling back to grounded mode', { surface, error: run.error });
    }
  } else {
    fallbackReason = config.featureEnabled ? 'phi-disallowed-or-no-key' : 'feature-disabled';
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
