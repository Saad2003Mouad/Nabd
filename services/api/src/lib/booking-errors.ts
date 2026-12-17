import { fail } from './http';

const BOOKING_ERRORS: Record<string, { status: number; message: string }> = {
  ORGANIZATION_NOT_FOUND: { status: 404, message: 'المؤسسة غير متوفرة' },
  ORGANIZATION_NOT_AVAILABLE: { status: 404, message: 'المؤسسة غير معتمدة أو غير منشورة للحجز حاليًا' },
  ORGANIZATION_NOT_APPROVED: { status: 422, message: 'يجب اعتماد المؤسسة أولًا قبل إدارة الأطباء' },
  BRANCH_REQUIRED: { status: 422, message: 'يجب تحديد موقع العمل/الفرع' },
  BRANCH_NOT_FOUND: { status: 422, message: 'الفرع غير متوفر' },
  SERVICE_REQUIRED: { status: 422, message: 'يجب تحديد الخدمة' },
  SERVICE_NOT_FOUND: { status: 422, message: 'الخدمة غير متوفرة أو غير قابلة للحجز' },
  SERVICE_NOT_AUTHORIZED: { status: 422, message: 'الطبيب غير مصرح له بتقديم هذه الخدمة في هذا الموقع' },
  DOCTOR_NOT_FOUND: { status: 404, message: 'ملف الطبيب غير موجود' },
  DOCTOR_NOT_VERIFIED: { status: 422, message: 'ملف الطبيب قيد الاعتماد ولم يُفعّل للحجز بعد' },
  DOCTOR_NOT_IN_ORGANIZATION: { status: 422, message: 'الطبيب غير مرتبط بهذه المؤسسة' },
  DOCTOR_NOT_IN_BRANCH: { status: 422, message: 'الطبيب غير مرتبط بهذا الفرع أو ارتباطه غير مفعّل' },
  PATIENT_NOT_IN_ORGANIZATION: { status: 422, message: 'ملف المريض غير مرتبط بهذه المؤسسة' },
  SLOT_CONFLICT: { status: 409, message: 'هذا الموعد لم يعد متاحًا. اختر وقتًا آخر.' },
  SLOT_UNAVAILABLE: { status: 409, message: 'الوقت المختار خارج أوقات العمل المعتمدة أو لم يعد متاحًا.' },
  NOT_FOUND: { status: 404, message: 'العنصر المطلوب غير موجود' },
  FORBIDDEN: { status: 403, message: 'لا تملك صلاحية تنفيذ هذا الإجراء' },
  RESCHEDULE_FORBIDDEN: { status: 403, message: 'لا يمكنك تغيير الطبيب أو الخدمة أو المؤسسة عند إعادة الجدولة' },
  NOT_RESCHEDULABLE: { status: 409, message: 'لا يمكن إعادة جدولة هذا الموعد في حالته الحالية' },
  INVALID_DATE: { status: 422, message: 'تاريخ الموعد غير صحيح' },
  PAST_DATE: { status: 422, message: 'اختر موعدًا قادمًا' },
  TOO_FAR: { status: 422, message: 'لا يمكن الحجز قبل أكثر من 120 يومًا' },
  AFFILIATION_EXISTS: { status: 409, message: 'يوجد طلب أو ارتباط قائم بالفعل لهذا الموقع' },
  AFFILIATION_NOT_ACTIVE: { status: 409, message: 'الارتباط غير مفعّل' },
  INVALID_STATE: { status: 409, message: 'لا يمكن تنفيذ هذا الإجراء على حالة الارتباط الحالية' },
  ACTION_NOT_ALLOWED: { status: 403, message: 'هذا الإجراء غير مسموح لدورك في الارتباط' },
  SCHEDULE_OVERLAP: { status: 409, message: 'يوجد تداخل في أوقات العمل مع جدول آخر للطبيب في نفس اليوم' },
  INVALID_WINDOW: { status: 422, message: 'وقت البداية يجب أن يسبق وقت النهاية' },
  EMAIL_IN_USE: { status: 409, message: 'البريد الإلكتروني مستخدم مسبقًا. سجّل الدخول لإضافة مواقع عمل من حسابك.' },
  PHONE_IN_USE: { status: 409, message: 'رقم الهاتف مستخدم مسبقًا' },
  OWNER_ROLE_NOT_FOUND: { status: 500, message: 'تعذر تهيئة صلاحيات المؤسسة' },
};

export function bookingErrorResponse(error: unknown) {
  const code = error instanceof Error ? error.message : '';
  const entry = BOOKING_ERRORS[code];
  if (!entry) return null;
  return fail(entry.status, code, entry.message);
}
