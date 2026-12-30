'use client';

import Link from 'next/link';
import type { ColumnDef } from '@tanstack/react-table';
import { ChevronRight } from 'lucide-react';
import { PortalDataTable } from './data-table';
import { StatusBadge } from './ui';

export type OrgPatientRow = {
  id: string;
  patientProfileId: string;
  patientName: string;
  city: string;
  fileNumber: string;
  ageLabel: string;
  contact: string;
  visitsLabel: string;
  status: string;
};

export function OrgPatientsTable({
  rows,
  locale,
}: {
  rows: OrgPatientRow[];
  locale: 'ar' | 'en';
}) {
  const ar = locale === 'ar';

  const columns: ColumnDef<OrgPatientRow, any>[] = [
    {
      accessorKey: 'patientName',
      header: ar ? 'المريض' : 'Patient',
      cell: ({ row }) => (
        <div>
          <p className="font-bold text-navy-900">{row.original.patientName}</p>
          {row.original.city ? <p className="mt-0.5 text-[10px] text-slate-600">{row.original.city}</p> : null}
        </div>
      ),
    },
    {
      accessorKey: 'fileNumber',
      header: ar ? 'الملف' : 'File',
      cell: ({ row }) => <span className="font-mono text-[10px] text-slate-600">{row.original.fileNumber}</span>,
    },
    {
      accessorKey: 'ageLabel',
      header: ar ? 'العمر' : 'Age',
      cell: ({ row }) => <span className="tabular-nums text-slate-700">{row.original.ageLabel}</span>,
    },
    {
      accessorKey: 'contact',
      header: ar ? 'التواصل' : 'Contact',
      cell: ({ row }) => <span className="text-slate-700" dir="ltr">{row.original.contact}</span>,
    },
    {
      accessorKey: 'visitsLabel',
      header: ar ? 'الزيارات' : 'Visits',
      cell: ({ row }) => <span className="tabular-nums text-slate-700">{row.original.visitsLabel}</span>,
    },
    {
      accessorKey: 'status',
      header: ar ? 'الحالة' : 'Status',
      cell: ({ row }) => <StatusBadge status={row.original.status} locale={locale} />,
    },
    {
      id: 'actions',
      enableSorting: false,
      header: '',
      cell: ({ row }) => (
        <div className="text-end">
          <Link href={`/org/patients/${row.original.patientProfileId}`} className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline">
            {ar ? 'الملف' : 'Open'} <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </div>
      ),
    },
  ];

  return (
    <PortalDataTable
      data={rows}
      columns={columns}
      locale={locale}
      searchPlaceholder={ar ? 'تصفية سريعة داخل الصفحة الحالية...' : 'Quick filter current page...'}
      emptyTitle={ar ? 'لا توجد نتائج مطابقة' : 'No matching rows'}
    />
  );
}
