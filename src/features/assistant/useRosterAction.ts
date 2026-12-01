import { useState } from 'react';

import type { RosterAction } from '../../domain/rosterActionRules';
import type { SessionRosterEntry } from '../../domain/sessionRecapRules';
import type { AsyncActionResult } from '../../domain/types';
import {
  cancelAttendance,
  correctAttendance,
  createManualLeave,
  manualCheckIn,
} from '../../services/sessionServer/attendanceActions';

export type RosterActionState = {
  submitting: boolean;
  error: string | null;
  run: (
    action: RosterAction,
    entry: SessionRosterEntry,
    reason: string,
  ) => Promise<boolean>;
  clearError: () => void;
};

/** Kirim satu aksi presensi Asprak ke worker; listener roster memuat hasilnya. */
export function useRosterAction(sessionId: string): RosterActionState {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(
    action: RosterAction,
    entry: SessionRosterEntry,
    reason: string,
  ): Promise<AsyncActionResult> {
    const input = { sessionId, studentId: entry.studentId, reason };
    if (action === 'checkIn') return manualCheckIn(input);
    if (action === 'cancel') return cancelAttendance(input);
    if (action === 'leave') return createManualLeave(input);
    return correctAttendance({
      ...input,
      punctuality: entry.punctuality === 'late' ? 'ontime' : 'late',
    });
  }

  return {
    submitting,
    error,
    clearError: () => setError(null),
    async run(action, entry, reason) {
      if (submitting) return false;
      setSubmitting(true);
      setError(null);
      const result = await send(action, entry, reason.trim());
      setSubmitting(false);
      if (!result.ok) setError(result.message);
      return result.ok;
    },
  };
}
