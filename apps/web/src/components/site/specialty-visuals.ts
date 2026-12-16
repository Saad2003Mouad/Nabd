import {
  Activity,
  Baby,
  Bandage,
  Bone,
  Brain,
  Ear,
  Eye,
  HeartPulse,
  Scissors,
  Smile,
  Stethoscope,
  Venus,
} from 'lucide-react';

/**
 * One source of truth for specialty icons and accent tones, so the homepage,
 * the specialties directory, and any future surface all use the same visual.
 * Red-accented specialties are the heart/red-family ones; the rest stay blue.
 */
const specialtyVisuals = {
  family: { icon: Stethoscope, tone: 'blue' },
  heart: { icon: HeartPulse, tone: 'red' },
  child: { icon: Baby, tone: 'blue' },
  internal: { icon: Activity, tone: 'blue' },
  skin: { icon: Bandage, tone: 'red' },
  mind: { icon: Brain, tone: 'blue' },
  women: { icon: Venus, tone: 'red' },
  surgery: { icon: Scissors, tone: 'red' },
  eye: { icon: Eye, tone: 'blue' },
  bone: { icon: Bone, tone: 'blue' },
  ent: { icon: Ear, tone: 'blue' },
  dental: { icon: Smile, tone: 'blue' },
} as const;

type SpecialtyVisualKey = keyof typeof specialtyVisuals;

const keyByEnglishName: Record<string, SpecialtyVisualKey> = {
  'family medicine': 'family',
  cardiology: 'heart',
  pediatrics: 'child',
  'internal medicine': 'internal',
  dermatology: 'skin',
  'mental health': 'mind',
  obstetrics: 'women',
  'obstetrics & gynecology': 'women',
  gynecology: 'women',
  surgery: 'surgery',
  ophthalmology: 'eye',
  orthopedics: 'bone',
  ent: 'ent',
  dentistry: 'dental',
};

export function specialtyVisual(key?: string | null, nameEn?: string | null) {
  if (key && key in specialtyVisuals) {
    return specialtyVisuals[key as SpecialtyVisualKey];
  }
  const resolved = keyByEnglishName[(nameEn ?? '').trim().toLowerCase()];
  return resolved ? specialtyVisuals[resolved] : specialtyVisuals.family;
}
