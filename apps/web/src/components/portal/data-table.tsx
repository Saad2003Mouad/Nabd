'use client';

import { useMemo, useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { cn } from '@nabd/ui-web';

export function PortalDataTable<TData>({
  data,
  columns,
  locale,
  searchPlaceholder,
  emptyTitle,
  emptyBody,
  minWidthClass = 'min-w-[760px]',
}: {
  data: TData[];
  columns: ColumnDef<TData, any>[];
  locale: 'ar' | 'en';
  searchPlaceholder?: string;
  emptyTitle: string;
  emptyBody?: string;
  minWidthClass?: string;
}) {
  const ar = locale === 'ar';
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const memoColumns = useMemo(() => columns, [columns]);
  const table = useReactTable({
    data,
    columns: memoColumns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const rows = table.getRowModel().rows;

  return (
    <div className="space-y-3">
      {searchPlaceholder ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
            <input
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 ps-9 pe-3 text-xs text-navy-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </label>
          <span className="text-[11px] font-semibold text-slate-600 tabular-nums">
            {ar ? `${rows.length} نتيجة معروضة` : `${rows.length} rows shown`}
          </span>
        </div>
      ) : null}

      {rows.length ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className={cn('w-full text-start text-[11px]', minWidthClass)}>
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wide text-slate-600 rtl:tracking-normal">
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {group.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    const canSort = header.column.getCanSort();
                    return (
                      <th
                        key={header.id}
                        aria-sort={sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none'}
                        className="px-3.5 py-2.5 text-start"
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 font-bold text-slate-700 hover:text-navy-900"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === 'asc' ? (
                              <ArrowUp className="h-3 w-3 text-blue-700" />
                            ) : sorted === 'desc' ? (
                              <ArrowDown className="h-3 w-3 text-blue-700" />
                            ) : (
                              <ArrowUpDown className="h-3 w-3 text-slate-600" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id} className="transition hover:bg-slate-50/70">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3.5 py-3 align-middle text-slate-700">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
          <p className="text-xs font-bold text-navy-900">{emptyTitle}</p>
          {emptyBody ? <p className="mt-1 text-[11px] text-slate-600">{emptyBody}</p> : null}
        </div>
      )}
    </div>
  );
}
