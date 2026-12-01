import { useRef, useState } from 'react';
import type { StudentLeaveViewModel } from '../../domain/types';
import { classifyLeaveReason } from '../../../ai/leaveClassifier';
import {
  leaveFailure,
  LeaveError,
  validateReason,
} from '../../services/firestore/leaveService';
import { useLeaveDependencies } from './LeaveProvider';
import { useLeaveRequests } from './useLeaveRequests';

export function useStudentLeaveViewModel(): StudentLeaveViewModel {
  const { user, service } = useLeaveDependencies();
  const { setError, ...state } = useLeaveRequests('student');
  const busy = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  return {
    ...state,
    submitting,
    cancellingId,
    async cancelLeaveRequest(leave) {
      if (busy.current)
        return leaveFailure(
          new LeaveError('invalid_status', 'Permintaan sedang diproses.'),
        );
      busy.current = true;
      setCancellingId(leave.id);
      setError(null);
      try {
        await service.cancel(user, leave);
        return { ok: true };
      } catch (cause) {
        const result = leaveFailure(cause);
        setError(result.message);
        return result;
      } finally {
        busy.current = false;
        setCancellingId(null);
      }
    },
    getLeaveForSession: (id) =>
      state.leaveRequests.find(
        (item) => item.sessionId === id && item.status !== 'rejected',
      ) ?? state.leaveRequests.find((item) => item.sessionId === id),
    previewAiClassification: (reason) =>
      classifyLeaveReason(validateReason(reason)),
    async submitLeaveRequest({ session, reason }) {
      if (busy.current)
        return leaveFailure(
          new LeaveError(
            'duplicate_leave_request',
            'Pengajuan sedang dikirim.',
          ),
        );
      busy.current = true;
      setSubmitting(true);
      setError(null);
      try {
        return {
          ok: true,
          data: await service.submit(user, session.id, reason),
        };
      } catch (cause) {
        const result = leaveFailure(cause);
        setError(result.message);
        return result;
      } finally {
        busy.current = false;
        setSubmitting(false);
      }
    },
  };
}
