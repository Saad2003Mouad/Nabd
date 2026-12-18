export type AiSurface = 'public' | 'patient' | 'doctor' | 'org' | 'admin';
export type AiLocale = 'ar' | 'en';

export const AI_SURFACES: AiSurface[] = ['public', 'patient', 'doctor', 'org', 'admin'];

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
 * model as soon as the feature is enabled. Portal surfaces require an explicit
 * PHI decision because their grounded context can contain clinical data.
 */
export function externalAiAllowed(surface: AiSurface, patientDataConsent = false) {
  const config = getAiConfig();
  if (!config.featureEnabled || !config.configured) return false;
  if (surface === 'public') return true;
  if (surface === 'patient') return config.phiAllowed && patientDataConsent;
  return config.phiAllowed;
}

export function aiMode(surface: AiSurface, patientDataConsent = false): 'external-ai' | 'grounded' {
  return externalAiAllowed(surface, patientDataConsent) ? 'external-ai' : 'grounded';
}
