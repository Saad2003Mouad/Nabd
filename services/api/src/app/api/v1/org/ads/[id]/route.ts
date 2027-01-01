import { getTenantContext } from '@nabd/auth';
import { fail, handleError } from '@/lib/http';

// Advertising is managed exclusively by the platform administration.
// Organization advertising permissions are retired; these routes always deny.
function retired() {
  return fail(
    403,
    'ORG_ADS_RETIRED',
    'إدارة الإعلانات متاحة لإدارة المنصة فقط. لم تعد إعلانات المؤسسات مدعومة.',
  );
}

export async function GET(request: Request) {
  try {
    await getTenantContext(request);
    return retired();
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    await getTenantContext(request);
    return retired();
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await getTenantContext(request);
    return retired();
  } catch (error) {
    return handleError(error);
  }
}
