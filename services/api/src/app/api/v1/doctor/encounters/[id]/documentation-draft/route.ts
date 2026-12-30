import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requireSession } from '@nabd/auth';
import { getPatientChart, writeAudit } from '@nabd/core';
import { clientIp, enforceRateLimit, fail, handleError, ok, readJson } from '@/lib/http';
import { externalAiAllowed, getAiConfig } from '@/lib/ai/config';
import { hasActiveAiPhiConsent } from '@/lib/ai/consent';
import { runGroqSingleTurn } from '@/lib/ai/groq';
import {
  DOCUMENTATION_PROMPT_VERSION,
  buildDocumentationPrompt,
  parseDocumentationDraft,
} from '@/lib/ai/documentation';

const schema = z.object({
  locale: z.enum(['ar', 'en']).default('ar'),
  current: z
    .object({
      chiefComplaint: z.string().max(2_000).optional(),
      subjective: z.string().max(8_000).optional(),
      objective: z.string().max(8_000).optional(),
      assessment: z.string().max(5_000).optional(),
      plan: z.string().max(5_000).optional(),
      diagnoses: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    })
    .optional(),
});

function ageInYears(dateOfBirth: Date | null) {
  if (!dateOfBirth) return null;
  const now = new Date();
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const monthDiff = now.getMonth() - dateOfBirth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dateOfBirth.getDate())) age -= 1;
  return Math.max(0, age);
}

/**
 * Drafts SOAP text for an unsigned encounter. The response is advisory: it is
 * never written to the encounter, never signed, and never treated as reviewed.
 * The doctor applies it in the editor and signs separately.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireSession(request);
    if (!user.doctorProfileId) return fail(403, 'NOT_A_DOCTOR', 'هذا الحساب ليس حساب طبيب');
    await enforceRateLimit({ key: `ai:documentation:${user.id}`, limit: 10, windowMs: 60_000 });

    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const encounter = await prisma.clinicalEncounter.findFirst({
      where: { id, doctorProfileId: user.doctorProfileId },
      select: {
        id: true,
        status: true,
        organizationId: true,
        organizationPatientId: true,
        chiefComplaint: true,
        subjective: true,
        objective: true,
        assessment: true,
        plan: true,
        createdAt: true,
        diagnoses: { select: { description: true }, orderBy: { createdAt: 'asc' } },
        organizationPatient: { select: { patientProfileId: true } },
      },
    });
    if (!encounter) return fail(404, 'NOT_FOUND', 'الزيارة غير موجودة');
    if (encounter.status !== 'DRAFT') {
      return fail(409, 'ALREADY_SIGNED', 'لا يمكن توليد مسودة لزيارة موقعة. أنشئ زيارة جديدة للتعديل.');
    }

    const consentGranted = await hasActiveAiPhiConsent(user.id, 'DOCUMENTATION');
    if (!externalAiAllowed('doctor', consentGranted)) {
      const config = getAiConfig();
      const consentMissing = config.featureEnabled && config.configured && config.phiAllowed && !consentGranted;
      return fail(
        503,
        consentMissing ? 'AI_PHI_CONSENT_REQUIRED' : 'AI_NOT_AVAILABLE',
        consentMissing
          ? 'تتطلب المسودة بالذكاء الاصطناعي موافقة موثقة على إرسال بيانات الزيارة إلى مزود خارجي. فعّل الموافقة من إعدادات المساعد أو اكتب الزيارة يدويًا؛ لم يُرسل أي محتوى سريري.'
          : 'المسودة بالذكاء الاصطناعي غير متاحة في هذه البيئة. يمكنك كتابة الزيارة يدويًا، ولم يُرسل أي محتوى سريري.',
      );
    }

    const practice = await prisma.organizationPatient.findFirst({
      where: {
        id: encounter.organizationPatientId,
        organizationId: encounter.organizationId,
        organization: {
          doctorOrganizations: {
            some: { doctorProfileId: user.doctorProfileId, status: 'ACTIVE' },
          },
        },
      },
      select: {
        patientProfile: {
          select: {
            dateOfBirth: true,
            gender: true,
            bloodType: true,
          },
        },
      },
    });
    if (!practice) return fail(404, 'PATIENT_NOT_FOUND', 'ملف المريض غير متاح في هذه المؤسسة');

    const chart = await getPatientChart(
      encounter.organizationPatient.patientProfileId,
      encounter.organizationId,
      user.id,
    );

    const prompt = buildDocumentationPrompt({
      locale: input.locale,
      patient: {
        ageYears: ageInYears(practice.patientProfile.dateOfBirth),
        gender: practice.patientProfile.gender,
        bloodType: practice.patientProfile.bloodType,
      },
      encounter: {
        chiefComplaint: encounter.chiefComplaint,
        subjective: encounter.subjective,
        objective: encounter.objective,
        assessment: encounter.assessment,
        plan: encounter.plan,
        diagnoses: encounter.diagnoses.map((item) => item.description),
        startedAt: encounter.createdAt.toISOString(),
      },
      current: input.current,
      allergies: chart.allergies.map((item) => ({
        substance: item.substance,
        reaction: item.reaction,
        severity: item.severity,
      })),
      conditions: chart.conditions.map((item) => ({
        name: item.name,
        status: item.status,
        onsetDate: item.onsetDate?.toISOString() ?? null,
      })),
      medications: chart.medications.map((item) => ({
        name: item.name,
        dose: item.dose,
        frequency: item.frequency,
        route: item.route,
        isActive: item.isActive,
      })),
      labs: chart.labs
        .flatMap((order) => order.results)
        .slice(0, 30)
        .map((result) => ({
          testName: result.testName,
          value: result.value ?? '',
          unit: result.unit,
          flag: result.flag,
          resultedAt: result.resultedAt.toISOString(),
        })),
    });

    const generated = await runGroqSingleTurn({
      systemPrompt: prompt.systemPrompt,
      userPrompt: prompt.userPrompt,
      maxTokens: 1_600,
      temperature: 0.15,
      json: true,
    });

    if (!generated.ok) {
      if (generated.status === 429) {
        return fail(429, 'AI_RATE_LIMITED', 'خدمة المسودة مشغولة الآن. أعد المحاولة بعد قليل أو اكتب يدويًا.');
      }
      return fail(
        502,
        'AI_UNAVAILABLE',
        'تعذر توليد المسودة من خدمة الذكاء الاصطناعي. لم يُحفظ أي شيء، ويمكنك الكتابة يدويًا.',
      );
    }

    let draft;
    try {
      draft = parseDocumentationDraft(generated.answer);
    } catch {
      return fail(
        502,
        'AI_INVALID_OUTPUT',
        'أعاد النموذج مسودة غير صالحة. لم يُحفظ أي شيء. أعد المحاولة أو اكتب يدويًا.',
      );
    }

    await writeAudit({
      organizationId: encounter.organizationId,
      actorUserId: user.id,
      action: 'encounter.documentation_drafted',
      entity: 'ClinicalEncounter',
      entityId: encounter.id,
      metadata: {
        model: generated.model,
        promptVersion: DOCUMENTATION_PROMPT_VERSION,
        locale: input.locale,
        usedUnsavedForm: Boolean(input.current),
        phiConsentSource: 'server-store',
        phiConsentGranted: true,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok({
      draft,
      model: generated.model,
      promptVersion: DOCUMENTATION_PROMPT_VERSION,
      generatedAt: new Date().toISOString(),
      requiresClinicianReview: true,
      signed: false,
    });
  } catch (error) {
    return handleError(error);
  }
}
