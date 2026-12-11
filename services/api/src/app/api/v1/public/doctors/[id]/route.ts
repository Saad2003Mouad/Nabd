import { getDoctorById } from '@nabd/core';
import { fail, handleError, ok } from '@/lib/http';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const doctor = await getDoctorById(id);
    if (!doctor) return fail(404, 'NOT_FOUND', 'الطبيب غير موجود');
    return ok(doctor);
  } catch (error) {
    return handleError(error);
  }
}
