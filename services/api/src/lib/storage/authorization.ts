import { prisma } from '@nabd/db';
import { HttpError, hasPlatformPermission, requireSession, type AuthenticatedUser } from '@nabd/auth';

export type StoredFileRecord = {
  id: string;
  organizationId: string | null;
  uploaderId: string | null;
  ownerType: string;
  ownerId: string | null;
  bucket: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string | null;
  status: string;
  isPublic: boolean;
};

export async function requireActiveUser(request: Request) {
  const user = await requireSession(request);
  const current = await prisma.user.findUnique({ where: { id: user.id }, select: { status: true } });
  if (!current || current.status !== 'ACTIVE') {
    throw new HttpError(403, 'ACCOUNT_INACTIVE', 'الحساب غير مفعّل للوصول إلى الملفات');
  }
  return user;
}

function permissionMatches(granted: string, required: string) {
  return granted === '*' || granted === required || (granted.endsWith(':*') && required.startsWith(granted.slice(0, -1)));
}

export function hasOrganizationPermission(user: AuthenticatedUser, organizationId: string, permission: string) {
  const membership = user.memberships.find((item) => item.organizationId === organizationId);
  return Boolean(membership?.permissions.some((granted) => permissionMatches(granted, permission)));
}

export function requireOrganizationPermission(user: AuthenticatedUser, organizationId: string, permission: string) {
  if (!hasOrganizationPermission(user, organizationId, permission)) {
    throw new HttpError(403, 'FILE_PERMISSION_DENIED', 'لا تملك الصلاحية المطلوبة في هذه المؤسسة');
  }
}

function hasDoctorReviewAccess(user: AuthenticatedUser) {
  return hasPlatformPermission(user, 'doctors:review');
}

function hasOrganizationReviewAccess(user: AuthenticatedUser) {
  return hasPlatformPermission(user, 'organizations:review');
}

async function hasFileConsent(
  user: AuthenticatedUser,
  patientProfileId: string,
  sourceOrganizationId: string | null,
  scopes: Array<'DOCUMENTS' | 'LABS' | 'FULL_RECORD'>,
  requiredPermissions: string[] = ['clinical:read'],
) {
  const eligibleOrganizations = user.memberships
    .filter((membership) => membership.organizationId !== 'platform' &&
      membership.permissions.some((permission) => requiredPermissions.some((required) => permissionMatches(permission, required))))
    .map((membership) => membership.organizationId);
  if (!eligibleOrganizations.length) return false;

  const consent = await prisma.patientConsent.findFirst({
    where: {
      patientProfileId,
      granteeOrganizationId: { in: eligibleOrganizations },
      grantorOrganizationId: sourceOrganizationId,
      scope: { in: scopes },
      status: 'ACTIVE',
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { granteeOrganizationId: true },
  });
  return Boolean(consent && requiredPermissions.some((required) => hasOrganizationPermission(user, consent.granteeOrganizationId, required)));
}

async function hasDoctorAffiliation(user: AuthenticatedUser, organizationId: string, doctorProfileId?: string | null) {
  if (!doctorProfileId || user.doctorProfileId !== doctorProfileId) return false;
  return Boolean(await prisma.doctorOrganization.findFirst({
    where: { doctorProfileId, organizationId, status: 'ACTIVE' },
    select: { id: true },
  }));
}

export async function assertLabOrderUploadAccess(
  user: AuthenticatedUser,
  order: { id: string; organizationId: string; doctorProfileId: string },
) {
  if (hasOrganizationPermission(user, order.organizationId, 'labs:write')) return;
  if (await hasDoctorAffiliation(user, order.organizationId, order.doctorProfileId)) return;
  throw new HttpError(403, 'FILE_PERMISSION_DENIED', 'لا تملك صلاحية رفع تقرير لهذا الطلب');
}

async function assertPatientDocumentAccess(user: AuthenticatedUser, file: StoredFileRecord) {
  if (user.patientProfileId && file.ownerId === user.patientProfileId) return;
  if (!file.ownerId) throw new HttpError(403, 'FILE_PERMISSION_DENIED', 'لا تملك صلاحية الوصول لهذا الملف');

  const isLabReport = file.bucket === 'lab-reports';
  const scopes = isLabReport ? ['LABS', 'DOCUMENTS', 'FULL_RECORD'] as const : ['DOCUMENTS', 'FULL_RECORD'] as const;
  const permissions = isLabReport ? ['clinical:read', 'labs:read'] : ['clinical:read'];
  if (!(await hasFileConsent(user, file.ownerId, null, [...scopes], permissions))) {
    throw new HttpError(403, 'FILE_PERMISSION_DENIED', 'لا توجد موافقة فعّالة تتيح هذا المستند للمؤسسة');
  }
}

export async function assertStoredFileReadAccess(user: AuthenticatedUser, file: StoredFileRecord) {
  if (file.status !== 'READY') throw new HttpError(404, 'FILE_NOT_AVAILABLE', 'الملف غير متاح');
  if (file.isPublic || file.bucket === 'public-media') {
    throw new HttpError(403, 'PUBLIC_FILE_ROUTE_REQUIRED', 'استخدم مسار الوسائط العامة');
  }

  switch (file.ownerType) {
    case 'PATIENT_PROFILE':
      if (!['patient-documents', 'lab-reports'].includes(file.bucket)) break;
      await assertPatientDocumentAccess(user, file);
      return;
    case 'LAB_ORDER': {
      if (file.bucket !== 'lab-reports' || !file.ownerId || !file.organizationId) break;
      const order = await prisma.labOrder.findFirst({
        where: { id: file.ownerId, organizationId: file.organizationId },
        select: { id: true, organizationId: true, doctorProfileId: true, organizationPatient: { select: { patientProfileId: true } } },
      });
      if (!order) break;
      if (user.patientProfileId === order.organizationPatient.patientProfileId) return;
      if (hasOrganizationPermission(user, order.organizationId, 'labs:read') ||
        hasOrganizationPermission(user, order.organizationId, 'labs:write')) return;
      if (await hasDoctorAffiliation(user, order.organizationId, order.doctorProfileId)) return;
      if (await hasFileConsent(user, order.organizationPatient.patientProfileId, order.organizationId, ['LABS', 'DOCUMENTS', 'FULL_RECORD'], ['clinical:read', 'labs:read'])) return;
      break;
    }
    case 'ORGANIZATION_PATIENT': {
      if (!file.ownerId || !file.organizationId) break;
      const patient = await prisma.organizationPatient.findFirst({
        where: { id: file.ownerId, organizationId: file.organizationId },
        select: { patientProfileId: true },
      });
      if (patient && user.patientProfileId === patient.patientProfileId) return;
      if (patient && hasOrganizationPermission(user, file.organizationId, 'clinical:read')) return;
      if (patient && await hasFileConsent(user, patient.patientProfileId, file.organizationId, ['DOCUMENTS', 'FULL_RECORD'])) return;
      break;
    }
    case 'DOCTOR_PROFILE':
      if (file.bucket !== 'doctor-verification' || !file.ownerId) break;
      if (user.doctorProfileId === file.ownerId || hasDoctorReviewAccess(user)) return;
      break;
    case 'ORGANIZATION':
      if (file.bucket !== 'organization-documents' || !file.organizationId || file.ownerId !== file.organizationId) break;
      if (hasOrganizationPermission(user, file.organizationId, 'settings:read') ||
        hasOrganizationPermission(user, file.organizationId, 'settings:write') || hasOrganizationReviewAccess(user)) return;
      break;
    case 'MESSAGE_ATTACHMENT': {
      if (file.bucket !== 'patient-documents' || !file.ownerId) break;
      const attachment = await prisma.messageAttachment.findFirst({
        where: { id: file.ownerId, fileObjectId: file.id },
        select: { message: { select: { conversationId: true } } },
      });
      if (!attachment) break;
      const participant = await prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId: attachment.message.conversationId, userId: user.id } },
        select: { id: true },
      });
      if (participant) return;
      break;
    }
  }

  throw new HttpError(403, 'FILE_PERMISSION_DENIED', 'لا تملك صلاحية الوصول لهذا الملف');
}

