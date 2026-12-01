/**
 * Sesi, absen, izin, denda, dan pembayaran untuk seed pengujian alur.
 * Sesi lampau memakai jam tetap per kelas; tiga sesi "langsung uji"
 * dihitung dari waktu seed dijalankan, jadi jalankan seed tepat sebelum
 * menguji.
 */

import type { AttendanceRecord, Fine, LeaveRequest, PracticalClass, Session } from '../../src/domain/types';
import { CLASS_SEEDS, STUDENTS, uidOf } from './seedPeople';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WIB_OFFSET_MS = 7 * HOUR_MS;
const FINE_AMOUNT = 10_000;
const SESSION_HOURS = 2;
/** Batas keputusan izin: 24 jam setelah sesi selesai (proses bisnis). */
const LEAVE_DECISION_WINDOW_MS = DAY_MS;

/** Jam mulai tetap tiap kelas (WIB) untuk sesi lampau dan mendatang. */
const CLASS_START_HOUR: Record<string, number> = {
  'class-sd-e2': 8,
  'class-sd-b1': 13,
  'class-sd-c1': 15,
};

export type ScheduleSeed = {
  patterns: Record<string, unknown>[];
  sessions: Session[];
  attendance: AttendanceRecord[];
  leaves: LeaveRequest[];
  fines: Fine[];
  payments: Record<string, unknown>[];
  placements: Record<string, unknown>[];
};

const iso = (ms: number) => new Date(ms).toISOString();

