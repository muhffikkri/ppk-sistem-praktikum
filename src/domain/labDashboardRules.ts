/**
 * labDashboardRules.ts — Agregasi dashboard Aslab (SRS-4.12, SRS-4.13).
 *
 * Fungsi murni tanpa Firebase: menerima lab, kelas, dan sesi dalam cakupan
 * mata kuliah Aslab, lalu menghasilkan ringkasan per periode. Rentang periode
 * memakai zona waktu perangkat, sama dengan filter rekap presensi.
 */

import type { Lab } from './geoTypes';
import { sessionsOverlap } from './labSlotRules';
import { isSessionLive } from './sessionRules';
import type { PracticalClass, Session } from './types';

export type DashboardPeriod = 'all' | 'day' | 'week' | 'month';

/** Rentang setengah terbuka `[start, end)`. */
export type PeriodRange = { start: Date; end: Date };

export type LabActivityStatus = 'live' | 'scheduled' | 'idle' | 'inactive';

export type LabDashboardRow = {
  lab: Lab;
  status: LabActivityStatus;
  /** Sesi terbuka di lab ini, bila ada. */
  current: Session | null;
  /** Sesi terjadwal terdekat yang belum berakhir. */
  next: Session | null;
  /** Sesi tidak dibatalkan pada periode terpilih. */
  periodSessionCount: number;
};

export type LabDashboardAttentionKey =
  | 'class_without_asprak'
  | 'class_without_participant'
  | 'class_without_lab'
  | 'session_without_lab'
  | 'expired_open'
  | 'missed'
  | 'overlap';

export type LabDashboardAttention = {
  key: LabDashboardAttentionKey;
  label: string;
  count: number;
  /** Sesi yang dibuka saat entri diketuk; kosong berarti ke daftar kelas. */ sessionId?: string;
};

export type LabDashboardSummary = {
  labCount: number;
  activeLabCount: number;
  /** Praktikan unik di seluruh kelas dalam cakupan. */
  participantCount: number;
  /** Asprak unik dari kelas dan sesi dalam cakupan. */
  assistantCount: number;
  /** Lab aktif yang sudah memiliki minimal satu asprak penanggung jawab. */
  assignedLabCount: number;
  /** Sesi tidak dibatalkan yang dimulai pada periode terpilih. */
  periodSessionCount: number;
  /** Praktikan unik yang terdaftar di sesi periode terpilih. */
  periodParticipantCount: number;
  /** Anomali distribusi/jadwal yang perlu ditindaklanjuti Aslab. */
  attention: LabDashboardAttention[];
  labs: LabDashboardRow[];
  live: Session[];
  upcoming: Session[];
  history: Session[];
};

export type LabDashboardInput = {
  labs: readonly Lab[];
  classes: readonly PracticalClass[];
  /** Sesi yang dimulai di dalam `range`. */
  periodSessions: readonly Session[];
  /** Sesi sejak awal hari ini untuk status langsung dan jadwal berikutnya. */
  currentSessions: readonly Session[];
  range: PeriodRange;
  now?: Date;
};

const LAB_STATUS_ORDER: Record<LabActivityStatus, number> = {
  live: 0,
  scheduled: 1,
  idle: 2,
  inactive: 3,
};

export function periodRange(
  period: DashboardPeriod,
  offset = 0,
  now: Date = new Date(),
): PeriodRange {
  if (period === 'all') {
    return {
      start: new Date(2000, 0, 1),
      end: new Date(2100, 0, 1),
    };
  }

  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();

  if (period === 'day') {
    return {
      start: new Date(y, m, d + offset),
      end: new Date(y, m, d + offset + 1),
    };
  }
  if (period === 'week') {
    // Minggu dimulai Senin, sama dengan `isCurrentWeek`.
    const monday = d - ((now.getDay() + 6) % 7) + offset * 7;
    return { start: new Date(y, m, monday), end: new Date(y, m, monday + 7) };
  }
  return {
    start: new Date(y, m + offset, 1),
    end: new Date(y, m + offset + 1, 1),
  };
}

export function isWithinRange(iso: string, range: PeriodRange): boolean {
  const time = Date.parse(iso);
  return time >= range.start.getTime() && time < range.end.getTime();
}

function byStartAsc(a: Session, b: Session): number {
  return Date.parse(a.startsAt) - Date.parse(b.startsAt);
}

function byStartDesc(a: Session, b: Session): number {
  return Date.parse(b.startsAt) - Date.parse(a.startsAt);
}

