import { prisma, type Prisma } from '@nabd/db';
import type { BookingDoctor, BookingPractice } from './booking-types';

/**
 * Doctors that can actually be booked: verified, active at an approved and
 * published organization branch, with at least one explicitly authorized
 * bookable service and at least one organization-approved working schedule.
 *
 * Each DoctorOrganization row is branch-specific, so a doctor who works at a
 * hospital, a medical centre, and their own clinic has one professional profile
 * and separate per-location services and schedules.
 */
const bookableDoctorWhere = {
  verificationStatus: 'VERIFIED',
  organizations: {
    some: {
      status: 'ACTIVE',
      branchId: { not: null },
      branch: { isActive: true },
      organization: { status: 'APPROVED', isPublished: true },
      authorizedServices: {
        some: { isActive: true, service: { isActive: true, isBookable: true } },
      },
    },
  },
} as const;

const bookableDoctorInclude = {
  user: { select: { name: true, email: true, avatarFileId: true } },
  availabilities: {
    where: { isActive: true, isApproved: true },
    select: { id: true, organizationId: true, branchId: true, dayOfWeek: true },
  },
  organizations: {
    where: {
      status: 'ACTIVE',
      branchId: { not: null },
      branch: { isActive: true },
      organization: { status: 'APPROVED', isPublished: true },
    },
    orderBy: { createdAt: 'asc' },
    include: {
      branch: { select: { id: true, name: true, city: true, address: true, timezone: true } },
      organization: {
        select: {
          id: true,
          slug: true,
          name: true,
          type: true,
          city: true,
          timezone: true,
          description: true,
        },
      },
      authorizedServices: {
        where: { isActive: true, service: { isActive: true, isBookable: true } },
        orderBy: { createdAt: 'asc' },
        include: {
          service: {
            select: {
              id: true,
              code: true,
              name: true,
              type: true,
              durationMinutes: true,
              price: true,
              currency: true,
            },
          },
        },
      },
    },
  },
} as const;

export async function listBookableDoctors(options: { organizationId?: string } = {}): Promise<BookingDoctor[]> {
  const where: Prisma.DoctorProfileWhereInput = options.organizationId
    ? {
        verificationStatus: 'VERIFIED',
        organizations: {
          some: {
            status: 'ACTIVE',
            branchId: { not: null },
            branch: { isActive: true },
            organizationId: options.organizationId,
            organization: { status: 'APPROVED', isPublished: true },
            authorizedServices: {
              some: { isActive: true, service: { isActive: true, isBookable: true } },
            },
          },
        },
      }
    : bookableDoctorWhere;
  const rows = await prisma.doctorProfile.findMany({
    where,
    orderBy: [{ yearsOfExperience: 'desc' }, { createdAt: 'asc' }],
    include: bookableDoctorInclude,
  });

  return rows
    .map((doctor) => {
      const practices: BookingPractice[] = [];
      for (const link of doctor.organizations) {
        if (!link.branch) continue;
        if (!link.authorizedServices.length) continue;
        const availableDays = Array.from(
          new Set(
            doctor.availabilities
              .filter(
                (row) =>
                  row.organizationId === link.organizationId &&
                  (row.branchId === link.branchId || row.branchId === null),
              )
              .map((row) => row.dayOfWeek),
          ),
        ).sort((a, b) => a - b);
        if (!availableDays.length) continue;

        practices.push({
          key: `${link.organization.id}:${link.branch.id}`,
          organizationId: link.organization.id,
          organizationName: link.organization.name,
          organizationSlug: link.organization.slug,
          organizationType: link.organization.type,
          organizationCity: link.organization.city,
          organizationDescription: link.organization.description,
          branchId: link.branch.id,
          branchName: link.branch.name,
          branchAddress: link.branch.address,
          branchCity: link.branch.city,
          timeZone: link.branch.timezone || link.organization.timezone || 'Asia/Aden',
          availableDays,
          services: link.authorizedServices.map(({ service }) => ({
            id: service.id,
            code: service.code,
            name: service.name,
            type: service.type,
            durationMinutes: service.durationMinutes,
            price: Number(service.price ?? 0),
            currency: service.currency,
          })),
        });
      }

      return {
        id: doctor.id,
        name: doctor.user.name,
        specialties: doctor.specialties,
        bio: doctor.bio,
        yearsOfExperience: doctor.yearsOfExperience,
        languages: doctor.languages,
        photo: photoFor(doctor.user.email),
        practices,
      };
    })
    .filter((doctor) => doctor.practices.length > 0);
}

export async function getBookableDoctorById(id: string): Promise<BookingDoctor | null> {
  const doctor = await prisma.doctorProfile.findFirst({
    where: { id, ...bookableDoctorWhere },
    include: bookableDoctorInclude,
  });
  if (!doctor) return null;
  const practices: BookingPractice[] = [];
  for (const link of doctor.organizations) {
    if (!link.branch || !link.authorizedServices.length) continue;
    const availableDays = Array.from(
      new Set(
        doctor.availabilities
          .filter(
            (row) =>
              row.organizationId === link.organizationId &&
              (row.branchId === link.branchId || row.branchId === null),
          )
          .map((row) => row.dayOfWeek),
      ),
    ).sort((a, b) => a - b);
    if (!availableDays.length) continue;
    practices.push({
      key: `${link.organization.id}:${link.branch.id}`,
      organizationId: link.organization.id,
      organizationName: link.organization.name,
      organizationSlug: link.organization.slug,
      organizationType: link.organization.type,
      organizationCity: link.organization.city,
      organizationDescription: link.organization.description,
      branchId: link.branch.id,
      branchName: link.branch.name,
      branchAddress: link.branch.address,
      branchCity: link.branch.city,
      timeZone: link.branch.timezone || link.organization.timezone || 'Asia/Aden',
      availableDays,
      services: link.authorizedServices.map(({ service }) => ({
        id: service.id,
        code: service.code,
        name: service.name,
        type: service.type,
        durationMinutes: service.durationMinutes,
        price: Number(service.price ?? 0),
        currency: service.currency,
      })),
    });
  }
  if (!practices.length) return null;
  return {
    id: doctor.id,
    name: doctor.user.name,
    specialties: doctor.specialties,
    bio: doctor.bio,
    yearsOfExperience: doctor.yearsOfExperience,
    languages: doctor.languages,
    photo: photoFor(doctor.user.email),
    practices,
  };
}

/**
 * Demo portraits are licensed stock photographs of models, used as
 * illustrations. They are not photographs of the real NABD clinician. When a
 * real avatar file exists, the UI should prefer it.
 */
function photoFor(email: string) {
  const map: Record<string, string> = {
    'doctor@nabd.test': '/images/doctors/sara.jpg',
  };
  return map[email] ?? null;
}
