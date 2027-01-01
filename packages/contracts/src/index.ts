import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .min(7, 'رقم الهاتف مطلوب')
  .max(24, 'رقم الهاتف طويل جداً')
  .regex(/^[+0-9\s()-]+$/, 'صيغة رقم الهاتف غير صحيحة');

export const emailSchema = z.string().trim().toLowerCase().email('البريد الإلكتروني غير صحيح');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(8, 'كلمة المرور قصيرة جداً').max(128),
});

export const passwordSchema = z
  .string()
  .min(10, 'كلمة المرور يجب أن تكون 10 أحرف على الأقل')
  .max(128)
  .regex(/[A-Za-z\u0600-\u06FF]/, 'يجب أن تحتوي كلمة المرور على حرف')
  .regex(/[0-9]/, 'يجب أن تحتوي كلمة المرور على رقم');

export const patientRegisterSchema = z.object({
  firstName: z.string().trim().min(2, 'الاسم الأول مطلوب').max(80),
  lastName: z.string().trim().min(2, 'اسم العائلة مطلوب').max(80),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  locale: z.enum(['ar', 'en']).default('ar'),
});

export const organizationApplySchema = z.object({
  name: z.string().trim().min(2).max(160),
  legalName: z.string().trim().min(2).max(200),
  type: z.enum([
    'CLINIC',
    'HOSPITAL',
    'MEDICAL_CENTER',
    'LABORATORY',
    'IMAGING_CENTER',
    'PHARMACY',
    'REHAB_CENTER',
    'MENTAL_HEALTH_CENTER',
    'OTHER',
  ]),
  countryCode: z.string().trim().length(2).default('YE'),
  city: z.string().trim().min(2).max(80),
  email: emailSchema,
  phone: phoneSchema,
  website: z.string().trim().url().optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional(),
  licenseNumber: z.string().trim().min(2).max(120),
});

export const doctorApplySchema = z.object({
  licenseNumber: z.string().trim().min(2).max(120),
  licenseCountry: z.string().trim().length(2).default('YE'),
  specialties: z.array(z.string().trim().min(2)).min(1).max(8),
  yearsOfExperience: z.coerce.number().int().min(0).max(70),
  bio: z.string().trim().max(3000).optional(),
  languages: z.array(z.string().trim().min(2)).default(['ar']),
});

export const createAppointmentSchema = z.object({
  organizationId: z.string().min(1),
  branchId: z.string().min(1),
  doctorProfileId: z.string().min(1),
  serviceId: z.string().min(1),
  startAt: z.string().datetime(),
  type: z.enum(['IN_PERSON', 'TELEMEDICINE']).default('IN_PERSON'),
  reason: z.string().trim().max(1000).optional(),
  idempotencyKey: z.string().min(8).optional(),
});

const organizationTypes = [
  'CLINIC',
  'HOSPITAL',
  'MEDICAL_CENTER',
  'LABORATORY',
  'IMAGING_CENTER',
  'PHARMACY',
  'REHAB_CENTER',
  'MENTAL_HEALTH_CENTER',
  'OTHER',
] as const;

export const affiliationRequestSchema = z.object({
  organizationId: z.string().min(1),
  branchId: z.string().min(1),
  employmentType: z.string().trim().max(60).optional(),
  message: z.string().trim().max(1000).optional(),
});

export const affiliationInviteSchema = z.object({
  doctorProfileId: z.string().min(1),
  branchId: z.string().min(1),
  employmentType: z.string().trim().max(60).optional(),
  message: z.string().trim().max(1000).optional(),
  serviceIds: z.array(z.string().min(1)).max(100).optional(),
});

export const affiliationActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'ACCEPT', 'DECLINE', 'WITHDRAW', 'SUSPEND', 'REACTIVATE', 'END']),
  note: z.string().trim().max(1000).optional(),
});

export const affiliationServicesSchema = z.object({
  serviceIds: z.array(z.string().min(1)).max(200),
});

export const doctorLeaveSchema = z
  .object({
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
    reason: z.string().trim().max(500).optional(),
    organizationId: z.string().min(1).optional(),
    branchId: z.string().min(1).optional(),
  })
  .refine((value) => new Date(value.endAt).getTime() > new Date(value.startAt).getTime(), {
    message: 'وقت النهاية يجب أن يكون بعد وقت البداية',
    path: ['endAt'],
  });

export const rescheduleAppointmentSchema = z.object({
  startAt: z.string().datetime(),
  organizationId: z.string().min(1).optional(),
  branchId: z.string().min(1).optional(),
  doctorProfileId: z.string().min(1).optional(),
  serviceId: z.string().min(1).optional(),
  reason: z.string().trim().max(1000).optional(),
});

export const organizationPublishSchema = z.object({
  isPublished: z.boolean(),
});

