/**
 * Firestore Seeder — data uji alur praktikum Struktur Data.
 *
 * Mengisi Firestore (dan akun Firebase Auth) memakai Firebase Admin SDK,
 * sehingga tidak terhalang Firestore rules. Skenario uji: docs/skenario-pengujian.md.
 *
 * Usage:
 *   npm run seed                   # tulis/timpa data seed
 *   npm run seed -- --reset        # kosongkan koleksi aplikasi dulu, lalu seed
 *   npm run seed -- --dry-run      # cek data tanpa menulis
 *
 * Kebutuhan (.env atau environment):
 *   EXPO_PUBLIC_FIREBASE_PROJECT_ID   ID project Firebase
 *   GOOGLE_APPLICATION_CREDENTIALS    path service account (JSON); tidak perlu
 *                                     bila memakai emulator (FIRESTORE_EMULATOR_HOST)
 *   SEED_DEMO_PASSWORD                password semua akun seed (min. 6 karakter)
 */

import { existsSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import type { UserProfile } from '../src/domain/types';
import { buildClasses, buildInvites, buildLabs, buildUsers, EMAIL_DOMAIN } from './seed/seedPeople';
import { buildSchedule } from './seed/seedSchedule';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

const dryRun = process.argv.includes('--dry-run');
const reset = process.argv.includes('--reset');
const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '';
const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const demoPassword = process.env.SEED_DEMO_PASSWORD ?? '';

/** Koleksi yang dikosongkan `--reset`; sama dengan yang dipakai app + worker. */
const APP_COLLECTIONS = [
  'assistant_invites',
  'attendance',
  'attendance_corrections',
  'classes',
  'fines',
  'labs',
  'leave_requests',
  'notifications',
  'payment_transactions',
  'pending_placements',
  'push_delivery',
  'push_tokens',
  'schedule_patterns',
  'sessions',
  'users',
];
/** Satu batch Firestore menampung paling banyak 500 operasi. */
const MAX_BATCH_WRITES = 500;

function fail(message: string): never {
  console.error(`❌ ${message}`);
  process.exit(1);
}

if (!projectId) fail('EXPO_PUBLIC_FIREBASE_PROJECT_ID belum diisi. Salin .env.example menjadi .env.');
if (!dryRun && !usingEmulator && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  fail('GOOGLE_APPLICATION_CREDENTIALS belum diisi. Unduh service account dari Firebase Console lalu isi path-nya di .env.');
}
if (demoPassword.length < 6) fail('SEED_DEMO_PASSWORD wajib diisi, minimal 6 karakter.');

function buildSeed(nowMs: number) {
  const createdAt = new Date(nowMs - 21 * 24 * 60 * 60_000).toISOString();
  const users = buildUsers(createdAt);
  const labs = buildLabs(createdAt);
  const classes = buildClasses(createdAt);
  const labNames = Object.fromEntries(labs.map((lab) => [lab.id, lab.name]));
  const schedule = buildSchedule(nowMs, classes, labNames);
  const invites = buildInvites(createdAt);

  // Tulis per koleksi dengan id dokumen tetap, sehingga seed ulang menimpa.
  const docs: [string, string, object][] = [
    ...users.map((user): [string, string, object] => ['users', user.uid, user]),
    ...invites.map((invite): [string, string, object] => ['assistant_invites', invite.email, invite]),
    ...labs.map((lab): [string, string, object] => ['labs', lab.id, lab]),
    ...classes.map((cls): [string, string, object] => ['classes', cls.id, cls]),
    ...withIds('schedule_patterns', schedule.patterns),
    ...schedule.sessions.map((s): [string, string, object] => ['sessions', s.id, s]),
    ...schedule.attendance.map((a): [string, string, object] => ['attendance', a.id, a]),
    ...schedule.leaves.map((l): [string, string, object] => ['leave_requests', l.id, l]),
    ...schedule.fines.map((f): [string, string, object] => ['fines', f.id, f]),
    ...withIds('payment_transactions', schedule.payments),
    ...withIds('pending_placements', schedule.placements),
  ];
  return { users, docs, schedule, classes, labs, invites };
}

function withIds(collection: string, items: Record<string, unknown>[]): [string, string, object][] {
  return items.map(({ id, ...data }) => [collection, String(id), data]);
}

async function resetCollections(db: Firestore) {
  for (const name of APP_COLLECTIONS) {
    await db.recursiveDelete(db.collection(name));
  }
}

/** Akun @kampus.ac.id di luar seed (hasil uji daftar) ikut dihapus saat reset. */
async function resetTestAccounts(seedUids: Set<string>) {
  const auth = getAuth();
  const stale: string[] = [];
  let pageToken: string | undefined;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const account of page.users) {
      if (account.email?.endsWith(`@${EMAIL_DOMAIN}`) && !seedUids.has(account.uid)) stale.push(account.uid);
    }
    pageToken = page.pageToken;
  } while (pageToken);
  if (stale.length > 0) await auth.deleteUsers(stale);
  return stale.length;
}

