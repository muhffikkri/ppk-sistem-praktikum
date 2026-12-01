import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  AsyncActionResult,
  AttendanceRecord,
  PracticalClass,
  Session,
  UserProfile,
} from '../../domain/types';
import { sessionWindowStartIso } from '../../domain/sessionWindow';
import { db } from '../firebase';
import { normalizeAttendanceRecord, normalizePracticalClass } from './normalize';
import { logServiceError } from './serviceLog';
export type {
  AsyncActionResult,
  AttendanceRecord,
  PracticalClass,
  Session,
  UserProfile,
};

const classesCol = collection(db, 'classes');
const sessionsCol = collection(db, 'sessions');
const attendanceCol = collection(db, 'attendance');

export function subscribeStudentClasses(
  uid: string,
  onData: (classes: PracticalClass[]) => void,
  onError: (msg: string) => void,
) {
  const q = query(classesCol, where('participantIds', 'array-contains', uid));

  return onSnapshot(
    q,
    (snap) => {
      const classes = snap.docs.map(
        (d) => normalizePracticalClass(d.id, d.data()),
      );
      onData(classes);
    },
    (err) => {
      logServiceError({
        service: 'studentService',
        operation: 'subscribeStudentClasses',
        uid,
        error: err,
      });
      onError(err.message || 'Gagal memuat kelas.');
    },
  );
}

export function subscribeStudentSessions(
  uid: string,
  onData: (sessions: Session[]) => void,
  onError: (msg: string) => void,
) {
  const q = query(
    sessionsCol,
    where('participantIds', 'array-contains', uid),
    where('startsAt', '>=', sessionWindowStartIso(Date.now())),
    orderBy('startsAt', 'asc'),
  );

  return onSnapshot(
    q,
    (snap) => {
      const sessions = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Session,
      );
      onData(sessions);
    },
    (err) => {
      logServiceError({
        service: 'studentService',
        operation: 'subscribeStudentSessions',
        uid,
        error: err,
      });
      onError(err.message || 'Gagal memuat jadwal.');
    },
  );
}

export function subscribeStudentAttendance(
  uid: string,
  onData: (records: AttendanceRecord[]) => void,
  onError: (msg: string) => void,
) {
  // Query single-field (studentId) lalu urutkan di klien agar tidak gagal saat
  // composite index (studentId, checkedInAt) belum di-deploy di Firestore.
  const q = query(attendanceCol, where('studentId', '==', uid));

  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      // Latency compensation memasukkan write lokal sebelum server menerimanya.
      // Jangan anggap itu presensi tersimpan sampai snapshot server tiba.
      const records = snap.docs
        .filter((d) => !d.metadata.hasPendingWrites)
        .map((d) => normalizeAttendanceRecord(d.id, d.data()))
        .sort((a, b) =>
          (b.checkedInAt ?? '').localeCompare(a.checkedInAt ?? ''),
        );
      onData(records);
    },
    (err) => {
      logServiceError({
        service: 'studentService',
        operation: 'subscribeStudentAttendance',
        uid,
        error: err,
      });
      onError(err.message || 'Gagal memuat riwayat presensi.');
    },
  );
}
