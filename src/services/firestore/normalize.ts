import { normalizeToleranceMinutes } from '../../domain/lateToleranceRules';
import type { AttendanceRecord, PracticalClass } from '../../domain/types';

type TimestampLike = { toDate: () => Date };

export function asIso(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof (value as TimestampLike).toDate === 'function') {
    return (value as TimestampLike).toDate().toISOString();
  }
  return '';
}

export function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

export function asNullableString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export function normalizeAttendanceRecord(
  id: string,
  data: Record<string, unknown>,
): AttendanceRecord {
  const checkedInAt = data.checkedInAt as unknown;

  return {
    ...data,
    id,
    checkedInAt:
      typeof (checkedInAt as TimestampLike | undefined)?.toDate === 'function'
        ? (checkedInAt as TimestampLike).toDate().toISOString()
        : (checkedInAt as string),
  } as AttendanceRecord;
}

const asStringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];

/** Dokumen `classes/{id}` dengan field pasti; toleransi lama/kosong jadi 15. */
export function normalizePracticalClass(
  id: string,
  data: Record<string, unknown>,
): PracticalClass {
  return {
    id,
    courseCode: asOptionalString(data.courseCode) ?? '',
    courseName: asOptionalString(data.courseName) ?? '',
    groupName: asOptionalString(data.groupName) ?? '',
    labId: asOptionalString(data.labId),
    assistantIds: asStringList(data.assistantIds),
    participantIds: asStringList(data.participantIds),
    toleranceMinutes: normalizeToleranceMinutes(data.toleranceMinutes),
    createdBy: asOptionalString(data.createdBy) ?? '',
    createdAt: asIso(data.createdAt),
    updatedAt: asIso(data.updatedAt),
  };
}
