import { prisma } from '@nabd/db';
import type { BookingDoctor, BookingPractice } from './booking-types';

/**
 * Doctors that can actually be booked: verified, active at an approved
 * organization, with at least one active service.
 *
 * A doctor's `DoctorOrganization` row may point at one branch, or leave the
 * branch empty to mean "all active branches of this organization". That is how
 * NABD models a doctor who works at a hospital, a medical centre, and a private
 * clinic without mixing their schedules.
 */
export async function listBookableDoctors(): Promise<BookingDoctor[]> {
  const rows = await prisma.doctorProfile.findMany({
    where: {
      verificationStatus: 'VERIFIED',
      organizations: {
        some: { status: 'ACTIVE', organization: { status: 'APPROVED' } },
      },
    },
    orderBy: [{ yearsOfExperience: 'desc' }, { createdAt: 'asc' }],
    include: {
      user: { select: { name: true, email: true, avatarFileId: true } },
      organizations: {
        where: { status: 'ACTIVE', organization: { status: 'APPROVED' } },
        include: {
          branch: { select: { id: true, name: true, city: true, address: true } },
          organization: {
            include: {
              branches: {
                where: { isActive: true },
                orderBy: { isPrimary: 'desc' },
                select: { id: true, name: true, city: true, address: true },
              },
              services: {
                where: { isActive: true },
                orderBy: { name: 'asc' },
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
    },
  });

  return rows
    .map((doctor) => {
      const practices: BookingPractice[] = [];
      for (const link of doctor.organizations) {
        const branches = link.branch
          ? [link.branch]
          : link.organization.branches.length
            ? link.organization.branches
            : [{ id: '', name: link.organization.name, city: link.organization.city, address: null }];

        for (const branch of branches) {
          if (!link.organization.services.length) continue;
          practices.push({
            key: `${link.organization.id}:${branch.id || 'main'}`,
            organizationId: link.organization.id,
            organizationName: link.organization.name,
            organizationSlug: link.organization.slug,
            organizationType: link.organization.type,
            organizationCity: link.organization.city,
            organizationDescription: link.organization.description,
            branchId: branch.id,
            branchName: branch.name,
            branchAddress: branch.address,
            branchCity: branch.city,
            timeZone: link.organization.timezone,
            services: link.organization.services.map((service) => ({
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
