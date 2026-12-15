'use client';

import { useState } from 'react';
import {
  FileHeart,
  FlaskConical,
  MessagesSquare,
  Pill,
  ScanLine,
  Stethoscope,
  UserCog,
} from 'lucide-react';
import { cn } from '@nabd/ui-web';
import { EncounterModal, type EncounterDraft } from './encounter-modal';
import { PatientRecordModal, type PatientRecordData } from './patient-record-modal';
import { PrescriptionModal, type DraftPrescription } from './prescription-modal';
import { ImagingOrderModal, LabOrderModal } from './order-modals';
import { ColleagueDiscussionModal } from './colleague-discussion';

type Action =
  | 'record'
  | 'encounter'
  | 'prescription'
  | 'labs'
  | 'imaging'
  | 'discussion'
  | null;

type ActionKey = Exclude<Action, null> | 'referral';

type AllergyRow = { id: string; substance: string; reaction: string | null; severity: string | null };type ConditionRow = { id: string; name: string; code: string | null; status: string; onsetDate: string | null };
type MedicationRow = {
  id: string;
  name: string;
  dose: string | null;
  frequency: string | null;
  route: string | null;
  startDate: string | null;
  isActive: boolean;
};

const TONES: Record<string, string> = {
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100',
  violet: 'border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100',
  blue: 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100',
  amber: 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100',
  navy: 'border-slate-200 bg-white text-navy-800 hover:bg-slate-50',
  cyan: 'border-cyan-200 bg-cyan-50 text-cyan-800 hover:bg-cyan-100',
  rose: 'border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100',
};

/**
 * The doctor's working toolbar for a patient file. Every button opens a real,
 * server-authorized workflow; no action here writes data directly from the
 * browser without an audited API call behind it.
 */
export function PatientActionBar({
  organizationPatientId,
  patientName,
  locale,
  record,
  allergies,
  conditions,
  medications,
  draftEncounter,
  draftPrescriptions,
}: {
  organizationPatientId: string;
  patientName: string;
  locale: 'ar' | 'en';
  record: PatientRecordData;
  allergies: AllergyRow[];
  conditions: ConditionRow[];
  medications: MedicationRow[];
  draftEncounter: EncounterDraft | null;
  draftPrescriptions: DraftPrescription[];
}) {
  const ar = locale === 'ar';
  const [open, setOpen] = useState<Action>(null);

  const actions: Array<{
    key: ActionKey;
    label: string;
    hint: string;
    icon: typeof Stethoscope;
    tone: keyof typeof TONES;
    href?: string;
    badge?: string;
  }> = [
    {
      key: 'encounter',
      label: ar ? (draftEncounter ? 'متابعة الزيارة' : 'بدء زيارة') : draftEncounter ? 'Resume visit' : 'Start visit',
      hint: ar ? 'وثّق الزيارة ووقّعها' : 'Document and sign the visit',
      icon: Stethoscope,
      tone: 'emerald',
      badge: draftEncounter ? (ar ? 'مسودة' : 'Draft') : undefined,
    },
    {
      key: 'prescription',
      label: ar ? 'وصفة طبية' : 'Prescription',
      hint: ar ? 'مسودة أو إصدار' : 'Draft or issue',
      icon: Pill,
      tone: 'violet',
      badge: draftPrescriptions.length ? String(draftPrescriptions.length) : undefined,
    },
    {
      key: 'labs',
      label: ar ? 'طلب مختبر' : 'Lab order',
      hint: ar ? 'فحوص مع أولوية' : 'Tests with priority',
      icon: FlaskConical,
      tone: 'blue',
    },
    {
      key: 'imaging',
      label: ar ? 'طلب أشعة' : 'Imaging order',
      hint: ar ? 'نوع ومنطقة' : 'Modality and body part',
      icon: ScanLine,
      tone: 'amber',
    },
    {
      key: 'record',
      label: ar ? 'تعديل الملف' : 'Edit record',
      hint: ar ? 'حساسية، حالات، أدوية' : 'Allergies, conditions, medicines',
      icon: UserCog,
      tone: 'navy',
    },
    {
      key: 'discussion',
      label: ar ? 'مناقشة زميل' : 'Ask a colleague',
      hint: ar ? 'محادثة داخلية' : 'Internal discussion',
      icon: MessagesSquare,
      tone: 'cyan',
    },
    {
      key: 'referral',
      label: ar ? 'إحالة طبية' : 'Referral',
      hint: ar ? 'بعد موافقة المريض' : 'With patient approval',
      icon: FileHeart,
      tone: 'rose',
      href: '#referral',
    },
  ];

  return (
    <>
      <div className="no-print rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-extrabold text-navy-900">{ar ? 'إجراءات سريرية سريعة' : 'Quick clinical actions'}</p>
          <p className="text-[8px] text-slate-400">{ar ? 'كل إجراء يُسجل باسمك في تدقيق المؤسسة' : 'Every action is audited under your name'}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {actions.map((action) => {
            const Icon = action.icon;
            const inner = (
              <>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 text-start">
                  <span className="flex items-center gap-1 text-[9px] font-extrabold leading-4">
                    {action.label}
                    {action.badge ? <span className="rounded-full bg-white/80 px-1.5 text-[7px] font-bold ring-1 ring-black/5">{action.badge}</span> : null}
                  </span>
                  <span className="block truncate text-[7px] font-medium opacity-70">{action.hint}</span>
                </span>
              </>
            );
            const classes = cn(
              'flex min-h-12 items-center gap-2 rounded-xl border px-2.5 py-2 transition',
              TONES[action.tone],
            );
            return action.href ? (
              <a key={action.key} href={action.href} className={classes}>{inner}</a>
            ) : (
              <button
                key={action.key}
                type="button"
                onClick={() => setOpen(action.key as Exclude<Action, null>)}
                className={classes}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>

      {open === 'record' ? (
        <PatientRecordModal
          organizationPatientId={organizationPatientId}
          locale={locale}
          patient={record}
          allergies={allergies}
          conditions={conditions}
          medications={medications}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'encounter' ? (
        <EncounterModal
          organizationPatientId={organizationPatientId}
          locale={locale}
          initialEncounter={draftEncounter}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'prescription' ? (
        <PrescriptionModal
          organizationPatientId={organizationPatientId}
          locale={locale}
          drafts={draftPrescriptions}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'labs' ? (
        <LabOrderModal organizationPatientId={organizationPatientId} locale={locale} onClose={() => setOpen(null)} />
      ) : null}
      {open === 'imaging' ? (
        <ImagingOrderModal organizationPatientId={organizationPatientId} locale={locale} onClose={() => setOpen(null)} />
      ) : null}
      {open === 'discussion' ? (
        <ColleagueDiscussionModal
          organizationPatientId={organizationPatientId}
          patientName={patientName}
          locale={locale}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}
