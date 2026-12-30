import { prisma } from '@nabd/db';
import { requireSession } from '@nabd/auth';
import {
  calculatorCategories,
  calculatorRegistryVersionUsable,
  listCalculators,
} from '@nabd/core';
import { handleError, ok } from '@/lib/http';

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const allCalculators = listCalculators();
    // Only registry versions that are explicitly APPROVED by a qualified
    // clinical reviewer, reviewed, published, and in date may be presented as
    // usable clinical calculators. Unapproved/PENDING_REVIEW versions are
    // withheld rather than shown as published clinical knowledge.
    const versions = await prisma.clinicalCalculatorVersion.findMany({
      where: {
        reviewStatus: 'APPROVED',
        reviewedAt: { not: null },
        publishedAt: { not: null },
      },
      select: {
        id: true,
        version: true,
        reviewStatus: true,
        reviewedAt: true,
        publishedAt: true,
        effectiveAt: true,
        expiresAt: true,
        calculator: { select: { code: true } },
      },
    });
    const approvedKeys = new Set<string>();
    for (const row of versions) {
      if (!row.calculator?.code) continue;
      if (!calculatorRegistryVersionUsable(row)) continue;
      approvedKeys.add(`${row.calculator.code}:${row.version}`);
    }
    const calculators = allCalculators.filter((calculator) => approvedKeys.has(`${calculator.id}:${calculator.version}`));
    const availableCategories = new Set(calculators.map((calculator) => calculator.category));
    return ok({
      calculators,
      categories: calculatorCategories().filter((category) => availableCategories.has(category.id)),
      approvalRequired: true,
      withheldUnapprovedCount: allCalculators.length - calculators.length,
    });
  } catch (error) {
    return handleError(error);
  }
}
