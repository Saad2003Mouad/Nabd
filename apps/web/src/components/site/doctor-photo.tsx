import Image from 'next/image';
import { cn } from '@nabd/ui-web';
import type { DemoDoctor } from '@/lib/demo-data';
import type { Locale } from '@/lib/i18n';

export function DoctorPhoto({
  doctor,
  locale,
  className,
  sizes = '(max-width: 768px) 96px, 200px',
  priority = false,
  imageClassName,
}: {
  doctor: DemoDoctor;
  locale: Locale;
  className?: string;
  sizes?: string;
  priority?: boolean;
  imageClassName?: string;
}) {
  const name = locale === 'ar' ? doctor.name : doctor.nameEn;

  return (
    <span className={cn('relative block overflow-hidden bg-sand-100', className)}>
      <Image
        src={doctor.photo}
        alt={name}
        fill
        sizes={sizes}
        priority={priority}
        className={cn('object-cover', imageClassName)}
        style={{ objectPosition: doctor.photoPosition ?? 'center 22%' }}
      />
    </span>
  );
}
