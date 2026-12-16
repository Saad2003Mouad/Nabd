export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://nabd-sable.vercel.app').replace(/\/+$/, '');

export const SITE_NAME = 'NABD | نبض';

export const SITE_DESCRIPTION =
  'نبض منصة رعاية صحية رقمية تربط المرضى بالأطباء والمؤسسات الصحية: حجز مواعيد، سجل طبي موحد، رسائل آمنة، وموافقات خصوصية واضحة. عربي أولًا، ومصمم للسياق اليمني.';

export const SITE_DESCRIPTION_EN =
  'NABD is a digital health platform connecting patients with doctors and healthcare organizations: appointments, one health record, secure messaging, and clear consent. Arabic-first and built for Yemen.';

export function absoluteUrl(path = '/') {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}
