import Constants from 'expo-constants';

const configured = process.env.EXPO_PUBLIC_API_URL
  || (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl
  || 'https://nabd-sable.vercel.app';

export const API_URL = configured.replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type ApiEnvelope<T> = {
  ok?: boolean;
  data?: T;
  error?: { code?: string; message?: string };
};

export async function apiRequest<T>(
  path: string,
  options: { token?: string | null; method?: string; body?: unknown; signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<T> {
  const { token, method = 'GET', body, signal, timeoutMs = 20_000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (caught) {
    clearTimeout(timer);
    const timedOut = caught instanceof Error && caught.name === 'AbortError';
    throw new ApiError(
      0,
      timedOut ? 'REQUEST_TIMEOUT' : 'NETWORK_UNAVAILABLE',
      timedOut
        ? 'انتهت مهلة الاتصال بالخادم. تحقق من الشبكة وحاول مجددًا.'
        : 'تعذر الاتصال بالخادم. تأكد من اتصال الإنترنت ثم أعد المحاولة.',
    );
  }
  clearTimeout(timer);

  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code || 'REQUEST_FAILED',
      payload?.error?.message || 'تعذر إكمال الطلب. تحقق من الاتصال وحاول مجددًا.',
    );
  }
  return (payload?.data ?? null) as T;
}

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  platformRole: string;
  locale: 'ar' | 'en';
  timezone: string;
  patientProfileId: string | null;
  doctorProfileId: string | null;
  sessionId: string;
  memberships: Array<{ organizationId: string }>;
};

export type LoginResponse = {
  user: SessionUser;
  token: string;
  expiresAt: string;
};

export type Appointment = {
  id: string;
  reference: string;
  status: string;
  startAt: string;
  endAt: string;
  type: string;
  reason: string | null;
  organization: { id: string; name: string; slug: string; timezone: string };
  branch: { id: string; name: string; city: string | null } | null;
  doctorProfile: { user: { name: string } };
  service: { name: string; durationMinutes: number; price: string; currency: string } | null;
};

export type Medication = {
  id: string;
  medicationName: string;
  strength: string | null;
  dose: string | null;
  frequency: string | null;
  route: string | null;
  durationDays: number | null;
  instructions: string | null;
  prescriptionId: string;
  issuedAt: string;
  organizationName: string;
  reminder: null | {
    id: string;
    enabled: boolean;
    timesOfDay: string[];
    timezone: string;
    doses: Array<{ id: string; scheduledAt: string; status: string; recordedAt: string | null }>;
  };
};

export type MessageFile = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
};

export type Message = {
  id: string;
  senderId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
  sender: { id: string; name: string };
  files: MessageFile[];
};

export type Conversation = {
  id: string;
  subject: string | null;
  updatedAt: string;
  isInternal?: boolean;
  organization: { id: string; name: string; slug: string; timezone: string };
  organizationPatient: {
    id: string;
    fileNumber: string;
    patientProfile: { user: { id: string; name: string } };
  } | null;
  participants: Array<{
    userId: string;
    role: string;
    lastReadAt: string | null;
    user: { id: string; name: string };
  }>;
  messages: Message[];
};

export type RecordSummary = {
  organizations: Array<{ id: string; organizationId: string; organization: { id: string; name: string; slug: string } }>;
  allergies: Array<{ id: string; substance: string; reaction: string | null; severity: string | null; createdAt: string }>;
  conditions: Array<{ id: string; name: string; code: string | null; status: string; onsetDate: string | null }>;
  medications: Array<{ id: string; name: string; dose: string | null; frequency: string | null; route: string | null; startDate: string | null; isActive: boolean }>;
  prescriptions: Array<{
    id: string;
    status: string;
    issuedAt: string | null;
    organizationName: string;
    items: Array<{ id: string; medicationName: string; dose: string | null; frequency: string | null; durationDays: number | null }>;
  }>;
  labs: Array<{
    id: string;
    status: string;
    testNames: string[];
    orderedAt: string;
    resultedAt: string | null;
    organizationName: string;
    results: Array<{
      id: string;
      testName: string;
      value: string | null;
      unit: string | null;
      referenceRange: string | null;
      flag: string | null;
      resultedAt: string;
    }>;
  }>;
  imaging: Array<{ id: string; modality: string; bodyPart: string | null; status: string; orderedAt: string; organizationName: string }>;
  encounters: Array<{
    id: string;
    signedAt: string | null;
    chiefComplaint: string | null;
    assessment: string | null;
    plan: string | null;
    organizationName: string;
    doctorName: string;
    diagnoses: string[];
  }>;
};
