import { Pill } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { requirePatient } from '@/lib/portal';
import { MedicationReminderCard } from '@/components/portal/medication-reminder-card';
import { EmptyState, PageHeader } from '@/components/portal/ui';

export default async function PatientMedicationsPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { patientProfileId } = await requirePatient('/patient/medications');
  const prescriptions = await prisma.prescription.findMany({
    where: { organizationPatient: { patientProfileId }, status: { in: ['ISSUED', 'DISPENSED'] } },
    orderBy: { issuedAt: 'desc' }, take: 100,
    select: { id: true, issuedAt: true, createdAt: true, organization: { select: { name: true } }, items: { select: {
      id: true, medicationName: true, strength: true, dose: true, frequency: true, route: true, durationDays: true, instructions: true,
      reminder: { select: { id: true, timesOfDay: true, timezone: true, enabled: true, doses: { orderBy: { scheduledAt: 'desc' }, take: 60, select: { id: true, scheduledAt: true, status: true, recordedAt: true } } } },
    } } },
  });
  const meds = prescriptions.flatMap((prescription) => {
    const issuedAt = prescription.issuedAt ?? prescription.createdAt;
    const ended = prescription.items.length > 0 && prescription.items.every((item) => item.durationDays && Date.now() > issuedAt.getTime() + item.durationDays * 86_400_000);
    if (ended) return [];
    return prescription.items.map((item) => ({ ...item, issuedAt, organizationName: prescription.organization.name }));
  });

  return <div className="space-y-5">
    <PageHeader title={ar ? 'الأدوية والجرعات' : 'Medications & doses'} subtitle={ar ? 'أوقات تذكير شخصية وسجل للجرعات للوصفات الصادرة من مؤسسات الرعاية.' : 'Set personal reminder times and record doses from prescriptions issued by your care providers.'} />
    {meds.length ? <div className="grid gap-3 xl:grid-cols-2">{meds.map((item) => <MedicationReminderCard key={item.id} locale={locale} itemId={item.id} medicationName={item.medicationName} strength={item.strength} dose={item.dose} frequency={item.frequency} instructions={item.instructions} organizationName={item.organizationName} reminder={item.reminder ? { ...item.reminder, doses: item.reminder.doses.map((dose) => ({ ...dose, scheduledAt: dose.scheduledAt.toISOString(), recordedAt: dose.recordedAt.toISOString() })) } : null} />)}</div> : <EmptyState icon={<Pill className="h-5 w-5" />} title={ar ? 'لا توجد وصفات نشطة' : 'No active prescriptions'} body={ar ? 'تظهر هنا الوصفات الصادرة. اسأل طبيبك إذا كنت تتوقع رؤية دواء غير موجود.' : 'Issued prescriptions appear here. Contact your clinician if an expected medication is missing.'} />}
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[9px] leading-5 text-amber-900">{ar ? 'هذه الشاشة أداة تذكير وتسجيل ذاتي، ولا تغيّر تعليمات الطبيب. لا توقف الدواء أو تعدل جرعته دون الرجوع إلى مقدم الرعاية.' : 'This is a personal reminder and logging tool; it does not change the prescription. Do not stop or alter a dose without consulting your care provider.'}</p>
  </div>;
}
