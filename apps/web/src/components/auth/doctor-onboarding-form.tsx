'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, CheckCircle2, Loader2, MapPin, Plus, Search, Stethoscope, Trash2, X } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

type OrgResult = {
  id: string;
  name: string;
  type: string;
  city: string | null;
  branches: Array<{ id: string; name: string; city: string | null; address: string | null }>;
};

type SelectedRequest = {
  organizationId: string;
  branchId: string;
  label: string;
};

export function DoctorOnboardingForm({ locale }: { locale: Locale }) {
  const router = useRouter();
  const ar = locale === 'ar';
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [ownClinic, setOwnClinic] = useState(false);
  const [requests, setRequests] = useState<SelectedRequest[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<OrgResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);

  async function searchOrganizations() {
    setSearching(true);
    setSearched(true);
    try {
      const response = await fetch(`/api/v1/public/organizations/search?q=${encodeURIComponent(query.trim())}`, {
        cache: 'no-store',
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر البحث عن المؤسسات.' : 'Could not search organizations.'));
      setResults(body.data.items ?? []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : ar ? 'تعذر البحث عن المؤسسات.' : 'Could not search organizations.');
      setState('error');
    } finally {
      setSearching(false);
    }
  }

  function addRequest(organization: OrgResult, branch: OrgResult['branches'][number]) {
    setRequests((current) => {
      if (current.some((item) => item.organizationId === organization.id && item.branchId === branch.id)) {
        return current;
      }
      if (current.length >= 5) return current;
      return [
        ...current,
        {
          organizationId: organization.id,
          branchId: branch.id,
          label: `${organization.name} · ${branch.name}`,
        },
      ];
    });
    setMessage('');
    if (state === 'error') setState('idle');
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('loading');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const password = String(form.get('password') || '');
    const confirmPassword = String(form.get('confirmPassword') || '');
    if (password !== confirmPassword) {
      setState('error');
      setMessage(ar ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.');
      return;
    }
    if (!ownClinic && requests.length === 0) {
      setState('error');
      setMessage(ar ? 'أضف موقع عمل حاليًا (مستشفى/مركز/عيادة مسجلة) أو سجّل عيادتك الخاصة.' : 'Add a current practice location or register your own clinic.');
      return;
    }
    const specialties = String(form.get('specialties') || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const languages = String(form.get('languages') || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const expiry = String(form.get('licenseExpiry') || '');
    const payload = {
      fullName: String(form.get('fullName') || ''),
      email: String(form.get('email') || ''),
      phone: String(form.get('phone') || ''),
      password,
      locale,
      licenseNumber: String(form.get('licenseNumber') || ''),
      licenseCountry: String(form.get('licenseCountry') || 'YE').toUpperCase(),
      ...(expiry ? { licenseExpiry: new Date(`${expiry}T23:59:59.000Z`).toISOString() } : {}),
      specialties,
      yearsOfExperience: Number(form.get('yearsOfExperience') || 0),
      bio: String(form.get('bio') || '').trim() || undefined,
      languages: languages.length ? languages : ['ar'],
      city: String(form.get('city') || '').trim() || undefined,
      documentsNote: String(form.get('documentsNote') || '').trim() || undefined,
      ownClinic,
      ...(ownClinic
        ? {
            clinic: {
              name: String(form.get('clinicName') || ''),
              legalName: String(form.get('clinicLegalName') || '').trim() || undefined,
              city: String(form.get('clinicCity') || ''),
              address: String(form.get('clinicAddress') || '').trim() || undefined,
              phone: String(form.get('clinicPhone') || '').trim() || undefined,
              licenseNumber: String(form.get('clinicLicenseNumber') || ''),
              description: String(form.get('clinicDescription') || '').trim() || undefined,
              documentsNote: String(form.get('clinicDocumentsNote') || '').trim() || undefined,
            },
          }
        : {}),
      affiliationRequests: requests.map((item) => ({
        organizationId: item.organizationId,
        branchId: item.branchId,
      })),
    };
    try {
      const response = await fetch('/api/v1/public/onboarding/doctor', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || (ar ? 'تعذر إنشاء حساب الطبيب.' : 'Could not create the doctor account.'));
      setState('done');
      setTimeout(() => {
        router.push('/doctor/affiliations');
        router.refresh();
      }, 900);
    } catch (error) {
      setState('error');
      setMessage(error instanceof Error ? error.message : ar ? 'تعذر إنشاء حساب الطبيب.' : 'Could not create the doctor account.');
    }
  }

  if (state === 'done') {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/60 p-10 text-center">
        <CheckCircle2 className="h-12 w-12 text-emerald-600" />
        <h3 className="mt-4 text-base font-bold text-navy-900">{ar ? 'تم إنشاء حسابك الطبي' : 'Doctor account created'}</h3>
        <p className="mt-1 text-xs leading-6 text-slate-600">
          {ar
            ? 'ملفك قيد توثيق الترخيص. يمكنك متابعة طلبات الانضمام لمواقع العمل من بوابة الطبيب.'
            : 'Your licence is under review. Track your practice affiliation requests from the doctor portal.'}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
        <Stethoscope className="h-4 w-4 text-blue-600" />
        <p className="text-xs font-bold text-navy-900">{ar ? 'حساب طبيب جديد' : 'New doctor account'}</p>
        <span className="ms-auto rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-700">
          {ar ? 'ملف مهني واحد لكل المواقع' : 'One profile, many locations'}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Field label={ar ? 'الاسم الكامل' : 'Full name'} name="fullName" required />
        <Field label={ar ? 'رقم الهاتف' : 'Phone'} name="phone" required dir="ltr" placeholder="+967 7X XXX XXXX" />
        <Field label={ar ? 'البريد الإلكتروني' : 'Email'} name="email" type="email" required dir="ltr" />
        <Field label={ar ? 'المدينة' : 'City'} name="city" placeholder={ar ? 'صنعاء' : 'Sanaa'} />
        <Field label={ar ? 'رقم ترخيص مزاولة المهنة' : 'Practice licence number'} name="licenseNumber" required dir="ltr" />
        <div className="grid grid-cols-2 gap-2">
          <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
            {ar ? 'بلد الترخيص' : 'Licence country'}
            <input name="licenseCountry" defaultValue="YE" required dir="ltr" maxLength={2} className={inputClass} />
          </label>
          <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
            {ar ? 'انتهاء الترخيص' : 'Licence expiry'}
            <input name="licenseExpiry" type="date" dir="ltr" className={inputClass} />
          </label>
        </div>
        <Field label={ar ? 'التخصصات (مفصولة بفاصلة)' : 'Specialties (comma separated)'} name="specialties" required placeholder={ar ? 'طب الأسرة, الباطنة' : 'Family medicine, Internal medicine'} />
        <Field label={ar ? 'سنوات الخبرة' : 'Years of experience'} name="yearsOfExperience" type="number" required min={0} max={70} defaultValue="0" />
        <Field label={ar ? 'اللغات (ar, en)' : 'Languages (ar, en)'} name="languages" defaultValue="ar" dir="ltr" />
        <Field label={ar ? 'كلمة المرور' : 'Password'} name="password" type="password" required dir="ltr" minLength={10} autoComplete="new-password" />
        <Field label={ar ? 'تأكيد كلمة المرور' : 'Confirm password'} name="confirmPassword" type="password" required dir="ltr" minLength={10} autoComplete="new-password" />
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
          {ar ? 'نبذة مهنية (اختياري)' : 'Professional bio (optional)'}
          <textarea name="bio" rows={3} maxLength={3000} className="resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs font-normal leading-6 outline-none focus:border-blue-400" />
        </label>
        <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
          {ar ? 'ملاحظات للمستندات (اختياري)' : 'Document notes (optional)'}
          <input
            name="documentsNote"
            maxLength={1000}
            placeholder={ar ? 'مثال: الترخيص والسيرة المهنية متاحة للجنة الاعتماد' : 'e.g. Licence and CV available to the review team'}
            className={inputClass}
          />
        </label>
      </div>
      <p className="mt-2 text-[10px] leading-5 text-slate-500">
        {ar
          ? '10 أحرف على الأقل بكلمة المرور وتشمل حرفًا ورقمًا. رفع الملفات غير مفعّل بعد؛ تُسجَّل ملاحظات المستندات لمراجعة الترخيص.'
          : 'Password needs 10+ characters with a letter and a number. File upload is not enabled yet; document notes are recorded for licence review.'}
      </p>

      <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="flex items-center gap-1.5 text-[11px] font-bold text-navy-900">
          <Building2 className="h-3.5 w-3.5 text-blue-600" />
          {ar ? 'مواقع العمل الحالية' : 'Current practice locations'}
        </p>
        <p className="mt-1 text-[10px] leading-5 text-slate-500">
          {ar
            ? 'ابحث عن مؤسسة صحية مسجلة على نبض وأضف فرعها. تُرسل طلبات الانضمام لموافقة إدارة المؤسسة، ولا يظهر ملفك للحجز قبل اعتماد ترخيصك وموافقة المؤسسة واعتماد الجدول.'
            : 'Search a registered NABD organization and add its branch. Requests need organization approval, and booking only opens after licence verification, mutual consent, and schedule approval.'}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void searchOrganizations();
                }
              }}
              placeholder={ar ? 'اسم المستشفى أو المركز أو المدينة' : 'Hospital, centre, or city'}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white ps-8 pe-3 text-xs outline-none focus:border-blue-400"
            />
          </div>
          <button
            type="button"
            onClick={() => void searchOrganizations()}
            disabled={searching}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-navy-800 px-4 text-[11px] font-bold text-white disabled:opacity-60"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            {ar ? 'بحث' : 'Search'}
          </button>
        </div>
        {searched && !searching && results.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-[10px] text-slate-500">
            {ar ? 'لا توجد مؤسسات معتمدة مطابقة. يمكنك تسجيل عيادتك الخاصة بدلًا من ذلك.' : 'No approved organizations match. You can register your own clinic instead.'}
          </p>
        ) : null}
        {results.length > 0 ? (
          <div className="mt-3 grid gap-2">
            {results.map((organization) => (
              <div key={organization.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-[11px] font-bold text-navy-900">
                  {organization.name}
                  <span className="ms-2 text-[9px] font-normal text-slate-400">{organization.type.replaceAll('_', ' ')} · {organization.city ?? ''}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {organization.branches.map((branch) => {
                    const added = requests.some(
                      (item) => item.organizationId === organization.id && item.branchId === branch.id,
                    );
                    return (
                      <button
                        key={branch.id}
                        type="button"
                        onClick={() => addRequest(organization, branch)}
                        disabled={added}
                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[10px] font-bold ${
                          added
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 text-slate-700 hover:border-blue-300 hover:text-blue-700'
                        }`}
                      >
                        {added ? <CheckCircle2 className="h-3 w-3" /> : <Building2 className="h-3 w-3" />}
                        {branch.name}{branch.city ? ` · ${branch.city}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {requests.length > 0 ? (
          <div className="mt-3 grid gap-1.5">
            {requests.map((request) => (
              <div key={`${request.organizationId}:${request.branchId}`} className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-[10px] font-semibold text-blue-900">
                <MapPin className="h-3 w-3 shrink-0" />
                <span className="flex-1">{request.label}</span>
                <button
                  type="button"
                  onClick={() => setRequests((current) => current.filter((item) => !(item.organizationId === request.organizationId && item.branchId === request.branchId)))}
                  className="grid h-6 w-6 place-items-center rounded-md text-blue-700 hover:bg-blue-100"
                  aria-label={ar ? 'إزالة' : 'Remove'}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        ) : null}

        <label className="mt-4 flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3 text-[11px] font-semibold text-navy-900">
          <input
            type="checkbox"
            checked={ownClinic}
            onChange={(event) => setOwnClinic(event.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300"
          />
          <span>
            {ar ? 'أنا طبيب وأدير عيادتي الخاصة أيضًا' : 'I am also registering and managing my own clinic'}
            <span className="mt-0.5 block text-[9px] font-normal leading-5 text-slate-500">
              {ar
                ? 'تُنشأ عيادة مستقلة بنوع CLINIC بحساب مالك واحد مع حسابك الطبي، وتخضع لاعتماد المنصة قبل النشر.'
                : 'Creates an independent CLINIC organization under one owner account with your doctor account, pending platform approval before publishing.'}
            </span>
          </span>
        </label>

        {ownClinic ? (
          <div className="mt-3 grid gap-3 rounded-xl border border-blue-100 bg-white p-3 sm:grid-cols-2">
            <Field label={ar ? 'اسم العيادة' : 'Clinic name'} name="clinicName" required />
            <Field label={ar ? 'الاسم القانوني' : 'Legal name'} name="clinicLegalName" />
            <Field label={ar ? 'مدينة العيادة' : 'Clinic city'} name="clinicCity" required />
            <Field label={ar ? 'هاتف العيادة' : 'Clinic phone'} name="clinicPhone" dir="ltr" />
            <Field label={ar ? 'عنوان العيادة' : 'Clinic address'} name="clinicAddress" />
            <Field label={ar ? 'رقم ترخيص المنشأة' : 'Facility licence number'} name="clinicLicenseNumber" required dir="ltr" />
            <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
              {ar ? 'وصف العيادة (اختياري)' : 'Clinic description (optional)'}
              <input name="clinicDescription" maxLength={2000} className={inputClass} />
            </label>
            <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600 sm:col-span-2">
              {ar ? 'ملاحظات مستندات العيادة (اختياري)' : 'Clinic document notes (optional)'}
              <input name="clinicDocumentsNote" maxLength={1000} className={inputClass} />
            </label>
          </div>
        ) : null}
      </div>

      <label className="mt-3 flex items-start gap-2 text-[11px] leading-6 text-muted">
        <input type="checkbox" required className="mt-1 h-3.5 w-3.5 rounded border-slate-300" />
        {ar ? 'أقر بأن بيانات الترخيص صحيحة وأوافق على شروط الاستخدام وسياسة الخصوصية.' : 'I confirm the licence details are accurate and accept the Terms of Use and Privacy Policy.'}
      </label>
      <button
        type="submit"
        disabled={state === 'loading'}
        className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy-800 text-sm font-bold text-white transition hover:bg-navy-900 disabled:opacity-60"
      >
        {state === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
        {ar ? 'إنشاء الحساب الطبي وإرسال الطلبات' : 'Create doctor account & send requests'}
      </button>
      {state === 'error' && message ? (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-center text-[11px] text-red-600">{message}</p>
      ) : null}
      <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <Plus className="h-3.5 w-3.5 text-emerald-500" />
        {ar ? 'يمكنك إضافة مواقع عمل أخرى لاحقًا من بوابة الطبيب.' : 'You can add more practice locations later from the doctor portal.'}
      </p>
    </form>
  );
}

const inputClass =
  'h-10 rounded-xl border border-slate-200 px-3 text-xs font-normal outline-none transition focus:border-blue-400';

function Field({
  label,
  name,
  type = 'text',
  required,
  dir,
  placeholder,
  minLength,
  min,
  max,
  defaultValue,
  autoComplete,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  dir?: 'ltr' | 'rtl';
  placeholder?: string;
  minLength?: number;
  min?: number;
  max?: number;
  defaultValue?: string;
  autoComplete?: string;
}) {
  return (
    <label className="grid gap-1.5 text-[11px] font-semibold text-slate-600">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        dir={dir}
        placeholder={placeholder}
        minLength={minLength}
        min={min}
        max={max}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        className={inputClass}
      />
    </label>
  );
}
