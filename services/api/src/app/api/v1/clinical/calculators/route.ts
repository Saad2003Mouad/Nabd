import { requireSession } from '@nabd/auth';
import { calculatorCategories, listCalculators } from '@nabd/core';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    await requireSession(request);
    return ok({ calculators: listCalculators(), categories: calculatorCategories() });
  } catch (error) {
    return handleError(error);
  }
}