async function seedAuthAccounts(users: UserProfile[]) {
  const auth = getAuth();
  for (const user of users) {
    try {
      const existing = await auth.getUserByEmail(user.email);
      if (existing.uid !== user.uid) {
        console.warn(`   ⚠️  ${user.email} sudah terdaftar dengan uid lain (${existing.uid}); dilewati.`);
        continue;
      }
      await auth.updateUser(user.uid, { password: demoPassword, displayName: user.displayName });
    } catch (err) {
      if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
      await auth.createUser({
        uid: user.uid,
        email: user.email,
        password: demoPassword,
        displayName: user.displayName,
      });
    }
  }
}

async function seed() {
  const { users, docs, schedule, classes, labs, invites } = buildSeed(Date.now());
  console.log(`${dryRun ? '🔎 Dry run' : '🌱 Seeding'} ke project ${projectId}${usingEmulator ? ' (emulator)' : ''}`);
  if (docs.length > MAX_BATCH_WRITES) throw new Error(`Seed berisi ${docs.length} dokumen, melebihi satu batch.`);

  if (!dryRun) {
    initializeApp({ projectId, ...(usingEmulator ? {} : { credential: applicationDefault() }) });
    const db = getFirestore();
    const authAvailable = !usingEmulator || Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);
    if (reset) {
      await resetCollections(db);
      if (authAvailable) {
        const removed = await resetTestAccounts(new Set(users.map((user) => user.uid)));
        console.log(`🧹 Koleksi dikosongkan, ${removed} akun uji lama dihapus`);
      }
    }
    const batch = db.batch();
    for (const [collection, id, data] of docs) batch.set(db.collection(collection).doc(id), data);
    await batch.commit();
    if (authAvailable) await seedAuthAccounts(users);
    else console.warn('⚠️  Auth emulator tidak aktif; akun login tidak dibuat.');
  }

  console.log(`✅ ${dryRun ? 'Data valid' : 'Seeder selesai'}:`);
  console.log(`   👥 ${users.length} akun, ${invites.length} undangan Asprak`);
  console.log(`   🏫 ${classes.length} kelas, ${labs.length} lab, ${schedule.sessions.length} sesi`);
  console.log(
    `   🧾 ${schedule.attendance.length} absen, ${schedule.leaves.length} izin, ${schedule.fines.length} denda, ${schedule.payments.length} pembayaran`,
  );
  console.log('\n⏱️  Sesi langsung uji (WIB):');
  const live = schedule.sessions.filter((s) => ['class-sd-b1-p3', 'class-sd-c1-p2', 'class-sd-e2-p3'].includes(s.id));
  for (const session of live) {
    const time = new Date(session.startsAt).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' });
    console.log(`   ${session.groupName} pertemuan ${session.meetingNumber}: ${time} (${session.status})`);
  }
  console.log('\n🔑 Semua akun memakai password SEED_DEMO_PASSWORD; daftar akun ada di docs/skenario-pengujian.md');
}

seed().catch((err) => {
  console.error('❌ Seeder gagal:', err);
  process.exit(1);
});
