import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '@nabd/db';
import {
  KnowledgeReviewError,
  getPatientChart,
  listReferenceDocuments,
  loadApprovedLabKnowledge,
  loadApprovedMedicationKnowledge,
  reviewKnowledgeEntity,
  searchApprovedReferenceSections,
} from '../../../../packages/core/src/index';

after(async () => {
  await prisma.$disconnect();
});

test(
  'live DB knowledge loader, lab catalog loader, and FTS reference library respect strict approval & licence gates',
  { skip: !process.env.NABD_DATABASE_URL },
  async () => {
    // Run sequentially against remote pooler to avoid connection saturation
    const medKnowledge = await loadApprovedMedicationKnowledge(prisma);
    const labKnowledge = await loadApprovedLabKnowledge(prisma);
    const refs = await listReferenceDocuments(prisma);
    const search = await searchApprovedReferenceSections(prisma, 'aspirin dosage');

    assert.equal(medKnowledge.loaded, true);
    assert.equal(medKnowledge.loadStatus, 'loaded');
    assert.equal(medKnowledge.interactions.length, 0);
    assert.equal(medKnowledge.safetyRules.length, 0);
    assert.ok(medKnowledge.excludedInteractionCount >= 0);
    assert.equal(labKnowledge.loaded, true);

    // PUBLIC_DOMAIN sources (openFDA & RxNorm) are authorized for operational lookup
    // while NON_COMMERCIAL / unreviewed sources (DDInter, WHO ATC) remain strictly blocked.
    assert.ok(refs.operational.length >= 17);
    assert.ok(refs.blocked.some((b) => b.sourceKey === 'ddinter'));
    assert.ok(refs.blocked.some((b) => b.sourceKey.startsWith('who_atc_ddd')));
    assert.ok(search.hits.length > 0);
    assert.ok(search.hits.every((h) => h.sourceName.toLowerCase().includes('openfda')));
  },
);

test(
  'live DB cross-organization isolation refuses reading patient chart from wrong organization without consent',
  { skip: !process.env.NABD_DATABASE_URL },
  async () => {
    const patient = await prisma.patientProfile.findFirst({ select: { id: true } });
    const otherOrg = await prisma.organization.findFirst({
      where: {
        patients: { none: { patientProfileId: patient?.id ?? 'none' } },
      },
      select: { id: true },
    });

    if (!patient || !otherOrg) return;
    const chart = await getPatientChart(patient.id, otherOrg.id);
    assert.equal(chart.encounters.length, 0);
    assert.equal(chart.prescriptions.length, 0);
    assert.equal(chart.labs.length, 0);
  },
);

test(
  'live DB reviewKnowledgeEntity rejects SUPER_ADMIN approval without independently verified clinician credential',
  { skip: !process.env.NABD_DATABASE_URL },
  async () => {
    const admin = await prisma.user.findUnique({ where: { email: 'admin@nabd.test' }, select: { id: true } });
    const ingredient = await prisma.activeIngredient.findFirst({
      where: { reviewStatus: { in: ['IMPORTED', 'PENDING_REVIEW'] } },
      select: { id: true },
    });
    if (!admin || !ingredient) return;

    const activeCred = await prisma.clinicalReviewerCredential.findFirst({
      where: { userId: admin.id, status: 'VERIFIED', revokedAt: null },
      select: { id: true },
    });
    if (activeCred) return;

    await assert.rejects(
      () =>
        reviewKnowledgeEntity(prisma, {
          entityType: 'ActiveIngredient',
          entityId: ingredient.id,
          decision: 'APPROVED',
          reviewerId: admin.id,
          reason: 'Should fail without clinical credential',
        }),
      (err: unknown) => err instanceof KnowledgeReviewError && err.code === 'REVIEWER_CREDENTIAL_REQUIRED',
    );
  },
);
