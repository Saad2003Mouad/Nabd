import { forbidden, redirect } from 'next/navigation';
import { prisma } from '@nabd/db';
import { hasAnyPermission, hasPlatformPermission, type AuthenticatedUser } from '@nabd/auth';
import { getPortalUser } from './session';

/**
 * Server-side guards for the four portals.
 *
 * The web app verifies the shared NABD session against the database (the same
 * session table the API uses), then every page queries the tenant it belongs
 * to. Reads stay inside the Next.js server to avoid a second network hop;
 * writes go through the API so validation, permissions, and audit logging are
 * enforced in one place.
 *
 * Hiding a navigation item is never an authorization boundary: every page
 * passes the permission it needs to `requireOrg` / `requireAdmin`, which
 * renders a real 403 using Next.js `forbidden()`.
 */

export function homeFor(user: AuthenticatedUser) {
  if (user.platformRole) return '/admin';
  if (user.doctorProfileId) return '/doctor';
  if (user.patientProfileId) return '/patient';
  if (user.memberships.some((membership) => membership.organizationId !== 'platform')) return '/org';
  return '/';
}

export async function requireUser(next: string) {
  const user = await getPortalUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requirePatient(next = '/patient') {
  const user = await requireUser(next);
  if (!user.patientProfileId) redirect(homeFor(user));
  return { user, patientProfileId: user.patientProfileId };
}

export async function requireDoctor(next = '/doctor') {
  const user = await requireUser(next);
  if (!user.doctorProfileId) redirect(homeFor(user));
  return { user, doctorProfileId: user.doctorProfileId };
}

export async function requireOrg(
  next = '/org',
  permission?: string | readonly string[],
  preferredOrganizationId?: string,
) {
  const user = await requireUser(next);
  const organizations = user.memberships.filter((membership) => membership.organizationId !== 'platform');
  const membership =
    (preferredOrganizationId
      ? organizations.find((item) => item.organizationId === preferredOrganizationId)
      : undefined) ?? organizations[0];

  if (!membership) redirect(homeFor(user));
  if (permission && !hasAnyPermission(membership.permissions, permission)) {
    forbidden();
  }

  const organization = await prisma.organization.findUnique({
    where: { id: membership.organizationId },
    select: {
      id: true,
      slug: true,
      name: true,
      type: true,
      status: true,
      city: true,
      timezone: true,
      currency: true,
      phone: true,
      email: true,
      description: true,
    },
  });
  if (!organization) redirect(homeFor(user));

  return { user, membership, organization };
}

export async function requireAdmin(next = '/admin', permission?: string | readonly string[]) {
  const user = await requireUser(next);
  if (!user.platformRole) redirect(homeFor(user));
  const required = permission ?? 'platform:read';
  if (!hasPlatformPermission(user, required)) forbidden();
  return user;
}

/** Layout-level platform check only; each page enforces its own permission. */
export async function requirePlatformUser(next = '/admin') {
  const user = await requireUser(next);
  if (!user.platformRole) redirect(homeFor(user));
  return user;
}

export function can(membership: { permissions: string[] }, permission: string | readonly string[]) {
  return hasAnyPermission(membership.permissions, permission);
}

export function displayName(name: string, locale: 'ar' | 'en') {
  return locale === 'ar' ? name : name.replace(/^د\.\s*/, 'Dr. ');
}
