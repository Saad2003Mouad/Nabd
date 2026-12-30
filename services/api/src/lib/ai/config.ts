export type AiSurface = 'public' | 'patient' | 'doctor' | 'org' | 'admin';
export type AiLocale = 'ar' | 'en';

export const AI_SURFACES: AiSurface[] = ['public', 'patient', 'doctor', 'org', 'admin'];
export const AI_PHI_CONSENT_VERSION = 'nabd-ai-phi-consent-v1';
export const AI_PHI_CONSENT_TTL_DAYS = 180;

export type AiConfig = {
  featureEnabled: boolean;
  phiAllowed: boolean;
  provider: string;
  model: string;
  keys: string[];
  configured: boolean;
};

function readEnv(name: string) {
  return (process.env[name] ?? '').trim().replace(/^['"]|['"]$/g, '');
}

function readFlag(name: string) {
  return readEnv(name).toLowerCase() === 'true';
}

function readKeys() {
  const raw = readEnv('NABD_AI_API_KEY');
  return raw
    .split(/[,\s]+/)
    .map((key) => key.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

export function getAiConfig(): AiConfig {
  const keys = readKeys();
  return {
    featureEnabled: readFlag('NABD_FEATURE_AI'),
    phiAllowed: readFlag('NABD_AI_PHI_ALLOWED'),
    provider: (readEnv('NABD_AI_PROVIDER') || 'groq').toLowerCase(),
    model: readEnv('NABD_AI_MODEL') || 'openai/gpt-oss-120b',
    keys,
    configured: keys.length > 0,
  };
}

/**
 * Public questions never contain patient data, so they can use the external
 * model as soon as the feature is enabled. Every authenticated surface carries
 * protected health context and therefore requires BOTH:
 *  1. the operator flag `NABD_AI_PHI_ALLOWED=true`, and
 *  2. `serverPhiConsentGranted` — a live record read from the server-side
 *     `AiPhiConsent` store for the authenticated user. A client-supplied
 *     boolean can never satisfy this argument.
 */
export function externalAiAllowed(surface: AiSurface, serverPhiConsentGranted = false) {
  const config = getAiConfig();
  if (!config.featureEnabled || !config.configured) return false;
  if (surface === 'public') return true;
  return config.phiAllowed && serverPhiConsentGranted === true;
}

export function aiMode(surface: AiSurface, serverPhiConsentGranted = false): 'external-ai' | 'grounded' {
  return externalAiAllowed(surface, serverPhiConsentGranted) ? 'external-ai' : 'grounded';
}
