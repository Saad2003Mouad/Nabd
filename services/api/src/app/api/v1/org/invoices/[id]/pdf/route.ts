import { prisma } from '@nabd/db';
import { getTenantContext } from '@nabd/auth';
import { writeAudit } from '@nabd/core';
import { clientIp, fail, handleError } from '@/lib/http';
import { renderInvoicePdf } from '@/lib/pdf';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * Generate an invoice PDF on demand for the caller's active organization.
 * Nothing is stored: each download is authorized, rendered in memory, audited,
 * and returned with no-store headers.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const tenant = await getTenantContext(request, 'finance:read');
    const { id } = await params;

    const invoice = await prisma.invoice.findFirst({
      where: { id, organizationId: tenant.organizationId },
      include: {
        items: true,
        payments: { where: { status: 'SUCCEEDED' }, orderBy: { paidAt: 'asc' } },
        organizationPatient: {
          include: {
            patientProfile: { include: { user: { select: { name: true } } } },
          },
        },
        organization: {
          select: {
            name: true,
            legalName: true,
            phone: true,
            email: true,
            city: true,
            countryCode: true,
            timezone: true,
            currency: true,
          },
        },
      },
    });
    if (!invoice || invoice.organizationId !== tenant.organizationId) {
      return fail(404, 'NOT_FOUND', 'الفاتورة غير موجودة ضمن هذه المؤسسة.');
    }

    const pdf = await renderInvoicePdf({
      organization: invoice.organization,
      patient: {
        name: invoice.organizationPatient.patientProfile.user.name,
        fileNumber: invoice.organizationPatient.fileNumber,
      },
      invoice: {
        number: invoice.number,
        status: invoice.status,
        currency: invoice.currency,
        subtotal: invoice.subtotal.toString(),
        tax: invoice.tax.toString(),
        total: invoice.total.toString(),
        issuedAt: invoice.issuedAt,
        dueAt: invoice.dueAt,
        paidAt: invoice.paidAt,
        createdAt: invoice.createdAt,
        items: invoice.items.map((item) => ({
          description: item.description,
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
          total: item.total.toString(),
        })),
        payments: invoice.payments.map((payment) => ({
          amount: payment.amount.toString(),
          method: payment.method,
          paidAt: payment.paidAt,
          reference: payment.providerRef,
        })),
      },
      generatedAt: new Date(),
    });

    await writeAudit({
      organizationId: tenant.organizationId,
      actorUserId: tenant.user.id,
      action: 'invoice.pdf_generated',
      entity: 'Invoice',
      entityId: invoice.id,
      metadata: {
        number: invoice.number,
        bytes: pdf.byteLength,
        generatedOnDemand: true,
      },
      ip: clientIp(request),
      userAgent: request.headers.get('user-agent'),
    });

    const safeNumber = invoice.number.replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || invoice.id;
    return new Response(Buffer.from(pdf), {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `attachment; filename="invoice-${safeNumber}.pdf"`,
        'content-length': String(pdf.byteLength),
        'cache-control': 'private, no-store, max-age=0',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
