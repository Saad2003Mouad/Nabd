import { createHash, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { errors as joseErrors, SignJWT, jwtVerify } from 'jose';
import { prisma } from '@nabd/db';
import type { SessionUser } from '@nabd/contracts';

export const SESSION_COOKIE = process.env.NABD_SESSION_COOKIE?.trim() || 'nabd_session';
export const SESSION_TTL_SECONDS = Number(process.env.NABD_SESSION_TTL_SECONDS || 60 * 60 * 24 * 7);

export const PLATFORM_PERMISSIONS: Record<string, string[]> = {
  SUPER_ADMIN: ['platform:*', 'organizations:review', 'doctors:review', 'users:manage', 'billing:manage', 'ads:manage', 'audit:read', 'settings:manage', 'support:manage'],
  SUPPORT: ['platform:read', 'support:manage', 'users:read', 'audit:read'],
  COMPLIANCE: ['platform:read', 'organizations:review', 'doctors:review', 'audit:read', 'users:read'],
  FINANCE: ['platform:read', 'billing:manage', 'audit:read'],
};

export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  ORG_OWNER: ['org:*', 'patients:*', 'appointments:*', 'clinical:*', 'prescriptions:*', 'labs:*', 'imaging:*', 'inventory:*', 'finance:*', 'staff:*', 'settings:*', 'reports:*', 'audit:read', 'ads:*'],
  ORG_ADMIN: ['org:read', 'org:write', 'patients:*', 'appointments:*', 'clinical:read', 'inventory:read', 'inventory:write', 'finance:read', 'staff:*', 'settings:*', 'reports:*', 'audit:read', 'ads:*'],
  DOCTOR: ['patients:read', 'appointments:read', 'appointments:write', 'clinical:read', 'clinical:write', 'prescriptions:write', 'labs:write', 'imaging:write', 'reports:read'],
  RECEPTIONIST: ['patients:read', 'patients:write', 'appointments:read', 'appointments:write', 'queue:read', 'queue:write', 'finance:read'],
  NURSE: ['patients:read', 'appointments:read', 'clinical:read', 'clinical:write', 'queue:read', 'queue:write'],
  ACCOUNTANT: ['finance:read', 'finance:write', 'reports:read', 'patients:read'],
  LAB_TECH: ['patients:read', 'labs:read', 'labs:write'],
  RADIOLOGIST: ['patients:read', 'imaging:read', 'imaging:write'],
  PHARMACIST: ['patients:read', 'prescriptions:read', 'prescriptions:write', 'inventory:read', 'inventory:write'],
};

type SessionPayload = {
  sub: string;
  sid: string;
  pr?: string | null;
};

export type AuthenticatedUser = SessionUser & {
  sessionId: string;
  phone?: string | null;
  avatarFileId?: string | null;
  timezone: string;
};

export type TenantContext = {
  user: AuthenticatedUser;
  organizationId: string;
  membershipId: string;
  roleKeys: string[];
  permissions: string[];
};

