import { Boxes, CalendarClock, TriangleAlert } from 'lucide-react';
import { prisma } from '@nabd/db';
import { getLocale } from '@/lib/i18n';
import { can, requireOrg } from '@/lib/portal';
import { InventoryCreateForm, InventoryEditPanel, StockMovementForm } from '@/components/portal/inventory-actions';
import { EmptyState, PageHeader, Panel, StatCard } from '@/components/portal/ui';

export default async function OrganizationInventoryPage() {
  const locale = await getLocale();
  const ar = locale === 'ar';
  const { membership, organization } = await requireOrg('/org/inventory', 'inventory:read');
  const canRead = can(membership, 'inventory:read');
  const canWrite = can(membership, 'inventory:write');
  const items = canRead ? await prisma.inventoryItem.findMany({ where: { organizationId: organization.id }, orderBy: [{ isActive: 'desc' }, { quantity: 'asc' }, { name: 'asc' }], take: 250, include: { branch: { select: { id: true, name: true } }, movements: { orderBy: { createdAt: 'desc' }, take: 5 } } }) : [];
  const branches = canWrite ? await prisma.organizationBranch.findMany({ where: { organizationId: organization.id, isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true } }) : [];
  const activeItems = items.filter((item) => item.isActive);
  const lowStock = activeItems.filter((item) => Number(item.quantity) <= Number(item.reorderLevel)).length;
  const expired = activeItems.filter((item) => item.expiresAt && item.expiresAt.getTime() < Date.now()).length;

  return <div className="space-y-5">
    <PageHeader title={ar ? 'المخزون الطبي' : 'Medical inventory'} subtitle={ar ? 'متابعة الكميات وحركات التوريد والصرف والحد الأدنى وتواريخ الانتهاء حسب الفرع.' : 'Track stock, receipts, issues, reorder levels, and expiry dates by branch.'} />
    {!canRead ? <Panel><EmptyState icon={<Boxes className="h-5 w-5" />} title={ar ? 'لا تملك صلاحية الاطلاع على المخزون' : 'No inventory access'} body={ar ? 'اطلب من مالك المؤسسة منح دورك صلاحية المخزون.' : 'Ask an organization owner to grant your role inventory access.'} /></Panel> : <>
      <div className="grid gap-3 sm:grid-cols-3"><StatCard label={ar ? 'الأصناف النشطة' : 'Active items'} value={activeItems.length} tone="blue" icon={<Boxes className="h-4 w-4" />} /><StatCard label={ar ? 'عند حد إعادة الطلب' : 'At reorder level'} value={lowStock} tone={lowStock ? 'amber' : 'emerald'} icon={<TriangleAlert className="h-4 w-4" />} /><StatCard label={ar ? 'منتهية الصلاحية' : 'Expired'} value={expired} tone={expired ? 'rose' : 'slate'} icon={<CalendarClock className="h-4 w-4" />} /></div>
      {canWrite ? <Panel title={ar ? 'إضافة صنف' : 'Add inventory item'}><InventoryCreateForm locale={locale} branches={branches} currency={organization.currency} /></Panel> : null}
      {items.length ? <div className="grid gap-3 xl:grid-cols-2">{items.map((item) => {
        const quantity = Number(item.quantity); const reorder = Number(item.reorderLevel); const isLow = quantity <= reorder; const isExpired = item.expiresAt ? item.expiresAt.getTime() < Date.now() : false;
        return <Panel key={item.id}>
          <div className={`flex flex-wrap items-start justify-between gap-3 ${item.isActive ? '' : 'opacity-70'}`}><div className="min-w-0"><p className="break-words text-[12px] font-bold text-navy-900">{item.name}</p><p className="mt-1 break-words text-[9px] text-slate-500"><span dir="ltr">{item.sku}</span>{item.category ? ` · ${item.category}` : ''}{item.branch ? ` · ${item.branch.name}` : ` · ${ar ? 'كل الفروع' : 'All locations'}`}</p></div><span className={`rounded-full px-2.5 py-1 text-[9px] font-bold ${!item.isActive ? 'bg-slate-100 text-slate-500' : isExpired ? 'bg-rose-50 text-rose-700' : isLow ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{!item.isActive ? (ar ? 'مؤرشف' : 'Archived') : isExpired ? (ar ? 'منتهي الصلاحية' : 'Expired') : isLow ? (ar ? 'مخزون منخفض' : 'Low stock') : (ar ? 'متوفر' : 'In stock')}</span></div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><div className="rounded-lg bg-slate-50 p-2.5"><p className="text-[8px] text-slate-400">{ar ? 'الرصيد' : 'On hand'}</p><p className="mt-1 break-all text-sm font-extrabold text-navy-900">{quantity} <span className="text-[9px] font-normal text-slate-500">{item.unit}</span></p></div><div className="rounded-lg bg-slate-50 p-2.5"><p className="text-[8px] text-slate-400">{ar ? 'حد إعادة الطلب' : 'Reorder level'}</p><p className="mt-1 text-sm font-bold text-navy-800">{reorder} {item.unit}</p></div><div className="rounded-lg bg-slate-50 p-2.5"><p className="text-[8px] text-slate-400">{ar ? 'تكلفة الوحدة' : 'Unit cost'}</p><p className="mt-1 break-words text-[10px] font-bold text-navy-800">{item.unitCost == null ? '—' : `${Number(item.unitCost)} ${item.currency}`}</p></div><div className="rounded-lg bg-slate-50 p-2.5"><p className="text-[8px] text-slate-400">{ar ? 'ينتهي' : 'Expires'}</p><p className="mt-1 text-[10px] font-bold text-navy-800">{item.expiresAt ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { dateStyle: 'medium', timeZone: 'UTC' }).format(item.expiresAt) : '—'}</p></div></div>
          {canWrite ? (
            <InventoryEditPanel
              locale={locale}
              branches={branches}
              currency={organization.currency}
              item={{
                id: item.id,
                name: item.name,
                category: item.category,
                unit: item.unit,
                branchId: item.branchId,
                reorderLevel: reorder,
                unitCost: item.unitCost == null ? null : Number(item.unitCost),
                expiresAt: item.expiresAt ? item.expiresAt.toISOString().slice(0, 10) : null,
                isActive: item.isActive,
              }}
            />
          ) : null}
          {canWrite && item.isActive ? <StockMovementForm locale={locale} itemId={item.id} /> : null}
          {item.movements.length ? <details className="mt-3 border-t border-slate-100 pt-2"><summary className="cursor-pointer text-[9px] font-bold text-slate-500">{ar ? 'آخر الحركات' : 'Recent movements'}</summary><ul className="mt-2 space-y-1">{item.movements.map((movement) => <li key={movement.id} className="flex flex-wrap justify-between gap-2 text-[8px] text-slate-500"><span>{movement.type} · {movement.note || (ar ? 'بدون ملاحظة' : 'No note')}</span><span dir="ltr">{Number(movement.quantityDelta) > 0 ? '+' : ''}{Number(movement.quantityDelta)} {item.unit} · {new Intl.DateTimeFormat(locale === 'ar' ? 'ar' : 'en', { dateStyle: 'short', timeStyle: 'short', timeZone: organization.timezone }).format(movement.createdAt)}</span></li>)}</ul></details> : null}
        </Panel>;
      })}</div> : <Panel><EmptyState icon={<Boxes className="h-5 w-5" />} title={ar ? 'لا توجد أصناف مخزنية' : 'No inventory items'} body={canWrite ? (ar ? 'أضف الصنف الأول لبدء متابعة الرصيد والحركات.' : 'Add the first item to track stock and movements.') : (ar ? 'لا توجد أصناف مخزنة بعد.' : 'No items have been recorded yet.')} /></Panel>}
      {items.length === 250 ? <p className="text-[9px] text-slate-400">{ar ? 'يعرض أول 250 صنفًا.' : 'Showing the first 250 items.'}</p> : null}
    </>}
  </div>;
}
