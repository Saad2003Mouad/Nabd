import { handleError, ok } from '@/lib/http';
import { aiStatus } from '@/lib/ai/orchestrator';

export async function GET() {
  try {
    return ok(aiStatus());
  } catch (error) {
    return handleError(error);
  }
}
