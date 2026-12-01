/** Kontrak hasil agregasi presensi Aslab dari worker notifikasi. */
import type { LeaveStatus } from './types';

export type AslabAttendanceCounts = {
  ontime: number;
  late: number;
  excused: number;
  absent: number;
  /** ontime + late */
  present: number;
};

export type AslabAttendanceSession = {
  id: string;
  labId: string | null;
  labName: string;
  building: string | null;
  courseName: string;
  groupName: string;
  startsAt: string;
  endsAt: string;
  status: string;
  assistantIds: string[];
  participantCount: number;
  ontime: number;
  late: number;
  excused: number;
  absent: number;
  attendeePreview: string[];
};

export type AslabAttendanceLab = {
  labId: string;
  labName: string;
  building: string | null;
  sessionCount: number;
  assistantIds: string[];
  studentPreview: string[];
  ontime: number;
  late: number;
  excused: number;
  absent: number;
  present: number;
  sessions: AslabAttendanceSession[];
};

export type AslabAttendanceTrend = AslabAttendanceCounts & { day: string };

export type AslabAttendanceAnalytics = {
  range: { start: string; end: string };
  totals: AslabAttendanceCounts & { sessions: number };
  trend: AslabAttendanceTrend[];
  labs: AslabAttendanceLab[];
};

export type AslabRosterEntry = {
  studentId: string;
  studentName: string;
  studentNim: string | null;
  status: 'present' | 'excused' | 'absent';
  checkedInAt: string | null;
  punctuality: 'ontime' | 'late' | null;
  minutesLate: number;
  leaveStatus: LeaveStatus | null;
  leaveReason: string | null;
};

export type AslabAttendanceRoster = {
  session: {
    id: string;
    courseName: string;
    groupName: string;
    lab: string;
    startsAt: string;
    endsAt: string;
    status: string;
  };
  entries: AslabRosterEntry[];
  summary: {
    total: number;
    presentCount: number;
    ontimeCount: number;
    lateCount: number;
    excusedCount: number;
    absentCount: number;
  };
};
