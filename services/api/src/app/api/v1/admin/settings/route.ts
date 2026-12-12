import { prisma } from '@nabd/db';
import { z } from 'zod';
import { requirePlatformAdmin } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';

const ALLOWED = new Set([
  'features.ai',
  'features.payments',
  'features.secure_storage',
  'features.telemedicine',
  'platform.default_locale',
  'platform.default_currency',
]);

const schema = z.object({
  key: z.string().min(1).max(80),
  value: z.union([z.boolean(), z.string().max(120), z.number()]),
});

export async function PATCH(request: Request) {
  try {
    const admin = await requirePlatformAdmin(request);
    if (admin.platformRole !== 'SUPER_ADMIN') {
      return fail(403, 'PERMISSION_DENIED', 'تعديل إعدادات المنصة يتطلب صلاحية مشرف المنصة');
    }
    const input = schema.parse(await readJson(request));
    if (!ALLOWED.has(input.key)) {
      return fail(422, 'KEY_NOT_ALLOWED', 'هذا الإعداد غير قابل للتعديل من هنا');
    }
    if (input.key === 'features.payments' && input.value === true) {
      return fail(422, 'PAYMENTS_UNAVAILABLE', 'لا توجد بوابة دفع مكتملة لتفعيل المدفوعات الإلكترونية');
    }

    const setting = await prisma.platformSetting.upsert({
      where: { key: input.key },
      update: { value: input.value, updatedById: admin.id },
      create: { key: input.key, value: input.value, updatedById: admin.id },
    });

    await writeAudit({
      actorUserId: admin.id,
      action: 'platform_setting.updated',
      entity: 'PlatformSetting',
      entityId: setting.id,
      metadata: { key: input.key, value: input.value },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    return ok(setting);
  } catch (error) {
    return handleError(error);
  }
}
