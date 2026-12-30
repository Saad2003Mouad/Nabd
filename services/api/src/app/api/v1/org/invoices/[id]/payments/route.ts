import { prisma } from '@nabd/db';
import { z } from 'zod';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError, ok, readJson } from '@/lib/http';
import { withIdempotency } from '@/lib/idempotency';

const schema = z.object({
  amount: z.number().positive().max(10_000_000),
  method: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'WALLET', 'OTHER']).default('CASH'),
  reference: z.string().trim().max(120).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'finance:write');
    const { id } = await params;
    const input = schema.parse(await readJson(request));

    const invoice = await prisma.invoice.findFirst({
      where: { id, organizationId: tenant.organizationId },
      include: { payments: { where: { status: 'SUCCEEDED' }, select: { amount: true } } },
    });
    if (!invoice) return fail(404, 'NOT_FOUND', 'الفاتورة غير موجودة');
    if (invoice.status === 'VOID' || invoice.status === 'REFUNDED') {
      return fail(409, 'INVOICE_CLOSED', 'لا يمكن تسجيل دفعة على فاتورة ملغاة أو مستردة');
    }

    const paid = invoice.payments.reduce((total, payment) => total + Number(payment.amount), 0);
    const remaining = Number(invoice.total) - paid;
    if (input.amount > remaining + 0.01) {
      return fail(422, 'AMOUNT_EXCEEDS_BALANCE', 'المبلغ أكبر من المتبقي على الفاتورة');
    }

    const { data: payment, replayed } = await withIdempotency(
      request,
      {
        userId: tenant.user.id,
        organizationId: tenant.organizationId,
        endpoint: `POST:/api/v1/org/invoices/${id}/payments`,
        payload: input,
      },
      async () => {
        const created = await prisma.$transaction(async (tx) => {
          const rec = await tx.payment.create({
            data: {
              organizationId: tenant.organizationId,
              invoiceId: invoice.id,
              amount: input.amount,
              currency: invoice.currency,
              method: input.method,
              status: 'SUCCEEDED',
              provider: 'manual',
              providerRef: input.reference,
              paidAt: new Date(),
              createdById: tenant.user.id,
            },
          });

          const newPaid = paid + input.amount;
          const status = newPaid >= Number(invoice.total) - 0.01 ? 'PAID' : 'PARTIALLY_PAID';
          await tx.invoice.update({
            where: { id: invoice.id },
            data: {
              status,
              ...(status === 'PAID' ? { paidAt: new Date() } : {}),
            },
          });

          return rec;
        });

        await writeAudit({
          organizationId: tenant.organizationId,
          actorUserId: tenant.user.id,
          action: 'payment.recorded',
          entity: 'Payment',
          entityId: created.id,
          metadata: { invoice: invoice.number, amount: input.amount, method: input.method, provider: 'manual' },
          ip: clientIp(request),
          userAgent: request.headers.get('user-agent'),
        });

        return created;
      },
    );

    return ok(payment, {
      status: replayed ? 200 : 201,
      ...(replayed ? { headers: { 'x-idempotent-replay': 'true' } } : {}),
    });
  } catch (error) {
    return handleError(error);
  }
}
