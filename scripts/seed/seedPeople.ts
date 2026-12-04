/**
 * Data orang, lab, dan kelas untuk seed pengujian alur.
 * Praktikan dan Asprak diambil dari daftar kelas Struktur Data GASAL
 * 2026/2027; email memakai satu kata nama + @kampus.ac.id.
 */

import type { Lab } from '../../src/domain/geoTypes';
import type { PracticalClass, UserProfile } from '../../src/domain/types';

export const EMAIL_DOMAIN = 'kampus.ac.id';
export const COURSE_CODE = 'SD';
export const COURSE_NAME = 'Struktur Data';

const emailOf = (handle: string) => `${handle}@${EMAIL_DOMAIN}`;

/** Angkatan dibaca dari digit ke-7–8 NIM, misal 24060125… → 2025. */
const cohortOf = (nim: string) => 2000 + Number(nim.slice(6, 8));

type StudentSeed = {
  handle: string;
  name: string;
  nim: string;
  studentClass: string;
};

type StaffSeed = { handle: string; name: string };

export const ASLAB: StaffSeed = { handle: 'gege', name: 'Gege' };

export const ASPRAK: Record<string, StaffSeed> = {
  izzat: { handle: 'izzat', name: 'Muhammad Izzat Fauzan Putra Arya' },
  firdaus: { handle: 'firdaus', name: 'Muhammad Firdaus Argifari' },
  dzaki: { handle: 'dzaki', name: "Dzaki Fathul 'Alim Cahyo" },
  rivaldi: { handle: 'rivaldi', name: 'An Al Rivaldi' },
  rofad: { handle: 'rofad', name: 'Muhammad Rofad Hamdani' },
  fahri: { handle: 'fahri', name: 'Muhammad Fahri' },
};

export const STUDENTS: Record<string, StudentSeed> = {
  // Kelas praktikum E2
  ummu: { handle: 'ummu', name: 'Ummu Diana Maghfiroh', nim: '24060125140203', studentClass: 'E' },
  anis: { handle: 'anis', name: 'Anis Luthfi Abdul Aziz', nim: '24060125130087', studentClass: 'E' },
  athallah: { handle: 'athallah', name: 'Athallah Muhammad Pasya', nim: '24060125140156', studentClass: 'E' },
  bagus: { handle: 'bagus', name: 'Bagus Jatmiko', nim: '24060125140229', studentClass: 'E' },
  adjie: { handle: 'adjie', name: 'Adjie Akbar Paizal', nim: '24060125120019', studentClass: 'E' },
  // Kelas praktikum B1
  sheren: { handle: 'sheren', name: 'Sheren Gracia Ibrena Ketaren', nim: '24060125130105', studentClass: 'B' },
  alfian: { handle: 'alfian', name: 'Alfian Helmy', nim: '24060125130116', studentClass: 'B' },
  rifa: { handle: 'rifa', name: 'Rifa Safiya', nim: '24060125140132', studentClass: 'B' },
  zaki: { handle: 'zaki', name: 'Muhammad Zaki Najwa', nim: '24060125130060', studentClass: 'B' },
  ryan: { handle: 'ryan', name: 'Ryan Ademaputra', nim: '24060125140188', studentClass: 'C' },
  // Kelas praktikum C1
  nadia: { handle: 'nadia', name: 'Nadia Lailatun', nim: '24060125120011', studentClass: 'C' },
  mutiara: { handle: 'mutiara', name: 'Mutiara Ayu Pramono', nim: '24060123140131', studentClass: 'C' },
  zulfa: { handle: 'zulfa', name: 'Zulfa Nabilah', nim: '24060124130095', studentClass: 'C' },
  andhika: { handle: 'andhika', name: 'Mohammad Andhika Ramadhan', nim: '24060124140190', studentClass: 'C' },
  joshua: { handle: 'joshua', name: 'Joshua Briliant Suryana', nim: '24060125120048', studentClass: 'C' },
  // Terdaftar tetapi belum masuk kelas mana pun (uji tambah peserta).
  arden: { handle: 'arden', name: 'Arden Rafa Gani', nim: '24060125140240', studentClass: 'D' },
};

/** Belum punya akun: penempatan menunggu dia mendaftar dengan NIM ini. */
export const PENDING_STUDENT = {
  name: 'Vito Aliffiano Royyandinova',
  handle: 'vito',
  nim: '24060125130069',
};

/** Undangan Asprak yang belum dipakai mendaftar (uji daftar Asprak). */
export const PENDING_ASPRAK_EMAIL = emailOf('nanda');

