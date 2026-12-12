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

export const patientRegisterSchema = z.object({
  firstName: z.string().trim().min(2, 'الاسم الأول مطلوب').max(80),
  lastName: z.string().trim().min(2, 'اسم العائلة مطلوب').max(80),
  email: emailSchema,
  phone: phoneSchema,
  password: z
    .string()
    .min(10, 'كلمة المرور يجب أن تكون 10 أحرف على الأقل')
    .max(128)
    .regex(/[A-Za-z\u0600-\u06FF]/, 'يجب أن تحتوي كلمة المرور على حرف')
    .regex(/[0-9]/, 'يجب أن تحتوي كلمة المرور على رقم'),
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
