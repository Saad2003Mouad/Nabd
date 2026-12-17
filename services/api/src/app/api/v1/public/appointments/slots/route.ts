import { getAvailableSlots } from '@nabd/core';
import { bookingErrorResponse } from '@/lib/booking-errors';
import { fail, handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const organizationId = url.searchParams.get('organizationId');
    const branchId = url.searchParams.get('branchId');
    const doctorProfileId = url.searchParams.get('doctorProfileId');
    const date = url.searchParams.get('date');
    const serviceId = url.searchParams.get('serviceId');
    if (!organizationId || !branchId || !doctorProfileId || !date || !serviceId) {
      return fail(
        400,
        'MISSING_PARAMS',
        'organizationId وbranchId وdoctorProfileId وserviceId والتاريخ مطلوبة',
      );
    }

    const result = await getAvailableSlots({
      organizationId,
      branchId,
      doctorProfileId,
      serviceId,
      date,
    });
    return ok(result);
  } catch (error) {
    return bookingErrorResponse(error) ?? handleError(error);
  }
}
