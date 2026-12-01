/**
 * Migrasi data: kelas menjadi pemilik lab tetap, roster, dan toleransi.
 *
 * Langkah (aman diulang, hanya menulis yang belum sesuai):
 *   1. Kelas tanpa `labId` diberi lab yang paling sering dipakai sesinya.
 *   2. Kelas tanpa `toleranceMinutes` mengambil toleransi lab lamanya
 *      (atau 15 menit).
 *   3. Penempatan Praktikan di `labAssignments` dimasukkan ke
 *      `participantIds` kelas pada lab dan mata kuliah yang sama.
 *   4. Field lama `courseId`, `courseCode`, `lateToleranceMinutes` dihapus
 *      dari dokumen lab.
 *
 * Usage:
 *   npx tsx scripts/migrate-class-ownership.ts            # dry-run
 *   npx tsx scripts/migrate-class-ownership.ts --apply    # tulis
 *
 * Butuh EXPO_PUBLIC_FIREBASE_PROJECT_ID dan GOOGLE_APPLICATION_CREDENTIALS
 * (atau FIRESTORE_EMULATOR_HOST).
 */

import { existsSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import {
  FieldValue,
  getFirestore,
  type DocumentData,
  type DocumentReference,
} from 'firebase-admin/firestore';
import { normalizeToleranceMinutes } from '../src/domain/lateToleranceRules';

if (existsSync('.env')) process.loadEnvFile('.env');

const apply = process.argv.includes('--apply');
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '';
const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const BATCH_LIMIT = 400;
const LEGACY_LAB_FIELDS = ['courseId', 'courseCode', 'lateToleranceMinutes'];

if (!projectId) {
  console.error('❌ EXPO_PUBLIC_FIREBASE_PROJECT_ID belum diisi.');
  process.exit(1);
}

initializeApp(
  usingEmulator
    ? { projectId }
    : { projectId, credential: applicationDefault() },
);
const db = getFirestore();

type Patch = { ref: DocumentReference; data: DocumentData; note: string };

const text = (value: unknown) =>
  typeof value === 'string' ? value.trim() : '';
const ids = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : [];

function mostUsedLab(labIds: string[]): string | null {
  const counts = new Map<string, number>();
  for (const id of labIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0) return null;
  // Seri berarti tidak jelas lab tetapnya; biarkan Aslab yang memilih.
  if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) return null;
  return ranked[0][0];
}

async function main() {
  const [labSnap, classSnap, sessionSnap, assignmentSnap] = await Promise.all([
    db.collection('labs').get(),
    db.collection('classes').get(),
    db.collection('sessions').get(),
    db.collection('labAssignments').get(),
  ]);

  const labs = new Map(labSnap.docs.map((d) => [d.id, d.data()]));
  const sessionLabsByClass = new Map<string, string[]>();
  for (const s of sessionSnap.docs) {
    const classId = text(s.get('classId'));
    const labId = text(s.get('labId'));
    if (!classId || !labs.has(labId)) continue;
    sessionLabsByClass.set(classId, [
      ...(sessionLabsByClass.get(classId) ?? []),
      labId,
    ]);
  }

  const patches: Patch[] = [];
  const warnings: string[] = [];
  const classLab = new Map<string, string>();

  for (const c of classSnap.docs) {
    const data = c.data();
    const label = `${text(data.courseCode)} ${text(data.groupName)} (${c.id})`;
    const patch: DocumentData = {};
    const notes: string[] = [];

    let labId = labs.has(text(data.labId)) ? text(data.labId) : '';
    if (!labId) {
      const inferred = mostUsedLab(sessionLabsByClass.get(c.id) ?? []);
      if (inferred) {
        labId = inferred;
        patch.labId = inferred;
        notes.push(`labId=${inferred}`);
      } else {
        warnings.push(
          `Kelas ${label}: lab tetap tidak bisa ditentukan, pilih manual.`,
        );
      }
    }
    if (labId) classLab.set(c.id, labId);

    if (typeof data.toleranceMinutes !== 'number') {
      const tolerance = normalizeToleranceMinutes(
        labs.get(labId)?.lateToleranceMinutes,
      );
      patch.toleranceMinutes = tolerance;
      notes.push(`toleranceMinutes=${tolerance}`);
    }

    if (notes.length > 0) {
      patches.push({
        ref: c.ref,
        data: patch,
        note: `Kelas ${label}: ${notes.join(', ')}`,
      });
    }
  }

  const participantsByClass = new Map(
    classSnap.docs.map((c) => [c.id, new Set(ids(c.get('participantIds')))]),
  );
  for (const a of assignmentSnap.docs) {
    const userId = text(a.get('userId'));
    const labId = text(a.get('labId'));
    if (a.get('assignmentType') !== 'student' || !userId || !labId) continue;
    const courseCode = text(labs.get(labId)?.courseCode);
    const targets = classSnap.docs.filter(
      (c) =>
        classLab.get(c.id) === labId &&
        (!courseCode || text(c.get('courseCode')) === courseCode),
    );
    if (targets.length === 0) {
      warnings.push(
        `Penempatan ${userId} di lab ${labId}: tidak ada kelas yang cocok.`,
      );
    }
    for (const c of targets) {
      const roster = participantsByClass.get(c.id)!;
      if (roster.has(userId)) continue;
      roster.add(userId);
      patches.push({
        ref: c.ref,
        data: { participantIds: FieldValue.arrayUnion(userId) },
        note: `Kelas ${c.id}: tambah Praktikan ${userId}`,
      });
    }
  }

  for (const [id, data] of labs) {
    const stale = LEGACY_LAB_FIELDS.filter((field) => field in data);
    if (stale.length === 0) continue;
    patches.push({
      ref: db.collection('labs').doc(id),
      data: Object.fromEntries(stale.map((f) => [f, FieldValue.delete()])),
      note: `Lab ${id}: hapus ${stale.join(', ')}`,
    });
  }

  console.log(
    `${apply ? 'APPLY' : 'DRY-RUN'} pada ${projectId}${usingEmulator ? ' (emulator)' : ''}`,
  );
  console.log(
    `Dibaca: ${labs.size} lab, ${classSnap.size} kelas, ${sessionSnap.size} sesi, ${assignmentSnap.size} penempatan.`,
  );
  for (const p of patches) console.log(`  • ${p.note}`);
  for (const w of warnings) console.log(`  ⚠ ${w}`);
  console.log(
    `Total perubahan: ${patches.length}, peringatan: ${warnings.length}.`,
  );

  if (!apply || patches.length === 0) return;
  for (let i = 0; i < patches.length; i += BATCH_LIMIT) {
    const batch = db.batch();
    for (const p of patches.slice(i, i + BATCH_LIMIT))
      batch.update(p.ref, p.data);
    await batch.commit();
  }
  console.log('✅ Selesai ditulis.');
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
