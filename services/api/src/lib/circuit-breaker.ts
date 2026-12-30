export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export type CircuitSnapshot = {
  name: string;
  state: CircuitState;
  failures: number;
  lastFailureAt: string | null;
  openedUntil: string | null;
};

class CircuitBreaker {
  readonly name: string;
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private state: CircuitState = 'CLOSED';
  private failures = 0;
  private lastFailureAt: number | null = null;
  private openedUntil = 0;

  constructor(name: string, options: { failureThreshold?: number; cooldownMs?: number } = {}) {
    this.name = name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.cooldownMs = options.cooldownMs ?? 30_000;
  }

  canExecute(now = Date.now()): boolean {
    if (this.state === 'CLOSED') return true;
    if (this.state === 'OPEN') {
      if (now >= this.openedUntil) {
        this.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    return true;
  }

  recordSuccess() {
    this.state = 'CLOSED';
    this.failures = 0;
  }

  recordFailure(now = Date.now()) {
    this.failures += 1;
    this.lastFailureAt = now;
    if (this.state === 'HALF_OPEN' || this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedUntil = now + this.cooldownMs;
    }
  }

  snapshot(): CircuitSnapshot {
    return {
      name: this.name,
      state: this.state,
      failures: this.failures,
      lastFailureAt: this.lastFailureAt ? new Date(this.lastFailureAt).toISOString() : null,
      openedUntil: this.openedUntil > Date.now() ? new Date(this.openedUntil).toISOString() : null,
    };
  }
}

const breakers = new Map<string, CircuitBreaker>();

export function getCircuitBreaker(name: string, options?: { failureThreshold?: number; cooldownMs?: number }): CircuitBreaker {
  let breaker = breakers.get(name);
  if (!breaker) {
    breaker = new CircuitBreaker(name, options);
    breakers.set(name, breaker);
  }
  return breaker;
}

export function listCircuitSnapshots(): CircuitSnapshot[] {
  return [...breakers.values()].map((b) => b.snapshot());
}
