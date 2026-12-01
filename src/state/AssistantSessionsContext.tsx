import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  useState,
  useRef,
  useEffect,
  ReactNode,
} from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  createClass,
  updateClass,
  deleteClass,
  removeParticipant,
  cancelSession,
  openSession,
  closeSession,
  subscribeClasses,
  subscribeSessions,
  subscribeAttendanceForSession,
  subscribeAttendanceForSessionChunk,
} from '../services/firestore/assistantService';
import {
  chunkIds,
  MAX_RULE_ACCESS_IN_VALUES,
} from '../services/firestore/batching';
import { canHaveAttendance } from '../domain/sessionWindow';
import { db } from '../services/firebase';
import { logServiceError } from '../services/firestore/serviceLog';
import {
  PracticalClass,
  Session,
  UserProfile,
  AttendanceRecord,
  AsyncActionResult,
  ClassInput,
} from '../domain/types';
import {
  createReplacementSession,
  rescheduleSession,
  type MeetingInput,
} from '../services/sessionServer/scheduleActions';
import {
  placeStudents,
  type PlacementRequest,
  type PlacementResult,
} from '../services/sessionServer/enrollment';
import { useAuth } from './AuthContext';

const unauthenticated = (): {
  ok: false;
  reason: string;
  message: string;
} => ({
  ok: false,
  reason: 'unauthenticated',
  message: 'Silakan login ulang.',
});

// Shared empty result so sessions without attendance keep a stable reference.
const NO_RECORDS: AttendanceRecord[] = [];

/** Layar hanya butuh berhasil/gagal; data dari worker tidak dipakai. */
const toVoid = (result: AsyncActionResult<unknown>): AsyncActionResult =>
  result.ok ? { ok: true } : result;

const forbidden = (): {
  ok: false;
  reason: string;
  message: string;
} => ({
  ok: false,
  reason: 'forbidden',
  message: 'Aksi khusus asisten.',
});

// ============================================================
// AssistantSessionsViewModel — Firestore-backed (Sprint 2)
// ============================================================

export type AssistantSessionsViewModel = {
  sessions: Session[];
  getSessionById: (sessionId: string) => Session | undefined;
  getAttendanceForSession: (sessionId: string) => AttendanceRecord[];
  openSession: (sessionId: string) => Promise<AsyncActionResult>;
  closeSession: (sessionId: string) => Promise<AsyncActionResult>;
  rescheduleSession: (
    sessionId: string,
    meeting: MeetingInput,
  ) => Promise<AsyncActionResult>;
  createReplacementSession: (
    originalSessionId: string,
    meeting: MeetingInput,
  ) => Promise<AsyncActionResult>;
  cancelSession: (
    sessionId: string,
    reason: string,
  ) => Promise<AsyncActionResult>;
  placeStudents: (
    classId: string,
    request: PlacementRequest,
  ) => Promise<AsyncActionResult<PlacementResult>>;
  removeParticipant: (
    classId: string,
    studentUid: string,
  ) => Promise<AsyncActionResult>;
  getClassById: (classId: string) => PracticalClass | undefined;
  classes: PracticalClass[];
  studentsDirectory: UserProfile[];
  loading: boolean;
  error: string | null;
  retry: () => void;
  subscribeAttendanceForSession: (
    sessionId: string,
    onData: (records: AttendanceRecord[]) => void,
    onError: (msg: string) => void,
  ) => () => void;
  createClass: (input: ClassInput) => Promise<AsyncActionResult<string>>;
  updateClass: (
    classId: string,
    input: ClassInput,
  ) => Promise<AsyncActionResult>;
  deleteClass: (classId: string) => Promise<AsyncActionResult>;
};

// ============================================================
// Reducer Actions
// ============================================================

type AssistantAction =
  | { type: 'SET_CLASSES'; classes: PracticalClass[] }
  | { type: 'SET_SESSIONS'; sessions: Session[] }
  | { type: 'SET_STUDENTS'; students: UserProfile[] }
  | {
      type: 'SET_ATTENDANCE_BULK';
      bySession: Record<string, AttendanceRecord[]>;
    }
  | { type: 'SET_LOADING'; loading: boolean }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'RESET' };

// ============================================================
// State
// ============================================================

interface AssistantSessionsState {
  sessions: Session[];
  classes: PracticalClass[];
  studentsDirectory: UserProfile[];
  attendanceBySession: Record<string, AttendanceRecord[]>;
  loading: boolean;
  error: string | null;
}

// ============================================================
// Initial State
// ============================================================

const initialState: AssistantSessionsState = {
  sessions: [],
  classes: [],
  studentsDirectory: [],
  attendanceBySession: {},
  loading: true,
  error: null,
};

// ============================================================
// Reducer
// ============================================================