function isUpcoming(session: Session, nowMs: number): boolean {
  return session.status === 'scheduled' && Date.parse(session.endsAt) > nowMs;
}

/** Sesi yang sudah selesai: ditutup, dibatalkan, atau melewati jam akhir. */
function isFinished(session: Session, nowMs: number): boolean {
  if (session.status === 'closed' || session.status === 'cancelled')
    return true;
  if (session.status === 'open') return !isSessionLive(session, nowMs);
  return Date.parse(session.endsAt) <= nowMs;
}

export function mergeById(
  ...lists: readonly (readonly Session[])[]
): Session[] {
  const byId = new Map<string, Session>();
  for (const list of lists) {
    for (const session of list) byId.set(session.id, session);
  }
  return [...byId.values()];
}

function idsByLab(
  sessions: readonly Session[],
  classes: readonly PracticalClass[],
  pick: (
    session: Session | null,
    cls: PracticalClass | null,
  ) => readonly string[],
): Map<string, Set<string>> {
  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const byLab = new Map<string, Set<string>>();
  const add = (labId: string | undefined, ids: readonly string[]) => {
    if (!labId) return;
    const set = byLab.get(labId) ?? new Set<string>();
    for (const id of ids) if (id) set.add(id);
    byLab.set(labId, set);
  };

  for (const cls of classes) add(cls.labId, pick(null, cls));
  for (const session of sessions) {
    const cls = classById.get(session.classId ?? '') ?? null;
    add(session.labId ?? cls?.labId, pick(session, cls));
  }
  return byLab;
}

/** Sesi yang masih bisa digeser didahulukan, karena dari detailnya Aslab bisa memperbaikinya. */
function firstToFix(sessions: readonly Session[]): string | undefined {
  const sorted = [...sessions].sort(byStartAsc);
  return (sorted.find((s) => s.status === 'scheduled') ?? sorted[0])?.id;
}

/** Jumlah pasangan sesi yang bentrok, beserta sesi yang terlibat. */
function findOverlaps(sessions: readonly Session[]): {
  count: number;
  involved: Session[];
} {
  const involved = new Set<Session>();
  const byLab = new Map<string, Session[]>();
  for (const session of sessions) {
    if (session.status === 'cancelled' || !session.labId) continue;
    const list = byLab.get(session.labId) ?? [];
    list.push(session);
    byLab.set(session.labId, list);
  }

  let count = 0;
  for (const list of byLab.values()) {
    const sorted = [...list].sort(byStartAsc);
    for (let i = 0; i < sorted.length; i += 1) {
      const current = {
        labId: sorted[i].labId,
        startsAtMs: Date.parse(sorted[i].startsAt),
        endsAtMs: Date.parse(sorted[i].endsAt),
      };
      for (let j = i + 1; j < sorted.length; j += 1) {
        const nextStart = Date.parse(sorted[j].startsAt);
        if (nextStart >= current.endsAtMs) break;
        if (
          sessionsOverlap(current, {
            labId: sorted[j].labId,
            startsAtMs: nextStart,
            endsAtMs: Date.parse(sorted[j].endsAt),
          })
        ) {
          count += 1;
          involved.add(sorted[i]);
          involved.add(sorted[j]);
        }
      }
    }
  }
  return { count, involved: [...involved] };
}

function buildAttention({
  classes,
  sessionsWithoutLab,
  expiredOpen,
  missed,
  overlaps,
}: {
  classes: readonly PracticalClass[];
  sessionsWithoutLab: readonly Session[];
  /** Sesi yang masih dibuka setelah jam selesai. */
  expiredOpen: readonly Session[];
  /** Sesi terlewat tanpa pengganti, terlama lebih dulu. */
  missed: readonly Session[];
  overlaps: { count: number; involved: readonly Session[] };
}): LabDashboardAttention[] {
  const entries: LabDashboardAttention[] = [
    {
      key: 'class_without_asprak',
      label: 'Kelas tanpa Asprak',
      // assistantIds juga memuat Aslab pembuat kelas; yang dihitung hanya Asprak.
      count: classes.filter(
        (cls) => !cls.assistantIds.some((uid) => uid !== cls.createdBy),
      ).length,
    },
    {
      key: 'class_without_participant',
      label: 'Kelas tanpa praktikan',
      count: classes.filter((cls) => cls.participantIds.length === 0).length,
    },
    {
      key: 'class_without_lab',
      label: 'Kelas tanpa lab',
      count: classes.filter((cls) => !cls.labId).length,
    },
    {
      key: 'session_without_lab',
      label: 'Sesi tanpa lab',
      count: sessionsWithoutLab.length,
      sessionId: firstToFix(sessionsWithoutLab),
    },
    {
      key: 'expired_open',
      label: 'Sesi belum ditutup',
      count: expiredOpen.length,
      sessionId: firstToFix(expiredOpen),
    },
    {
      key: 'missed',
      label: 'Sesi terlewat, perlu pengganti',
      count: missed.length,
      sessionId: missed[0]?.id,
    },
    {
      key: 'overlap',
      label: 'Jadwal bentrok',
      count: overlaps.count,
      sessionId: firstToFix(overlaps.involved),
    },
  ];
  return entries.filter((entry) => entry.count > 0);
}

