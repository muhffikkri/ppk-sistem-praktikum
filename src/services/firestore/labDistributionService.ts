import type { AsyncActionResult } from '../../domain/types';
import { callServerAction } from '../sessionServer/serverAction';
import { logServiceError } from './serviceLog';

type AssignmentRequest =
  | { action: 'participant' | 'assistant'; identifier: string; labId: string }
  | { action: 'move'; identifier: string; labId: string; fromLabId: string };

type AssignmentResult = { uid: string; labId: string };

export async function changeLabAssignment(
  request: AssignmentRequest,
): Promise<AsyncActionResult<AssignmentResult>> {
  try {
    const data = await callServerAction<AssignmentResult>(
      '/changeLabAssignment',
      request,
    );
    return { ok: true, data };
  } catch (error) {
    logServiceError({
      service: 'labDistributionService',
      operation: `changeLabAssignment:${request.action}`,
      scope: request.labId,
      error,
    });
    const serverError = (error ?? {}) as { reason?: unknown };
    return {
      ok: false,
      reason:
        typeof serverError.reason === 'string' && serverError.reason
          ? serverError.reason
          : 'assignment_failed',
      message: error instanceof Error ? error.message : 'Penempatan gagal.',
    };
  }
}
