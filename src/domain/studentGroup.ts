/**
 * Kelas kuliah dan angkatan Praktikan (proses bisnis asumsi 11): dipakai Aslab
 * untuk menempatkan banyak Praktikan sekaligus. Pola sama dengan rules dan worker.
 */
export const STUDENT_CLASS_INVALID =
  'Kelas kuliah 1–10 karakter huruf atau angka, mis. A atau TI2.';
export const COHORT_INVALID = 'Angkatan berupa tahun, mis. 2023.';

const MIN_COHORT = 2000;
const MAX_COHORT = 2100;

export function normalizeStudentClass(raw: string): string | null {
  const value = raw.trim().toUpperCase();
  return /^[A-Z0-9]{1,10}$/.test(value) ? value : null;
}

export function normalizeCohort(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d{4}$/.test(text)) return null;
  const year = Number(text);
  return year >= MIN_COHORT && year <= MAX_COHORT ? year : null;
}

/** Pecah tempelan daftar email/NIM (baris, koma, titik koma, spasi). */
export function splitIdentifierList(raw: string): string[] {
  return [...new Set(raw.split(/[\s,;]+/).filter(Boolean))];
}