export async function assertStoredFileDeleteAccess(user: AuthenticatedUser, file: StoredFileRecord) {
  switch (file.ownerType) {
    case 'PATIENT_PROFILE':
      if (user.patientProfileId && file.ownerId === user.patientProfileId) return;
      break;
    case 'LAB_ORDER':
      if (file.organizationId && hasOrganizationPermission(user, file.organizationId, 'labs:write')) return;
      break;
    case 'DOCTOR_PROFILE':
      if (file.ownerId && user.doctorProfileId === file.ownerId) {
        const verification = await prisma.verificationDocument.findFirst({
          where: { fileId: file.id },
          select: { status: true },
        });
        if (!verification || ['PENDING', 'ADDITIONAL_INFO_REQUIRED'].includes(verification.status)) return;
      }
      if (hasDoctorReviewAccess(user)) return;
      break;
    case 'ORGANIZATION':
      if (file.organizationId && hasOrganizationPermission(user, file.organizationId, 'settings:write')) return;
      if (hasOrganizationReviewAccess(user)) return;
      break;
    case 'PLATFORM':
      if (file.bucket === 'public-media' && hasPlatformPermission(user, 'media:manage')) return;
      break;
    case 'MESSAGE_ATTACHMENT': {
      if (file.bucket !== 'patient-documents' || !file.ownerId) break;
      const attachment = await prisma.messageAttachment.findFirst({
        where: { id: file.ownerId, fileObjectId: file.id },
        select: { message: { select: { senderId: true, conversationId: true } } },
      });
      if (!attachment || attachment.message.senderId !== user.id) break;
      const participant = await prisma.conversationParticipant.findUnique({
        where: { conversationId_userId: { conversationId: attachment.message.conversationId, userId: user.id } },
        select: { id: true },
      });
      if (participant) return;
      break;
    }
  }
  throw new HttpError(403, 'FILE_PERMISSION_DENIED', 'لا تملك صلاحية حذف هذا الملف');
}
