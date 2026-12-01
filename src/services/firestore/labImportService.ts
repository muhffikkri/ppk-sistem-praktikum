import { parseCoordinate } from '../../domain/geofenceRules';
import {
  type ImportEntityType,
  type ImportExecutionSummary,
  type ImportPreviewRow,
  summarizeImportExecution,
} from '../../domain/labImportRules';
import { callServerAction } from '../sessionServer/serverAction';
import { placeStudents, placementMessage } from '../sessionServer/enrollment';
import { logServiceError } from './serviceLog';

const headers: Record<ImportEntityType, string> = {
  lab: 'name,building,latitude,longitude,radiusMeters,isActive,description',
  praktikan: 'nimOrEmail,name',
};

export function getImportTemplateCsv(entityType: ImportEntityType): string {
  return headers[entityType] + '\n';
}

type RowResult = { ok: boolean; message: string };

async function importRow(
  entityType: ImportEntityType,
  row: ImportPreviewRow,
  classId: string | null,
): Promise<RowResult> {
  const fields = row.fields;
  if (entityType === 'lab') {
    await callServerAction('/importLab', {
      input: {
        name: fields.name,
        building: fields.building,
        description: fields.description,
        latitude: parseCoordinate(fields.latitude),
        longitude: parseCoordinate(fields.longitude),
        radiusMeters: Number(fields.radiusMeters),
        isActive: fields.isActive !== 'false',
      },
    });
    return { ok: true, message: 'Data tersimpan.' };
  }

  if (!classId) return { ok: false, message: 'Pilih kelas tujuan.' };
  const result = await placeStudents(classId, {
    identifiers: [fields.nimOrEmail],
  });
  if (!result.ok) return { ok: false, message: result.message };
  return result.data.invalid.length
    ? { ok: false, message: 'Email atau NIM tidak valid.' }
    : { ok: true, message: placementMessage(result.data) };
}

/** Lab diimpor lewat worker; praktikan ditempatkan ke kelas tujuan. */
export async function executeLabImport(
  entityType: ImportEntityType,
  rows: ImportPreviewRow[],
  classId: string | null,
): Promise<ImportExecutionSummary> {
  const executed = new Map<number, RowResult>();
  for (const row of rows) {
    if (row.decision !== 'accepted' || row.errors.length > 0) continue;
    try {
      executed.set(row.rowNumber, await importRow(entityType, row, classId));
    } catch (error) {
      logServiceError({
        service: 'labImportService',
        operation: 'executeLabImport',
        scope: `row:${row.rowNumber}`,
        error,
      });
      executed.set(row.rowNumber, {
        ok: false,
        message:
          error instanceof Error ? error.message : 'Gagal memproses baris.',
      });
    }
  }
  return summarizeImportExecution(entityType, rows, executed);
}