export function buildLabDashboard({
  labs,
  classes,
  periodSessions,
  currentSessions,
  range,
  now = new Date(),
}: LabDashboardInput): LabDashboardSummary {
  const nowMs = now.getTime();
  const sessions = mergeById(periodSessions, currentSessions);

  const participants = new Set<string>();
  for (const cls of classes) {
    for (const uid of cls.participantIds ?? []) participants.add(uid);
  }

  const inPeriod = sessions.filter((s) => isWithinRange(s.startsAt, range));
  const heldInPeriod = inPeriod.filter(
    (s) => s.status !== 'cancelled' && s.status !== 'missed',
  );
  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const periodParticipants = new Set<string>();
  for (const session of heldInPeriod) {
    const ids =
      session.participantIds ??
      classById.get(session.classId ?? '')?.participantIds ??
      [];
    for (const uid of ids) periodParticipants.add(uid);
  }

  const sessionsByLab = new Map<string, Session[]>();
  for (const session of sessions) {
    if (!session.labId) continue;
    const list = sessionsByLab.get(session.labId);
    if (list) list.push(session);
    else sessionsByLab.set(session.labId, [session]);
  }

  const rows = labs.map((lab): LabDashboardRow => {
    const labSessions = sessionsByLab.get(lab.id) ?? [];
    const current = labSessions.find((s) => isSessionLive(s, nowMs)) ?? null;
    const next =
      labSessions.filter((s) => isUpcoming(s, nowMs)).sort(byStartAsc)[0] ??
      null;
    const status: LabActivityStatus = !lab.isActive
      ? 'inactive'
      : current
        ? 'live'
        : next
          ? 'scheduled'
          : 'idle';
    const periodSessionCount = labSessions.filter(
      (s) => s.status !== 'cancelled' && isWithinRange(s.startsAt, range),
    ).length;
    return { lab, status, current, next, periodSessionCount };
  });

  rows.sort(
    (a, b) =>
      LAB_STATUS_ORDER[a.status] - LAB_STATUS_ORDER[b.status] ||
      a.lab.name.localeCompare(b.lab.name),
  );

  const assistantIds = new Set<string>();
  for (const cls of classes) {
    for (const uid of cls.assistantIds ?? []) assistantIds.add(uid);
  }
  for (const session of sessions) {
    for (const uid of session.assistantIds ?? []) assistantIds.add(uid);
  }

  const activeLabs = labs.filter((lab) => lab.isActive);
  const assistantsByLab = idsByLab(sessions, classes, (session, cls) => [
    ...(cls?.assistantIds ?? []),
    ...(session?.assistantIds ?? []),
  ]);
  const sessionsWithoutLab = sessions.filter(
    (session) =>
      session.status !== 'cancelled' &&
      !session.labId &&
      !classById.get(session.classId ?? '')?.labId,
  );
  const expiredOpen = sessions.filter(
    (session) => session.status === 'open' && !isSessionLive(session, nowMs),
  );

  return {
    labCount: labs.length,
    activeLabCount: activeLabs.length,
    participantCount: participants.size,
    assistantCount: assistantIds.size,
    assignedLabCount: activeLabs.filter(
      (lab) => assistantsByLab.get(lab.id)?.size,
    ).length,
    periodSessionCount: heldInPeriod.length,
    periodParticipantCount: periodParticipants.size,
    attention: buildAttention({
      classes,
      sessionsWithoutLab,
      expiredOpen,
      missed: sessions
        .filter((s) => s.status === 'missed' && !s.replacementSessionId)
        .sort(byStartAsc),
      overlaps: findOverlaps(sessions),
    }),
    labs: rows,
    live: sessions.filter((s) => isSessionLive(s, nowMs)).sort(byStartAsc),
    upcoming: sessions.filter((s) => isUpcoming(s, nowMs)).sort(byStartAsc),
    history: inPeriod.filter((s) => isFinished(s, nowMs)).sort(byStartDesc),
  };
}
