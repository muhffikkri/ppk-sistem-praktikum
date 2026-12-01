import { isLeaveDecisionOpen } from './leaveRules';
import type { SessionRosterEntry } from './sessionRecapRules';
import type { Session } from './types';

export type RosterAction = 'checkIn' | 'correct' | 'cancel' | 'leave';

export const ROSTER_ACTION_LABEL: Record<RosterAction, string> = {
  checkIn: 'Absen manual',
  correct: 'Koreksi status',
  cancel: 'Batalkan absen',
  leave: 'Izin manual',
};

/** Absen manual, koreksi, dan batal hanya selama sesi dibuka (asumsi 29–30). */
function isSessionRunning(session: Session, nowMs: number): boolean {
  const ends = session.endsAtMs ?? Date.parse(session.endsAt);
  return session.status === 'open' && nowMs <= ends;
}

/** Aksi Asprak yang tersedia untuk satu baris roster, sesuai proses bisnis. */
export function rosterActionsFor(
  entry: SessionRosterEntry,
  session: Session,
  nowMs: number = Date.now(),
): RosterAction[] {
  if (session.status === 'cancelled' || session.status === 'missed') return [];
  const running = isSessionRunning(session, nowMs);
  if (entry.status === 'present') return running ? ['correct', 'cancel'] : [];
  if (entry.status === 'excused') return [];
  const actions: RosterAction[] = running ? ['checkIn'] : [];
  const leaveOpen =
    entry.leaveStatus === undefined || entry.leaveStatus === 'pending';
  if (leaveOpen && isLeaveDecisionOpen(session, nowMs)) actions.push('leave');
  return actions;
}
