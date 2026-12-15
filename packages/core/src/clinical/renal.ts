export type RenalSex = 'male' | 'female';

export type EgfrStage = 'G1' | 'G2' | 'G3a' | 'G3b' | 'G4' | 'G5';

export function sexFromGender(gender?: string | null): RenalSex | null {
  if (gender === 'MALE') return 'male';
  if (gender === 'FEMALE') return 'female';
  return null;
}

/**
 * CKD-EPI 2021 creatinine equation (race-free).
 * Scr in mg/dL, age in years. Result is indexed to 1.73 m².
 */
export function ckdEpi2021(input: { scrMgDl: number; age: number; sex: RenalSex }): number {
  const kappa = input.sex === 'female' ? 0.7 : 0.9;
  const alpha = input.sex === 'female' ? -0.241 : -0.302;
  const ratio = input.scrMgDl / kappa;
  const value =
    142 *
    Math.pow(Math.min(ratio, 1), alpha) *
    Math.pow(Math.max(ratio, 1), -1.2) *
    Math.pow(0.9938, input.age) *
    (input.sex === 'female' ? 1.012 : 1);
  return Math.round(value * 10) / 10;
}

export function egfrStage(value: number): EgfrStage {
  if (value >= 90) return 'G1';
  if (value >= 60) return 'G2';
  if (value >= 45) return 'G3a';
  if (value >= 30) return 'G3b';
  if (value >= 15) return 'G4';
  return 'G5';
}

/** Cockcroft-Gault estimated creatinine clearance in mL/min. */
export function cockcroftGault(input: {
  age: number;
  weightKg: number;
  scrMgDl: number;
  sex: RenalSex;
}): number {
  const value = ((140 - input.age) * input.weightKg) / (72 * input.scrMgDl);
  return Math.round(value * (input.sex === 'female' ? 0.85 : 1) * 10) / 10;
}

export function creatinineToMgDl(value: number, unit?: string | null): number | null {
  const normalized = (unit ?? '').toLowerCase();
  if (normalized.includes('µmol') || normalized.includes('umol') || normalized.includes('micromol')) {
    return value / 88.4;
  }
  if (normalized.includes('mg')) return value;
  return null;
}

export function hba1cToPercent(value: number, unit?: string | null): number | null {
  const normalized = (unit ?? '').toLowerCase();
  if (normalized.includes('mmol/mol') || normalized.includes('ifcc')) {
    return value * 0.09148 + 2.152;
  }
  if (value >= 3 && value <= 20) return value;
  return null;
}