export const uidOf = {
  aslab: (handle: string) => `seed-aslab-${handle}`,
  asprak: (handle: string) => `seed-asprak-${handle}`,
  student: (handle: string) => `seed-praktikan-${handle}`,
};

export function buildUsers(createdAt: string): UserProfile[] {
  const aslab: UserProfile = {
    uid: uidOf.aslab(ASLAB.handle),
    displayName: ASLAB.name,
    email: emailOf(ASLAB.handle),
    role: 'lab_assistant',
    createdAt,
  };
  const assistants = Object.values(ASPRAK).map(
    (person): UserProfile => ({
      uid: uidOf.asprak(person.handle),
      displayName: person.name,
      email: emailOf(person.handle),
      role: 'assistant',
      createdAt,
    }),
  );
  const students = Object.values(STUDENTS).map(
    (person): UserProfile => ({
      uid: uidOf.student(person.handle),
      displayName: person.name,
      email: emailOf(person.handle),
      role: 'student',
      nim: person.nim,
      studentClass: person.studentClass,
      cohort: cohortOf(person.nim),
      createdAt,
    }),
  );
  return [aslab, ...assistants, ...students];
}

export function buildInvites(createdAt: string) {
  const invitedBy = uidOf.aslab(ASLAB.handle);
  const emails = [
    ...Object.values(ASPRAK).map((person) => emailOf(person.handle)),
    PENDING_ASPRAK_EMAIL,
  ];
  return emails.map((email) => ({ email, invitedBy, invitedAt: createdAt }));
}

// Titik sekitar Departemen Informatika Undip. Untuk uji absen dari rumah,
// Aslab menggeser titik lab atau memperbesar radius (maks 500 m) di aplikasi.
export function buildLabs(createdAt: string): Lab[] {
  const createdBy = uidOf.aslab(ASLAB.handle);
  const base = { createdBy, createdAt, updatedAt: createdAt };
  return [
    {
      ...base,
      id: 'lab-c',
      name: 'Lab C',
      building: 'Gedung Informatika',
      description: 'Lab praktikum lantai 2',
      location: { latitude: -7.04871, longitude: 110.43912 },
      radiusMeters: 100,
      isActive: true,
    },
    {
      ...base,
      id: 'lab-d',
      name: 'Lab D',
      building: 'Gedung Informatika',
      description: 'Lab praktikum lantai 3',
      location: { latitude: -7.0489, longitude: 110.43935 },
      radiusMeters: 100,
      isActive: true,
    },
    {
      ...base,
      id: 'lab-e',
      name: 'Lab E',
      building: 'Gedung Informatika',
      description: 'Sedang renovasi',
      location: { latitude: -7.0491, longitude: 110.4396 },
      radiusMeters: 100,
      isActive: false,
    },
  ];
}

type ClassSeed = {
  id: string;
  groupName: string;
  labId: string;
  toleranceMinutes: number;
  asprak: [string, string];
  students: string[];
};

export const CLASS_SEEDS: ClassSeed[] = [
  {
    id: 'class-sd-e2',
    groupName: 'E2',
    labId: 'lab-c',
    toleranceMinutes: 15,
    asprak: ['izzat', 'firdaus'],
    students: ['ummu', 'anis', 'athallah', 'bagus', 'adjie'],
  },
  {
    id: 'class-sd-b1',
    groupName: 'B1',
    labId: 'lab-d',
    toleranceMinutes: 10,
    asprak: ['dzaki', 'rivaldi'],
    students: ['sheren', 'alfian', 'rifa', 'zaki', 'ryan'],
  },
  {
    id: 'class-sd-c1',
    groupName: 'C1',
    labId: 'lab-c',
    toleranceMinutes: 0,
    asprak: ['rofad', 'fahri'],
    students: ['nadia', 'mutiara', 'zulfa', 'andhika', 'joshua'],
  },
];

export function buildClasses(createdAt: string): PracticalClass[] {
  const aslabUid = uidOf.aslab(ASLAB.handle);
  return CLASS_SEEDS.map((seed) => ({
    id: seed.id,
    courseCode: COURSE_CODE,
    courseName: COURSE_NAME,
    groupName: seed.groupName,
    labId: seed.labId,
    // Urutan sama dengan createClass di aplikasi: Aslab dulu, lalu Asprak.
    assistantIds: [aslabUid, ...seed.asprak.map(uidOf.asprak)],
    participantIds: seed.students.map(uidOf.student),
    toleranceMinutes: seed.toleranceMinutes,
    createdBy: aslabUid,
    createdAt,
    updatedAt: createdAt,
  }));
}
