/**
 * aslabScheduleRules.ts — Ringkasan jadwal Aslab per lab (#85).
 *
 * Fungsi murni: menerima lab, kelas, dan sesi dalam cakupan Aslab lalu
 * mengelompokkannya menjadi blok lab yang mudah dipindai. Tidak ada Firebase
 * atau komponen React di sini.
 */

import type { Lab } from './geoTypes';
import { sessionsOverlap } from './labSlotRules';
import { periodRange, type PeriodRange } from './labDashboardRules';
import { isSessionLive } from './sessionRules';
import type { PracticalClass, Session } from './types';

export type AslabScheduleFilter = 'all' | 'today' | 'week' | 'month';

export type AslabScheduleGroup = {
  labId: string;
  labName: string;
  building: string | null;
  sessions: Session[];
  assistantCount: number;
  participantCount: number;
  overlapCount: number;
  state: 'live' | 'scheduled' | 'empty';
};

export type AslabScheduleSummary = {
  groups: AslabScheduleGroup[];
  sessionCount: number;
  overlapCount: number;
};

function rangeFor(filter: AslabScheduleFilter, now: Date): PeriodRange | null {
  if (filter === 'month') return periodRange('month', 0, now);
  if (filter === 'week') return periodRange('week', 0, now);
  if (filter === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { start, end };
  }
  return null;
}

function idsForLab(
  labId: string,
  sessions: readonly Session[],
  classes: readonly PracticalClass[],
  pick: (session: Session | null, cls: PracticalClass | null) => string[],
): number {
  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const ids = new Set<string>();
  for (const cls of classes) {
    if (cls.labId === labId) {
      for (const id of pick(null, cls)) if (id) ids.add(id);
    }
  }
  for (const session of sessions) {
    const cls = classById.get(session.classId ?? '') ?? null;
    if ((session.labId ?? cls?.labId) !== labId) continue;
    for (const id of pick(session, cls)) if (id) ids.add(id);
  }
  return ids.size;
}

function overlapCount(sessions: readonly Session[]): number {
  let count = 0;
  for (let i = 0; i < sessions.length; i += 1) {
    const current = {
      labId: sessions[i].labId,
      startsAtMs: Date.parse(sessions[i].startsAt),
      endsAtMs: Date.parse(sessions[i].endsAt),
    };
    for (let j = i + 1; j < sessions.length; j += 1) {
      const next = {
        labId: sessions[j].labId,
        startsAtMs: Date.parse(sessions[j].startsAt),
        endsAtMs: Date.parse(sessions[j].endsAt),
      };
      if (next.startsAtMs >= current.endsAtMs) break;
      if (sessionsOverlap(current, next)) count += 1;
    }
  }
  return count;
}

const STATE_ORDER: Record<AslabScheduleGroup['state'], number> = {
  live: 0,
  scheduled: 1,
  empty: 2,
};

/** Sesi berjalan dan akan datang, dikelompokkan per lab. */
export function buildAslabSchedule({
  labs,
  classes,
  sessions,
  now = new Date(),
  filter = 'all',
}: {
  labs: readonly Lab[];
  classes: readonly PracticalClass[];
  sessions: readonly Session[];
  now?: Date;
  filter?: AslabScheduleFilter;
}): AslabScheduleSummary {
  const nowMs = now.getTime();
  const range = rangeFor(filter, now);
  const relevant = sessions.filter((session) => {
    if (session.status === 'cancelled' || session.status === 'missed') {
      return false;
    }
    if (Date.parse(session.endsAt) < nowMs && session.status !== 'open') {
      return false;
    }
    if (!range) return true;
    const start = Date.parse(session.startsAt);
    return start >= range.start.getTime() && start < range.end.getTime();
  });

  const classById = new Map(classes.map((cls) => [cls.id, cls]));
  const labIdOf = (session: Session) =>
    session.labId ?? classById.get(session.classId ?? '')?.labId ?? '';
  const byLab = new Map<string, Session[]>();
  for (const session of relevant) {
    const labId = labIdOf(session);
    const list = byLab.get(labId) ?? [];
    list.push(session);
    byLab.set(labId, list);
  }

  const labIds = new Set<string>([
    ...labs.filter((lab) => lab.isActive).map((lab) => lab.id),
    ...byLab.keys(),
  ]);
  const groups = [...labIds].map((labId): AslabScheduleGroup => {
    const lab = labs.find((item) => item.id === labId) ?? null;
    const items = [...(byLab.get(labId) ?? [])].sort(
      (a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt),
    );
    const state = items.some((session) => isSessionLive(session, nowMs))
      ? 'live'
      : items.length > 0
        ? 'scheduled'
        : 'empty';
    return {
      labId,
      labName: lab?.name ?? 'Lab belum ditetapkan',
      building: lab?.building ?? null,
      sessions: items,
      assistantCount: idsForLab(labId, items, classes, (session, cls) => [
        ...(cls?.assistantIds ?? []),
        ...(session?.assistantIds ?? []),
      ]),
      participantCount: idsForLab(labId, items, classes, (session, cls) => [
        ...(cls?.participantIds ?? []),
        ...(session?.participantIds ?? []),
      ]),
      overlapCount: overlapCount(items),
      state,
    };
  });

  const firstStart = (group: AslabScheduleGroup) =>
    group.sessions[0]
      ? Date.parse(group.sessions[0].startsAt)
      : Number.MAX_SAFE_INTEGER;
  groups.sort(
    (a, b) =>
      STATE_ORDER[a.state] - STATE_ORDER[b.state] ||
      firstStart(a) - firstStart(b) ||
      a.labName.localeCompare(b.labName),
  );

  return {
    groups,
    sessionCount: relevant.length,
    overlapCount: groups.reduce((sum, group) => sum + group.overlapCount, 0),
  };
}