/**
 * Doctor onboarding creates ONE account + ONE DoctorProfile, with optional
 * affiliation requests to existing organizations and/or an independent clinic
 * (CLINIC organization) owned by the same account.
 */
export const doctorOnboardSchema = z
  .object({
    fullName: z.string().trim().min(2).max(160),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    locale: z.enum(['ar', 'en']).default('ar'),
    licenseNumber: z.string().trim().min(2).max(120),
    licenseCountry: z.string().trim().length(2).default('YE'),
    licenseExpiry: z.string().datetime().optional(),
    specialties: z.array(z.string().trim().min(2).max(80)).min(1).max(8),
    yearsOfExperience: z.coerce.number().int().min(0).max(70),
    bio: z.string().trim().max(3000).optional(),
    languages: z.array(z.string().trim().min(2).max(10)).min(1).max(6).default(['ar']),
    city: z.string().trim().max(80).optional(),
    documentsNote: z.string().trim().max(1000).optional(),
    ownClinic: z.boolean().default(false),
    clinic: z
      .object({
        name: z.string().trim().min(2).max(160),
        legalName: z.string().trim().max(200).optional(),
        city: z.string().trim().min(2).max(80),
        address: z.string().trim().max(300).optional(),
        phone: phoneSchema.optional(),
        licenseNumber: z.string().trim().min(2).max(120),
        description: z.string().trim().max(2000).optional(),
        documentsNote: z.string().trim().max(1000).optional(),
      })
      .optional(),
    affiliationRequests: z
      .array(
        z.object({
          organizationId: z.string().min(1),
          branchId: z.string().min(1),
          message: z.string().trim().max(1000).optional(),
        }),
      )
      .max(5)
      .default([]),
  })
  .superRefine((value, ctx) => {
    if (value.ownClinic && !value.clinic) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['clinic'],
        message: 'بيانات العيادة مطلوبة عند تسجيل عيادة خاصة',
      });
    }
    if (!value.ownClinic && value.affiliationRequests.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['affiliationRequests'],
        message: 'اختر موقع عمل حاليًا أو سجّل عيادتك الخاصة',
      });
    }
  });

/**
 * Organization onboarding creates the organization record, primary branch and
 * owner account in one step. Documents are recorded as pending verification
 * metadata; no fake upload/storage integration is implied.
 */
export const organizationOnboardSchema = z.object({
  name: z.string().trim().min(2).max(160),
  legalName: z.string().trim().min(2).max(200),
  type: z.enum(organizationTypes),
  countryCode: z.string().trim().length(2).default('YE'),
  city: z.string().trim().min(2).max(80),
  address: z.string().trim().max(300).optional(),
  email: emailSchema,
  phone: phoneSchema,
  website: z.string().trim().url().optional().or(z.literal('')),
  description: z.string().trim().max(2000).optional(),
  licenseNumber: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(160),
  password: passwordSchema,
  locale: z.enum(['ar', 'en']).default('ar'),
  documentsNote: z.string().trim().max(1000).optional(),
});

export const departmentCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(12).regex(/^[A-Za-z0-9-]+$/, 'الكود يجب أن يحتوي حروفًا وأرقامًا فقط'),
  branchId: z.string().min(1).optional(),
  description: z.string().trim().max(500).optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
});

export const organizationListQuerySchema = paginationSchema.extend({
  type: z.string().optional(),
  countryCode: z.string().length(2).optional(),
  city: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type PatientRegisterInput = z.infer<typeof patientRegisterSchema>;
export type OrganizationApplyInput = z.infer<typeof organizationApplySchema>;
export type DoctorApplyInput = z.infer<typeof doctorApplySchema>;
export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type AffiliationRequestInput = z.infer<typeof affiliationRequestSchema>;
export type AffiliationInviteInput = z.infer<typeof affiliationInviteSchema>;
export type AffiliationActionInput = z.infer<typeof affiliationActionSchema>;
export type AffiliationServicesInput = z.infer<typeof affiliationServicesSchema>;
export type DoctorLeaveInput = z.infer<typeof doctorLeaveSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
export type DoctorOnboardInput = z.infer<typeof doctorOnboardSchema>;
export type OrganizationOnboardInput = z.infer<typeof organizationOnboardSchema>;
export type DepartmentCreateInput = z.infer<typeof departmentCreateSchema>;

export type ApiSuccess<T> = { ok: true; data: T; requestId?: string };
export type ApiError = { ok: false; error: { code: string; message: string; details?: unknown }; requestId?: string };
export type ApiResult<T> = ApiSuccess<T> | ApiError;

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  platformRole: string | null;
  locale: 'ar' | 'en';
  patientProfileId?: string | null;
  doctorProfileId?: string | null;
  memberships: Array<{
    id: string;
    organizationId: string;
    organizationName: string;
    organizationSlug: string;
    title?: string | null;
    roles: string[];
    permissions: string[];
  }>;
};

export * from './permissions';
