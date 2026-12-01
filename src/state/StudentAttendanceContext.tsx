import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from 'react';

import {
  AttendanceRecord,
  PracticalClass,
  Session,
  StudentAttendanceViewModel,
} from '../domain/types';
import {
  subscribeStudentAttendance,
  subscribeStudentClasses,
  subscribeStudentSessions,
} from '../services/firestore/studentService';
import { logServiceError } from '../services/firestore/serviceLog';
import { useAuth } from './AuthContext';

type StudentAction =
  | { type: 'SET_CLASSES'; classes: PracticalClass[] }
  | { type: 'SET_SESSIONS'; sessions: Session[] }
  | { type: 'SET_ATTENDANCE'; records: AttendanceRecord[] }
  | { type: 'SET_LOADING'; loading: boolean }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'RESET' };

interface StudentAttendanceState {
  classes: PracticalClass[];
  sessions: Session[];
  attendanceHistory: AttendanceRecord[];
  loading: boolean;
  error: string | null;
}

const initialState: StudentAttendanceState = {
  classes: [],
  sessions: [],
  attendanceHistory: [],
  loading: true,
  error: null,
};

function studentReducer(
  state: StudentAttendanceState,
  action: StudentAction,
): StudentAttendanceState {
  switch (action.type) {
    case 'SET_CLASSES':
      return { ...state, classes: action.classes };
    case 'SET_SESSIONS':
      return { ...state, sessions: action.sessions };
    case 'SET_ATTENDANCE':
      return { ...state, attendanceHistory: action.records };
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

const StudentAttendanceContext = createContext<
  StudentAttendanceViewModel | undefined
>(undefined);

export function StudentAttendanceProvider({
  children,
  enabled,
}: {
  children: ReactNode;
  enabled: boolean;
}) {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(studentReducer, initialState);
  const [retryCounter, setRetryCounter] = useState(0);

  useEffect(() => {
    const uid = user?.uid;
    if (!enabled || !uid) {
      dispatch({ type: 'RESET' });
      return;
    }

    dispatch({ type: 'SET_LOADING', loading: true });
    dispatch({ type: 'SET_ERROR', error: null });

    let sessionsReady = false;
    let attendanceReady = false;

    const markReady = () => {
      if (sessionsReady && attendanceReady) {
        dispatch({ type: 'SET_LOADING', loading: false });
      }
    };

    const sessionsUnsubscribe = subscribeStudentSessions(
      uid,
      (sessions) => {
        dispatch({ type: 'SET_SESSIONS', sessions });
        sessionsReady = true;
        markReady();
      },
      (msg) => {
        logServiceError({
          service: 'StudentAttendanceContext',
          operation: 'subscribeStudentSessions',
          uid,
          error: msg,
        });
        dispatch({
          type: 'SET_ERROR',
          error: 'Gagal memuat jadwal. Periksa koneksi lalu coba lagi.',
        });
        dispatch({ type: 'SET_LOADING', loading: false });
      },
    );

    const attendanceUnsubscribe = subscribeStudentAttendance(
      uid,
      (records) => {
        dispatch({ type: 'SET_ATTENDANCE', records });
        attendanceReady = true;
        markReady();
      },
      (msg) => {
        logServiceError({
          service: 'StudentAttendanceContext',
          operation: 'subscribeStudentAttendance',
          uid,
          error: msg,
        });
        dispatch({
          type: 'SET_ERROR',
          error:
            'Gagal memuat riwayat presensi. Periksa koneksi lalu coba lagi.',
        });
        dispatch({ type: 'SET_LOADING', loading: false });
      },
    );

    const classesUnsubscribe = subscribeStudentClasses(
      uid,
      (classes) => dispatch({ type: 'SET_CLASSES', classes }),
      (msg) => {
        logServiceError({
          service: 'StudentAttendanceContext',
          operation: 'subscribeStudentClasses',
          uid,
          error: msg,
        });
        dispatch({
          type: 'SET_ERROR',
          error: 'Gagal memuat kelas. Periksa koneksi lalu coba lagi.',
        });
      },
    );

    return () => {
      sessionsUnsubscribe();
      attendanceUnsubscribe();
      classesUnsubscribe();
    };
  }, [enabled, user?.uid, retryCounter]);

  // O(1) lookups; rebuilt only when the snapshot data changes.
  const sessionsById = useMemo(
    () => new Map(state.sessions.map((s) => [s.id, s])),
    [state.sessions],
  );
  const attendanceBySession = useMemo(() => {
    const map = new Map<string, AttendanceRecord>();
    // History is ordered newest first; keep the first record per session,
    // matching the previous `find` semantics.
    for (const record of state.attendanceHistory) {
      if (!map.has(record.sessionId)) map.set(record.sessionId, record);
    }
    return map;
  }, [state.attendanceHistory]);

  const getSessionById = useCallback(
    (sessionId: string) => sessionsById.get(sessionId),
    [sessionsById],
  );

  const getAttendanceForSession = useCallback(
    (sessionId: string) => attendanceBySession.get(sessionId),
    [attendanceBySession],
  );

  const reportError = useCallback((message: string | null) => {
    dispatch({ type: 'SET_ERROR', error: message });
  }, []);

  const retry = useCallback(() => {
    if (enabled) setRetryCounter((c) => c + 1);
  }, [enabled]);

  // A stable value keeps every consumer from re-rendering when the provider
  // re-renders without a data change.
  const viewModel = useMemo<StudentAttendanceViewModel>(
    () => ({
      classes: state.classes,
      sessions: state.sessions,
      currentStudent: enabled ? user : null,
      attendanceHistory: state.attendanceHistory,
      loading: state.loading,
      error: state.error,
      getSessionById,
      getAttendanceForSession,
      reportError,
      retry,
    }),
    [
      state,
      enabled,
      user,
      getSessionById,
      getAttendanceForSession,
      reportError,
      retry,
    ],
  );

  return (
    <StudentAttendanceContext.Provider value={viewModel}>
      {children}
    </StudentAttendanceContext.Provider>
  );
}

export function useStudentAttendanceViewModel(): StudentAttendanceViewModel {
  const context = useContext(StudentAttendanceContext);

  if (!context) {
    throw new Error(
      'useStudentAttendanceViewModel must be used within a StudentAttendanceProvider',
    );
  }

  return context;
}