function assistantReducer(
  state: AssistantSessionsState,
  action: AssistantAction,
): AssistantSessionsState {
  switch (action.type) {
    case 'SET_CLASSES':
      return { ...state, classes: action.classes };
    case 'SET_SESSIONS':
      return { ...state, sessions: action.sessions };
    case 'SET_STUDENTS':
      return { ...state, studentsDirectory: action.students };
    case 'SET_ATTENDANCE_BULK':
      return {
        ...state,
        attendanceBySession: {
          ...state.attendanceBySession,
          ...action.bySession,
        },
      };
    case 'SET_LOADING':
      return { ...state, loading: action.loading };
    case 'SET_ERROR':
      return { ...state, error: action.error };
    case 'RESET':
      return { ...initialState, loading: false };
    default:
      return state;
  }
}

// ============================================================
// Context
// ============================================================

const AssistantSessionsContext = createContext<
  AssistantSessionsViewModel | undefined
>(undefined);

export const AssistantSessionsProvider = ({
  children,
  enabled,
}: {
  children: ReactNode;
  enabled: boolean;
}) => {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(assistantReducer, initialState);
  const [retryCounter, setRetryCounter] = useState(0);
  const attendanceUnsubsRef = useRef<Map<string, () => void>>(new Map());
  const studentsCacheRef = useRef<Map<string, UserProfile>>(new Map());
  const lastUidRef = useRef<string | undefined>(undefined);
  const classesReadyRef = useRef(false);
  const sessionsReadyRef = useRef(false);

  // Aslab mengelola semua kelas (proses bisnis asumsi 3); Asprak hanya kelasnya.
  const seesAllClasses = user?.role === 'lab_assistant';

  // Set up real-time listeners scoped to the signed-in assistant.
  useEffect(() => {
    // Profil praktikan dan state milik akun sebelumnya tidak boleh terbawa ke akun lain.
    if (lastUidRef.current !== user?.uid) {
      studentsCacheRef.current.clear();
      lastUidRef.current = user?.uid;
    }

    if (!enabled) {
      dispatch({ type: 'RESET' });
      return;
    }

    const uid = user?.uid;
    if (!uid) {
      dispatch({ type: 'RESET' });
      return;
    }

    classesReadyRef.current = false;
    sessionsReadyRef.current = false;
    // Reset sesi/kelas/presensi akun lama sebelum listener baru aktif agar tidak
    // memicu query attendance dengan sesi milik akun sebelumnya (permission-denied).
    dispatch({ type: 'RESET' });
    dispatch({ type: 'SET_LOADING', loading: true });

    const loadStudentsDirectory = async (classes: PracticalClass[]) => {
      const ids = new Set<string>();
      classes.forEach((c) =>
        (c.participantIds ?? []).forEach((id) => {
          if (typeof id === 'string' && id.trim()) ids.add(id.trim());
        }),
      );

      const missing = [...ids].filter(
        (id) => !studentsCacheRef.current.has(id),
      );

      try {
        await Promise.all(
          missing.map(async (studentUid) => {
            const snap = await getDoc(doc(db, 'users', studentUid));
            if (!snap.exists()) return;
            const raw = snap.data() as UserProfile;
            if (raw.role === 'student') {
              const profile: UserProfile = {
                ...raw,
                uid: raw.uid || snap.id,
              };
              studentsCacheRef.current.set(studentUid, profile);
            }
          }),
        );

        dispatch({
          type: 'SET_STUDENTS',
          students: [...studentsCacheRef.current.values()],
        });
      } catch (error) {
        logServiceError({
          service: 'AssistantSessionsContext',
          operation: 'loadStudentsDirectory',
          uid,
          error,
        });
        dispatch({
          type: 'SET_ERROR',
          error: 'Gagal memuat daftar praktikan.',
        });
      }
    };

    const markReady = (which: 'classes' | 'sessions') => {
      if (which === 'classes') classesReadyRef.current = true;
      else sessionsReadyRef.current = true;

      if (classesReadyRef.current && sessionsReadyRef.current) {
        dispatch({ type: 'SET_LOADING', loading: false });
      }
    };

    const classesUnsubscribe = subscribeClasses(
      uid,
      (classes) => {
        dispatch({ type: 'SET_CLASSES', classes });
        void loadStudentsDirectory(classes);
        markReady('classes');
      },
      (msg: string) => {
        dispatch({ type: 'SET_ERROR', error: msg });
        dispatch({ type: 'SET_LOADING', loading: false });
      },
      seesAllClasses,
    );

    const sessionsUnsubscribe = subscribeSessions(
      uid,
      (sessions) => {
        dispatch({ type: 'SET_SESSIONS', sessions });
        markReady('sessions');
      },
      (msg: string) => {
        dispatch({ type: 'SET_ERROR', error: msg });
        dispatch({ type: 'SET_LOADING', loading: false });
      },
    );

    return () => {
      classesUnsubscribe();
      sessionsUnsubscribe();
    };
  }, [enabled, user?.uid, seesAllClasses, retryCounter]);

  const sessionIds = user?.uid
    ? state.sessions
        .filter(
          (s) =>
            (s.assistantIds ?? []).includes(user.uid) &&
            canHaveAttendance(s.status),
        )
        .map((s) => s.id)
        .join(',')
    : '';

  // One attendance listener per rules-safe chunk instead of one per session.
  // Only chunks whose membership changed are resubscribed; each snapshot
  // updates its sessions in a single dispatch.
  useEffect(() => {
    const listeners = attendanceUnsubsRef.current;

    if (!enabled || !user?.uid) {
      listeners.forEach((unsubscribe) => unsubscribe());
      listeners.clear();
      return;
    }

    const chunks = chunkIds(
      sessionIds ? sessionIds.split(',') : [],
      MAX_RULE_ACCESS_IN_VALUES,
    );
    const wanted = new Set(chunks.map((chunk) => chunk.join(',')));

    listeners.forEach((unsubscribe, key) => {
      if (!wanted.has(key)) {
        unsubscribe();
        listeners.delete(key);
      }
    });

    chunks.forEach((chunk) => {
      const key = chunk.join(',');
      if (listeners.has(key)) return;
      listeners.set(
        key,
        subscribeAttendanceForSessionChunk(
          chunk,
          (bySession) => dispatch({ type: 'SET_ATTENDANCE_BULK', bySession }),
          (msg: string) => {
            // Lepas listener yang gagal agar retry() dapat menyambung ulang.
            listeners.delete(key);
            dispatch({ type: 'SET_ERROR', error: msg });
          },
        ),
      );
    });
  }, [enabled, user?.uid, sessionIds, retryCounter]);

  // Close every attendance listener on unmount/logout.
  useEffect(() => {
    const listeners = attendanceUnsubsRef.current;
    return () => {
      listeners.forEach((unsubscribe) => unsubscribe());
      listeners.clear();
    };
  }, []);

  // O(1) lookups; rebuilt only when the snapshot data changes.
  const sessionsById = useMemo(
    () => new Map(state.sessions.map((s) => [s.id, s])),
    [state.sessions],
  );
  const classesById = useMemo(
    () => new Map(state.classes.map((c) => [c.id, c])),
    [state.classes],
  );

  const getSessionById = useCallback(
    (sessionId: string) => sessionsById.get(sessionId),
    [sessionsById],
  );

  const { attendanceBySession } = state;
  const getAttendanceForSession = useCallback(
    (sessionId: string) => attendanceBySession[sessionId] ?? NO_RECORDS,
    [attendanceBySession],
  );

  const getClassById = useCallback(
    (classId: string) => classesById.get(classId),
    [classesById],
  );

  const uid = user?.uid;

  // Service-backed actions only change when the gate (role or account)
  // changes, not on every snapshot.
  const actions = useMemo(
    () => ({
      openSession: (sessionId: string) =>
        enabled ? openSession(sessionId) : Promise.resolve(forbidden()),
      closeSession: (sessionId: string) =>
        enabled ? closeSession(sessionId) : Promise.resolve(forbidden()),
      rescheduleSession: async (sessionId: string, meeting: MeetingInput) =>
        enabled
          ? toVoid(await rescheduleSession(sessionId, meeting))
          : forbidden(),
      createReplacementSession: async (
        originalSessionId: string,
        meeting: MeetingInput,
      ) =>
        enabled
          ? toVoid(await createReplacementSession(originalSessionId, meeting))
          : forbidden(),
      cancelSession: (sessionId: string, reason: string) =>
        enabled
          ? cancelSession(sessionId, reason)
          : Promise.resolve(forbidden()),
      placeStudents: (classId: string, request: PlacementRequest) =>
        enabled
          ? placeStudents(classId, request)
          : Promise.resolve(forbidden()),
      removeParticipant: (classId: string, studentUid: string) =>
        enabled
          ? removeParticipant(classId, studentUid)
          : Promise.resolve(forbidden()),
      subscribeAttendanceForSession: (
        sessionId: string,
        onData: (records: AttendanceRecord[]) => void,
        onError: (msg: string) => void,
      ) =>
        enabled
          ? subscribeAttendanceForSession(sessionId, onData, onError)
          : () => {},
      createClass: (input: ClassInput) =>
        !enabled
          ? Promise.resolve(forbidden())
          : uid
            ? createClass(uid, input)
            : Promise.resolve(unauthenticated()),
      updateClass: (classId: string, input: ClassInput) =>
        enabled ? updateClass(classId, input) : Promise.resolve(forbidden()),
      deleteClass: (classId: string) =>
        enabled ? deleteClass(classId) : Promise.resolve(forbidden()),
      retry: () => {
        if (enabled) setRetryCounter((c) => c + 1);
      },
    }),
    [enabled, uid],
  );

  // A stable value keeps every consumer from re-rendering when the provider
  // re-renders without a data change.
  const viewModel = useMemo<AssistantSessionsViewModel>(
    () => ({
      ...state,
      ...actions,
      getSessionById,
      getAttendanceForSession,
      getClassById,
    }),
    [state, actions, getSessionById, getAttendanceForSession, getClassById],
  );

  return (
    <AssistantSessionsContext.Provider value={viewModel}>
      {children}
    </AssistantSessionsContext.Provider>
  );
};

export function useAssistantSessionsViewModel(): AssistantSessionsViewModel {
  const context = useContext(AssistantSessionsContext);

  if (!context) {
    throw new Error(
      'useAssistantSessionsViewModel must be used within an AssistantSessionsProvider',
    );
  }

  return context;
}
