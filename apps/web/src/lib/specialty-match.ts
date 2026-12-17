export function normalizeSpecialty(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/^ال/, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ');
}

/**
 * Matches a specialty category (for example "القلب") against the specialties a
 * doctor actually recorded (for example "أمراض القلب") without inventing
 * specialties that are not present in the real data.
 */
export function specialtyMatches(filter: string, doctorSpecialties: string[]) {
  const needle = normalizeSpecialty(filter);
  if (!needle) return false;
  return doctorSpecialties.some((item) => {
    const value = normalizeSpecialty(item);
    if (!value) return false;
    return value === needle || value.includes(needle) || needle.includes(value);
  });
}

export function countDoctorsForSpecialty(
  doctors: Array<{ specialties: string[] }>,
  names: string[],
) {
  return doctors.filter((doctor) => names.some((name) => specialtyMatches(name, doctor.specialties))).length;
}