function secretKey() {
  const secret = process.env.NABD_AUTH_SECRET?.trim();
  if (!secret) {
    throw new Error('NABD_AUTH_SECRET is not configured');
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string | null | undefined) {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function createSession(
  userId: string,
  platformRole: string | null,
  meta: { userAgent?: string | null; ip?: string | null } = {},
) {
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const token = await new SignJWT({ sid: sessionId, pr: platformRole } satisfies Omit<SessionPayload, 'sub'>)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .setJti(sessionId)
    .sign(secretKey());

  await prisma.userSession.create({
    data: {
      id: sessionId,
      userId,
      tokenHash: hashToken(token),
      userAgent: meta.userAgent?.slice(0, 500) ?? null,
      ip: meta.ip ?? null,
      expiresAt,
    },
  });

  return { token, sessionId, expiresAt };
}

export async function revokeSession(sessionId: string) {
  await prisma.userSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

function readToken(request: Request) {
  const authorization = request.headers.get('authorization');
  if (authorization?.toLowerCase().startsWith('bearer ')) {
    return authorization.slice(7).trim();
  }
  const cookie = request.headers.get('cookie') ?? '';
  for (const part of cookie.split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === SESSION_COOKIE) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/**
 * True when the request explicitly carries a session credential (bearer token
 * or session cookie), even if that credential later fails verification. Routes
 * use this to distinguish an anonymous request from a failed session lookup so
 * a broken/expired session is never silently downgraded to an anonymous role.
 */
export function hasSessionCredential(request: Request): boolean {
  return Boolean(readToken(request));
}

export async function getSessionFromRequest(request: Request): Promise<AuthenticatedUser | null> {
  const token = readToken(request);
  if (!token) return null;
  return getSessionByToken(token);
}

/**
 * Supabase's pooler occasionally closes idle sockets, which Prisma surfaces as
 * a transient P1017/connection-reset error. A session check is read-only, so a
 * short retry is safe and avoids bouncing a signed-in user back to `/login`.
 */
function isTransientConnectionError(error: unknown) {
  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  if (['P1001', 'P1002', 'P1008', 'P1017'].includes(code)) return true;
  const message = error instanceof Error ? error.message : '';
  return /connection reset|forcibly closed|server has closed the connection|can't reach database server/i.test(message);
}

async function readSessionWithRetry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientConnectionError(error) || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
    }
  }
  throw lastError;
}

export async function getSessionByToken(token: string): Promise<AuthenticatedUser | null> {
  // Resolve configuration before handling invalid tokens. If the signing key
  // is missing, treating that as an invalid cookie silently redirects every
  // signed-in user to /login and hides the deployment error.
  const key = secretKey();
  let payload: SessionPayload;
  try {
    const verified = await jwtVerify(token, key);
    payload = verified.payload as unknown as SessionPayload;
  } catch (error) {
    // If this exact token is still recorded as active, another runtime issued
    // it with a different key. Surface that deployment mismatch instead of
    // silently treating the user as signed out.
    if (error instanceof joseErrors.JWSSignatureVerificationFailed) {
      const issuedSession = await prisma.userSession.findFirst({
        where: {
          tokenHash: hashToken(token),
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });
      if (issuedSession) {
        throw new Error('NABD_AUTH_SECRET differs between the session issuing and verifying runtimes');
      }
    }
    return null;
  }

  const session = await readSessionWithRetry(() => prisma.userSession.findFirst({
    where: {
      id: payload.sid,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      tokenHash: hashToken(token),
    },
    include: {
      user: {
        include: {
          patientProfile: { select: { id: true } },
          doctorProfile: { select: { id: true } },
          memberships: {
            where: { status: 'ACTIVE' },
            select: {
              id: true,
              organizationId: true,
              title: true,
              organization: { select: { id: true, name: true, slug: true } },
              roles: {
                include: {
                  role: {
                    include: {
                      permissions: { include: { permission: { select: { key: true } } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  }));

  if (!session) return null;

  const memberships = session.user.memberships.map((membership) => {
    const roleKeys = membership.roles.map((item) => item.role.key);
    const explicit = membership.roles.flatMap((item) =>
      item.role.permissions.map((rp) => rp.permission.key),
    );
    const fallback = roleKeys.flatMap((key) => DEFAULT_ROLE_PERMISSIONS[key] ?? []);
    return {
      id: membership.id,
      organizationId: membership.organizationId,
      organizationName: membership.organization.name,
      organizationSlug: membership.organization.slug,
      title: membership.title,
      roles: roleKeys,
      permissions: Array.from(new Set([...explicit, ...fallback])),
    };
  });

  const platformPermissions = session.user.platformRole
    ? PLATFORM_PERMISSIONS[session.user.platformRole] ?? []
    : [];

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    phone: session.user.phone,
    avatarFileId: session.user.avatarFileId,
    platformRole: session.user.platformRole,
    locale: session.user.locale === 'en' ? 'en' : 'ar',
    timezone: session.user.timezone,
    patientProfileId: session.user.patientProfile?.id ?? null,
    doctorProfileId: session.user.doctorProfile?.id ?? null,
    sessionId: session.id,
    memberships,
    // Platform permissions are exposed through a synthetic membership-like
    // list so callers can authorize without knowing the storage shape.
    ...(platformPermissions.length
      ? {
          memberships: [
            ...memberships,
            {
              id: 'platform',
              organizationId: 'platform',
              organizationName: 'NABD',
              organizationSlug: 'nabd',
              roles: [session.user.platformRole ?? 'SUPPORT'],
              permissions: platformPermissions,
            },
          ],
        }
      : {}),
  };
}

export function hasPermission(user: AuthenticatedUser, permission: string) {
  return user.memberships.some((membership) =>
    membership.permissions.some((granted) => {
      if (granted === permission) return true;
      if (granted === '*') return true;
      if (granted.endsWith(':*')) {
        const prefix = granted.slice(0, -1);
        return permission.startsWith(prefix);
      }
      return false;
    }),
  );
}

export async function requireSession(request: Request) {
  const user = await getSessionFromRequest(request);
  if (!user) {
    throw new HttpError(401, 'UNAUTHENTICATED', 'يجب تسجيل الدخول أولاً');
  }
  return user;
}

export async function requirePlatformAdmin(request: Request) {
  const user = await requireSession(request);
  if (!user.platformRole) {
    throw new HttpError(403, 'FORBIDDEN', 'هذه الصفحة مخصصة لإدارة المنصة');
  }
  return user;
}

export async function getTenantContext(
  request: Request,
  permission?: string,
): Promise<TenantContext> {
  const user = await requireSession(request);
  const url = new URL(request.url);
  const requested =
    request.headers.get('x-nabd-organization')?.trim() ||
    url.searchParams.get('organizationId')?.trim() ||
    user.memberships.find((membership) => membership.organizationId !== 'platform')?.organizationId;

  if (!requested) {
    throw new HttpError(403, 'NO_ORGANIZATION', 'لا توجد مؤسسة مرتبطة بحسابك');
  }

  const membership = user.memberships.find(
    (item) => item.organizationId === requested && item.organizationId !== 'platform',
  );

  if (!membership) {
    throw new HttpError(403, 'TENANT_FORBIDDEN', 'لا تملك صلاحية الوصول إلى هذه المؤسسة');
  }

  if (permission && !membership.permissions.some((granted) => matchesPermission(granted, permission))) {
    throw new HttpError(403, 'PERMISSION_DENIED', 'لا تملك الصلاحية المطلوبة');
  }

  return {
    user,
    organizationId: membership.organizationId,
    membershipId: membership.id,
    roleKeys: membership.roles,
    permissions: membership.permissions,
  };
}

function matchesPermission(granted: string, permission: string) {
  if (granted === '*' || granted === permission) return true;
  if (granted.endsWith(':*')) {
    return permission.startsWith(granted.slice(0, -1));
  }
  return false;
}

export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function sessionCookieOptions() {
  const secure = process.env.NABD_ENV === 'production' || process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
    domain: process.env.NABD_COOKIE_DOMAIN || undefined,
  };
}
