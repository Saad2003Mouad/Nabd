const API_URL = (process.env.NABD_API_URL || 'http://localhost:4000').replace(/\/$/, '');

export type PlatformStatus = {
  reachable: boolean;
  database: 'up' | 'down' | 'unknown';
  version: string | null;
  features: {
    ai: boolean;
    secureStorage: boolean;
    payments: boolean;
  };
  ai: {
    enabled: boolean;
    mode: string;
    model: string;
    phiAllowed: boolean;
  } | null;
};

export async function getPlatformStatus(): Promise<PlatformStatus> {
  const fallback: PlatformStatus = {
    reachable: false,
    database: 'unknown',
    version: null,
    features: { ai: false, secureStorage: false, payments: false },
    ai: null,
  };

  try {
    const health = await fetch(`${API_URL}/api/v1/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!health.ok) return fallback;
    const healthBody = (await health.json().catch(() => null)) as
      | { data?: { database?: string; version?: string; features?: { ai?: boolean; secureStorage?: boolean; payments?: boolean } } }
      | null;
    const data = healthBody?.data;
    if (!data) return fallback;

    let ai: PlatformStatus['ai'] = null;
    try {
      const status = await fetch(`${API_URL}/api/v1/ai/status`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      });
      if (status.ok) {
        const statusBody = (await status.json().catch(() => null)) as
          | { data?: { enabled?: boolean; mode?: string; model?: string; phiAllowed?: boolean } }
          | null;
        if (statusBody?.data) {
          ai = {
            enabled: Boolean(statusBody.data.enabled),
            mode: statusBody.data.mode ?? 'grounded',
            model: statusBody.data.model ?? '—',
            phiAllowed: Boolean(statusBody.data.phiAllowed),
          };
        }
      }
    } catch {
      ai = null;
    }

    return {
      reachable: true,
      database: data.database === 'up' ? 'up' : 'down',
      version: data.version ?? null,
      features: {
        ai: Boolean(data.features?.ai),
        secureStorage: Boolean(data.features?.secureStorage),
        payments: Boolean(data.features?.payments),
      },
      ai,
    };
  } catch {
    return fallback;
  }
}