export function buildSchedule(
  nowMs: number,
  classes: PracticalClass[],
  labNames: Record<string, string>,
): ScheduleSeed {
  const aslabUid = classes[0].createdBy;
  const seededAt = iso(nowMs);
  // Hari ini menurut WIB, lalu jam dinding WIB → epoch.
  const today = new Date(nowMs + WIB_OFFSET_MS);
  const wib = (dayOffset: number, hour: number, minute = 0) =>
    Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + dayOffset, hour, minute) -
    WIB_OFFSET_MS;
  // Patokan sesi langsung uji: dibulatkan ke 5 menit agar jam terbaca rapi.
  const liveBase = Math.floor(nowMs / (5 * MINUTE_MS)) * 5 * MINUTE_MS;

  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const seed: ScheduleSeed = { patterns: [], sessions: [], attendance: [], leaves: [], fines: [], payments: [], placements: [] };

  type SessionPlan = {
    classId: string;
    meeting: number;
    startMs: number;
    status: Session['status'];
    openedAtMs?: number;
    extra?: Partial<Session>;
  };

  const addSession = (plan: SessionPlan): Session => {
    const cls = classById.get(plan.classId)!;
    const endMs = plan.startMs + SESSION_HOURS * HOUR_MS;
    const opened = plan.openedAtMs ?? (plan.status === 'closed' ? plan.startMs - 5 * MINUTE_MS : undefined);
    const session = {
      id: `${cls.id}-p${plan.meeting}`,
      classId: cls.id,
      courseCode: cls.courseCode,
      courseName: cls.courseName,
      groupName: cls.groupName,
      participantIds: cls.participantIds,
      assistantIds: cls.assistantIds,
      labId: cls.labId,
      lab: labNames[cls.labId ?? ''],
      startsAt: iso(plan.startMs),
      endsAt: iso(endMs),
      startsAtMs: plan.startMs,
      endsAtMs: endMs,
      status: plan.status,
      openedAt: opened === undefined ? null : iso(opened),
      closedAt: plan.status === 'closed' ? iso(endMs) : null,
      toleranceMinutes: cls.toleranceMinutes,
      createdBy: aslabUid,
      createdAt: iso(wib(-21, 9)),
      patternId: `pattern-${cls.id}`,
      meetingNumber: plan.meeting,
      ...plan.extra,
    } as Session;
    seed.sessions.push(session);
    return session;
  };

  const student = (handle: string) => STUDENTS[handle];

  /** Absen QR; terlambat bila lewat batas tepat waktu (asumsi 26). */
  const checkIn = (session: Session, handle: string, atMs: number, manualReason?: string) => {
    const person = student(handle);
    const studentId = uidOf.student(handle);
    const opened = session.openedAt ? Date.parse(session.openedAt) : session.startsAtMs!;
    const deadline = Math.max(session.startsAtMs!, opened) + (session.toleranceMinutes ?? 0) * MINUTE_MS;
    const minutesLate = Math.max(0, Math.ceil((atMs - deadline) / MINUTE_MS));
    const record: AttendanceRecord & Record<string, unknown> = {
      id: `${session.id}_${studentId}`,
      sessionId: session.id,
      classId: session.classId,
      studentId,
      studentName: person.name,
      studentNim: person.nim,
      checkedInAt: iso(atMs),
      punctuality: minutesLate > 0 ? 'late' : 'ontime',
      minutesLate,
      ...(manualReason
        ? { manual: true, manualReason }
        : {
            deviceLocation: { latitude: -7.04875, longitude: 110.43918, accuracyMeters: 12 },
            distanceMeters: 8,
          }),
    };
    seed.attendance.push(record);
    return record;
  };

  /** Denda keterlambatan, bentuknya sama dengan `fineFor` di worker. */
  const fineFor = (session: Session, record: AttendanceRecord, patch: Partial<Fine> = {}) => {
    const fine: Fine = {
      id: `fine_${session.id}_${record.studentId}`,
      studentId: record.studentId,
      studentName: record.studentName,
      sessionId: session.id,
      attendanceId: record.id,
      classId: session.classId,
      courseName: session.courseName,
      groupName: session.groupName,
      labId: session.labId,
      amount: FINE_AMOUNT,
      status: 'unpaid',
      createdAt: record.checkedInAt,
      waivedAt: null,
      waiveReason: null,
      paidAt: null,
      paymentOrderId: null,
      ...patch,
    };
    seed.fines.push(fine);
    return fine;
  };

  const payment = (fine: Fine, status: 'success' | 'failed', atMs: number) => {
    const at = iso(atMs);
    seed.payments.push({
      id: `fine_${fine.id}_${atMs}`,
      fineId: fine.id,
      studentId: fine.studentId,
      sessionId: fine.sessionId,
      amount: fine.amount,
      status,
      createdAt: iso(atMs - 3 * MINUTE_MS),
      updatedAt: at,
      paidAt: status === 'success' ? at : null,
      snapRedirectUrl: null,
      midtransTransactionId: `seed-${atMs}`,
      paymentType: status === 'success' ? 'qris' : 'bank_transfer',
      failureReason: status === 'failed' ? 'expire' : null,
    });
  };

  const leave = (
    session: Session,
    handle: string,
    reason: string,
    status: LeaveRequest['status'],
    review?: { by: string; note: string; atMs: number },
  ) => {
    const person = student(handle);
    const createdMs = session.startsAtMs! - 20 * HOUR_MS;
    seed.leaves.push({
      id: `leave-${session.id}-${handle}`,
      sessionId: session.id,
      classId: session.classId!,
      courseName: session.courseName,
      groupName: session.groupName,
      sessionStartsAt: session.startsAt,
      studentId: uidOf.student(handle),
      studentName: person.name,
      studentNim: person.nim,
      reason,
      aiPrediction: { category: 'sakit', confidence: 0.87, status: 'classified' },
      status,
      decisionNote: review?.note ?? null,
      reviewedBy: review?.by ?? null,
      reviewedAt: review ? iso(review.atMs) : null,
      createdAt: iso(Math.min(createdMs, nowMs)),
      ...(status === 'expired' ? { expiredAt: iso(session.endsAtMs! + LEAVE_DECISION_WINDOW_MS) } : {}),
    } as LeaveRequest);
  };

  const at = (session: Session, minutesAfterStart: number) => session.startsAtMs! + minutesAfterStart * MINUTE_MS;

  // ---- E2 · pagi, toleransi 15 menit ----
  const izzat = uidOf.asprak('izzat');
  const e2p1 = addSession({ classId: 'class-sd-e2', meeting: 1, startMs: wib(-14, 8), status: 'closed' });
  checkIn(e2p1, 'ummu', at(e2p1, 3));
  const anisLate = checkIn(e2p1, 'anis', at(e2p1, 22));
  const anisFine = fineFor(e2p1, anisLate, { status: 'paid', paidAt: iso(wib(-13, 19)) });
  payment(anisFine, 'success', wib(-13, 19));
  checkIn(e2p1, 'athallah', at(e2p1, 10), 'HP mati, kehadiran dicatat Asprak di kelas');
  checkIn(e2p1, 'adjie', at(e2p1, 5));
  // bagus: tidak hadir tanpa izin pada pertemuan 1.

  const e2p2 = addSession({ classId: 'class-sd-e2', meeting: 2, startMs: wib(-7, 8), status: 'closed' });
  const ummuLate = checkIn(e2p2, 'ummu', at(e2p2, 31));
  fineFor(e2p2, ummuLate);
  checkIn(e2p2, 'anis', at(e2p2, 1));
  leave(e2p2, 'athallah', 'Demam tinggi sejak semalam, surat dokter terlampir', 'approved', {
    by: izzat,
    note: 'Semoga lekas sembuh',
    atMs: at(e2p2, -60),
  });
  const bagusLate = checkIn(e2p2, 'bagus', at(e2p2, 25));
  fineFor(e2p2, bagusLate, {
    status: 'waived',
    waivedAt: iso(at(e2p2, 150)),
    waiveReason: 'Jalan ke kampus banjir, ada foto bukti',
  });
  leave(e2p2, 'adjie', 'Ada acara keluarga', 'rejected', {
    by: izzat,
    note: 'Acara keluarga tidak termasuk alasan izin praktikum',
    atMs: at(e2p2, -90),
  });

  // Hari ini, 3 jam dari seed: dipakai uji ubah jadwal dan batalkan sesi.
  const e2p3 = addSession({ classId: 'class-sd-e2', meeting: 3, startMs: liveBase + 3 * HOUR_MS, status: 'scheduled' });
  leave(e2p3, 'bagus', 'Kontrol ke dokter gigi siang ini', 'pending');
  addSession({ classId: 'class-sd-e2', meeting: 4, startMs: wib(7, 8), status: 'scheduled' });

  // ---- B1 · siang, toleransi 10 menit ----
  const dzaki = uidOf.asprak('dzaki');
  const b1p1 = addSession({ classId: 'class-sd-b1', meeting: 1, startMs: wib(-9, 13), status: 'closed' });
  checkIn(b1p1, 'sheren', at(b1p1, 2));
  const alfianLate = checkIn(b1p1, 'alfian', at(b1p1, 18));
  fineFor(b1p1, alfianLate);
  leave(b1p1, 'rifa', 'Bangun kesiangan', 'rejected', {
    by: dzaki,
    note: 'Alasan tidak dapat diterima',
    atMs: at(b1p1, 30),
  });
  checkIn(b1p1, 'zaki', at(b1p1, 8));
  checkIn(b1p1, 'ryan', at(b1p1, 4));

  // Tidak pernah dibuka: worker menandainya terlewat; dipakai uji sesi pengganti.
  const b1p2 = addSession({
    classId: 'class-sd-b1',
    meeting: 2,
    startMs: wib(-2, 13),
    status: 'missed',
    extra: { missedAt: iso(wib(-2, 15)) } as Partial<Session>,
  });
  leave(b1p2, 'zaki', 'Mengikuti lomba programming mewakili fakultas', 'expired');

  // 15 menit dari seed: Asprak Dzaki membuka sesi lalu Praktikan absen QR.
  const b1p3 = addSession({ classId: 'class-sd-b1', meeting: 3, startMs: liveBase + 15 * MINUTE_MS, status: 'scheduled' });
  leave(b1p3, 'ryan', 'Sakit perut, sedang di klinik kampus', 'pending');
  addSession({ classId: 'class-sd-b1', meeting: 4, startMs: wib(5, 13), status: 'scheduled' });

  // ---- C1 · sore, toleransi 0 menit ----
  const c1p1 = addSession({ classId: 'class-sd-c1', meeting: 1, startMs: wib(-6, 15), status: 'closed' });
  checkIn(c1p1, 'nadia', at(c1p1, 0));
  const mutiaraLate = checkIn(c1p1, 'mutiara', at(c1p1, 12));
  const mutiaraFine = fineFor(c1p1, mutiaraLate);
  payment(mutiaraFine, 'failed', wib(-5, 20));
  // zulfa: tidak hadir tanpa izin.
  checkIn(c1p1, 'andhika', at(c1p1, -2));
  const joshuaLate = checkIn(c1p1, 'joshua', at(c1p1, 6));
  const joshuaFine = fineFor(c1p1, joshuaLate, { status: 'paid', paidAt: iso(wib(-4, 10)) });
  payment(joshuaFine, 'success', wib(-4, 10));

  // Sudah terbuka sejak 10 menit sebelum seed: absen sekarang pasti terlambat.
  const c1p2 = addSession({
    classId: 'class-sd-c1',
    meeting: 2,
    startMs: liveBase - 10 * MINUTE_MS,
    status: 'open',
    openedAtMs: liveBase - 10 * MINUTE_MS,
  });
  checkIn(c1p2, 'nadia', at(c1p2, 0));

  addSession({
    classId: 'class-sd-c1',
    meeting: 3,
    startMs: wib(1, 15),
    status: 'cancelled',
    extra: { cancelledAt: seededAt, cancelReason: 'Asprak mengikuti lomba di luar kota' },
  });
  addSession({ classId: 'class-sd-c1', meeting: 4, startMs: wib(8, 15), status: 'scheduled' });

  // ---- Pola mingguan & penempatan menunggu ----
  for (const cls of CLASS_SEEDS) {
    const startHour = CLASS_START_HOUR[cls.id];
    const first = seed.sessions.find((session) => session.classId === cls.id)!;
    seed.patterns.push({
      id: `pattern-${cls.id}`,
      classId: cls.id,
      labId: cls.labId,
      firstDate: new Date(first.startsAtMs! + WIB_OFFSET_MS).toISOString().slice(0, 10),
      startHour,
      endHour: startHour + SESSION_HOURS,
      meetingCount: 4,
      createdBy: aslabUid,
      createdAt: iso(wib(-21, 9)),
    });
  }
  seed.placements.push({
    id: 'class-sd-e2__24060125130069',
    classId: 'class-sd-e2',
    identifier: '24060125130069',
    kind: 'nim',
    createdBy: aslabUid,
    createdAt: seededAt,
  });

  return seed;
}
