import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpError, type AuthenticatedUser } from '@nabd/auth';
import { prisma } from '@nabd/db';
import {
  assertStoredFileDeleteAccess,
  assertStoredFileReadAccess,
  hasOrganizationPermission,
  type StoredFileRecord,
} from './authorization';

type Membership = AuthenticatedUser['memberships'][number];

function membership(organizationId: string, permissions: string[]): Membership {
  return {
    id: `membership-${organizationId}`,
    organizationId,
    organizationName: organizationId,
    organizationSlug: organizationId,
    title: 'Employee',
    roles: ['LAB_TECH'],
    permissions,
  };
}

function user(input: {
  patientProfileId?: string | null;
  doctorProfileId?: string | null;
  memberships?: Membership[];
} = {}) {
  return {
    id: 'user-current',
    email: 'current@example.invalid',
    name: 'Current user',
    phone: null,
    avatarFileId: null,
    platformRole: null,
    locale: 'ar',
    timezone: 'Asia/Aden',
    sessionId: 'session-current',
    patientProfileId: input.patientProfileId ?? null,
    doctorProfileId: input.doctorProfileId ?? null,
    memberships: input.memberships ?? [],
  } as AuthenticatedUser;
}

function file(input: Partial<StoredFileRecord> = {}): StoredFileRecord {
  return {
    id: 'file-1',
    organizationId: null,
    uploaderId: 'uploader-1',
    ownerType: 'PATIENT_PROFILE',
    ownerId: 'patient-owner',
    bucket: 'patient-documents',
    storageKey: 'nabd/v1/private/ab/file.pdf',
    fileName: 'record.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 100,
    checksum: 'checksum',
    status: 'READY',
    isPublic: false,
    ...input,
  };
}

async function withStub(target: object, key: string, replacement: unknown, run: () => Promise<void>) {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, writable: true, value: replacement });
  try {
    await run();
  } finally {
    if (descriptor) Object.defineProperty(target, key, descriptor);
    else Reflect.deleteProperty(target, key);
  }
}

async function expectForbidden(run: () => Promise<unknown>) {
  await assert.rejects(run, (error: unknown) => error instanceof HttpError && error.status === 403);
}

test('organization permissions are tenant-scoped and honor explicit wildcards', () => {
  const principal = user({ memberships: [membership('clinic-a', ['labs:*'])] });
  assert.equal(hasOrganizationPermission(principal, 'clinic-a', 'labs:read'), true);
  assert.equal(hasOrganizationPermission(principal, 'clinic-a', 'clinical:read'), false);
  assert.equal(hasOrganizationPermission(principal, 'clinic-b', 'labs:read'), false);
});

test('patient documents require matching consent and a relevant employee permission', async () => {
  const findConsent = prisma.patientConsent.findFirst;
  let query: unknown;
  await withStub(prisma.patientConsent, 'findFirst', async (input: unknown) => {
    query = input;
    return null;
  }, async () => {
    const employee = user({ memberships: [membership('clinic-a', ['clinical:read'])] });
    await expectForbidden(() => assertStoredFileReadAccess(employee, file()));
    const args = query as { where: { patientProfileId: string; granteeOrganizationId: { in: string[] }; grantorOrganizationId: string | null; status: string } };
    assert.equal(args.where.patientProfileId, 'patient-owner');
    assert.deepEqual(args.where.granteeOrganizationId.in, ['clinic-a']);
    assert.equal(args.where.grantorOrganizationId, null);
    assert.equal(args.where.status, 'ACTIVE');

    const unprivilegedEmployee = user({ memberships: [membership('clinic-a', ['patients:read'])] });
    await expectForbidden(() => assertStoredFileReadAccess(unprivilegedEmployee, file()));
  });

  await withStub(prisma.patientConsent, 'findFirst', async () => ({ granteeOrganizationId: 'clinic-a' }), async () => {
    const authorizedEmployee = user({ memberships: [membership('clinic-a', ['clinical:read'])] });
    await assertStoredFileReadAccess(authorizedEmployee, file());
  });
  assert.equal(typeof findConsent, 'function');
});

test('lab reports cannot cross organizations without consent', async () => {
  await withStub(prisma.labOrder, 'findFirst', async () => ({
    id: 'order-1',
    organizationId: 'clinic-source',
    doctorProfileId: 'doctor-source',
    organizationPatient: { patientProfileId: 'patient-owner' },
  }), async () => withStub(prisma.patientConsent, 'findFirst', async (input: unknown) => {
    const where = (input as { where: { grantorOrganizationId: string } }).where;
    assert.equal(where.grantorOrganizationId, 'clinic-source');
    return null;
  }, async () => {
    const unrelatedClinic = user({
      memberships: [membership('clinic-receiver', ['labs:read'])],
    });
    await expectForbidden(() => assertStoredFileReadAccess(unrelatedClinic, file({
      ownerType: 'LAB_ORDER',
      ownerId: 'order-1',
      organizationId: 'clinic-source',
      bucket: 'lab-reports',
    })));
  }));
});

test('message files require conversation participation and sender ownership for deletion', async () => {
  await withStub(prisma.messageAttachment, 'findFirst', async () => ({
    message: { conversationId: 'conversation-1' },
  }), async () => withStub(prisma.conversationParticipant, 'findUnique', async () => null, async () => {
    const outsider = user();
    const attachmentFile = file({ ownerType: 'MESSAGE_ATTACHMENT', ownerId: 'attachment-1' });
    await expectForbidden(() => assertStoredFileReadAccess(outsider, attachmentFile));
  }));

  await withStub(prisma.messageAttachment, 'findFirst', async () => ({
    message: { conversationId: 'conversation-1' },
  }), async () => withStub(prisma.conversationParticipant, 'findUnique', async () => ({ id: 'participant-1' }), async () => {
    await assertStoredFileReadAccess(user(), file({ ownerType: 'MESSAGE_ATTACHMENT', ownerId: 'attachment-1' }));
  }));

  await withStub(prisma.messageAttachment, 'findFirst', async () => ({
    message: { senderId: 'another-user', conversationId: 'conversation-1' },
  }), async () => expectForbidden(() => assertStoredFileDeleteAccess(
    user(), file({ ownerType: 'MESSAGE_ATTACHMENT', ownerId: 'attachment-1' }),
  )));
});

test('public media cannot be downloaded through the private-file route', async () => {
  await expectForbidden(() => assertStoredFileReadAccess(user(), file({
    bucket: 'public-media',
    isPublic: true,
  })));
});
