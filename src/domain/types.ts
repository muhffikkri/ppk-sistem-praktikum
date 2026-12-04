/**
- Domain types — Sprint 1 (transisi) & Sprint 2 (Firebase + AI)
- Sesuai dengan spesifikasi docs/sprint-2-shared-contract.md
 */

export type UserRole = 'student' | 'assistant' | 'lab_assistant';

export type UserProfile = {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  nim?: string;
  /** Kelas kuliah, mis. "A"; dasar penempatan per angkatan oleh Aslab. */
  studentClass?: string;
  /** Angkatan (tahun masuk). */
  cohort?: number;
  managedCourseIds?: string[];
  createdAt: string; // ISO 8601 UTC
};

export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

export type PracticalClass = {
  id: string;
  courseCode: string;
  courseName: string;
  groupName: string;
  labId?: string;
  assistantIds: string[];
  participantIds: string[];
  /** Toleransi keterlambatan kelas, 0–30 menit; disalin ke sesi saat dibuka. */
  toleranceMinutes: number;
  createdBy: string;
  createdAt: string; // ISO 8601 UTC
  updatedAt: string; // ISO 8601 UTC
};

export type DemoRole = UserRole;

export type SessionStatus =
  | 'scheduled'
  | 'open'
  | 'closed'
  | 'cancelled'
  /** Tidak dibuka sampai jam selesai; boleh dibuatkan sesi pengganti. */
  | 'missed';

export type Session = {
  id: string;
  classId?: string;
  courseCode?: string;
  courseName: string;
  groupName: string;
  title?: string;
  /** Label lokasi lab untuk tampilan kalender & detail sesi. */
  lab?: string;
  /** ID dokumen `labs/{labId}`: acuan geofence presensi & peta (Sprint 3). */
  labId?: string;
  participantIds?: string[];
  assistantIds?: string[];
  startsAt: string; // ISO 8601 UTC
  endsAt: string; // ISO 8601 UTC
  /** Epoch ms untuk perbandingan jendela di Firestore rules. */
  startsAtMs?: number;
  endsAtMs?: number;
  status: SessionStatus;
  openedAt: string | null; // ISO 8601 UTC
  closedAt: string | null; // ISO 8601 UTC
  cancelledAt?: string | null; // ISO 8601 UTC
  createdBy?: string;
  createdAt?: string; // ISO 8601 UTC
  /** Durasi toleransi keterlambatan dalam menit (SRS-4.10, default 15 menit). */
  toleranceMinutes?: number;
  /** Pola mingguan asal dan nomor pertemuannya (asumsi 15). */
  patternId?: string;
  meetingNumber?: number;
  /** Sesi pengganti menunjuk sesi asal; sesi asal menunjuk penggantinya. */
  replacesSessionId?: string;
  replacementSessionId?: string;
  cancelReason?: string;
};

export type DemoStudent = {
  id: string;
  displayName: string;
};

export type PunctualityStatus = 'ontime' | 'late';

export type AttendanceRecord = {
  id: string; // "{sessionId}_{studentId}" pada Sprint 2
  sessionId: string;
  classId?: string;
  studentId: string;
  studentName: string;
  studentNim?: string;
  checkedInAt: string; // ISO 8601 UTC
  /** Klasifikasi ketepatan waktu berdasarkan batas toleransi sesi (SRS-4.10). */
  punctuality?: PunctualityStatus;
  /** Jumlah menit keterlambatan (0 jika tepat waktu). */
  minutesLate?: number;
  /** Diabsenkan Asprak (bukan QR), dengan alasan wajib. */
  manual?: boolean;
  manualReason?: string;
};

export type LeaveStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired';

export type FineStatus = 'unpaid' | 'paid' | 'waived';

export type Fine = {
  id: string; // deterministik: "fine_${sessionId}_${studentId}" (SRS-4.11)
  studentId: string;
  studentName: string;
  sessionId: string;
  attendanceId: string;
  classId?: string;
  courseName?: string;
  groupName?: string;
  labId?: string;
  lab?: string;
  amount: number; // integer rupiah, misal 10000
  status: FineStatus;
  /** Alias baru dari aturan denda; `issuedAt` dipakai layar lama. */
  createdAt?: string; // ISO 8601 UTC
  issuedAt?: string; // ISO 8601 UTC (alias createdAt)
  paidAt?: string | null;
  waivedAt?: string | null;
  waiveReason?: string | null;
  waivedReason?: string | null; // alias waiveReason untuk data lama
  paymentOrderId?: string | null;
};

export type AiClassificationResult = {
  category: string | null;
  confidence: number | null;
  status: 'classified' | 'unavailable';
  errorMessage?: string | null;
};

export type LeaveRequest = {
  id: string;
  sessionId: string;
  classId: string;
  courseName: string;
  groupName: string;
  sessionStartsAt: string; // ISO 8601 UTC
  studentId: string;
  studentName: string;
  studentNim?: string;
  reason: string;
  /** null untuk izin manual Asprak. */
  aiPrediction: AiClassificationResult | null;
  status: LeaveStatus;
  decisionNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null; // ISO 8601 UTC
  createdAt: string; // ISO 8601 UTC
  /** Dibuat Asprak langsung disetujui, tanpa klasifikasi AI. */
  manual?: boolean;
  cancelledBy?: 'student' | 'check_in';
  cancelledAt?: string; // ISO 8601 UTC
  expiredAt?: string; // ISO 8601 UTC
};

export type ActionFailureReason =
  | 'unauthenticated'
  | 'forbidden'
  | 'validation_error'
  | 'session_not_found'
  | 'class_not_found'
  | 'leave_not_found'
  | 'invalid_status'
  | 'already_checked_in'
  | 'duplicate_leave_request'
  | 'user_not_found'
  | 'network_error'
  | 'unknown_error';

export type AsyncActionResult<T = void> =
  | (T extends void ? { ok: true } : { ok: true; data: T })
  | { ok: false; reason: string; message: string };

export type AuthContextValue = {
  authStatus: AuthStatus;
  user: UserProfile | null;
  error: string | null;
  needsRoleSelection: boolean;
  login: (email: string, password: string) => Promise<AsyncActionResult>;
  register: (input: {
    displayName: string;
    email: string;
    password: string;
    nim: string;
    studentClass: string;
    cohort: string;
  }) => Promise<AsyncActionResult>;
  loginWithGoogle: () => Promise<AsyncActionResult>;
  setUserRole: (role: UserRole) => Promise<AsyncActionResult>;
  logout: () => Promise<AsyncActionResult>;
  updateUserProfile: (input: {
    displayName: string;
    nim?: string;
  }) => Promise<AsyncActionResult>;
  clearError: () => void;
};

export type ClassInput = {
  courseCode: string;
  courseName: string;
  groupName: string;
  assistantIds?: string[];
  toleranceMinutes: number;
  /** Lab tetap kelas; kosong bila Aslab belum menentukannya. */
  labId: string | null;
};

export type StudentAttendanceViewModel = {
  classes: PracticalClass[];
  sessions: Session[];
  currentStudent: UserProfile | null;
  attendanceHistory: AttendanceRecord[];
  loading: boolean;
  error: string | null;
  getSessionById: (sessionId: string) => Session | undefined;
  getAttendanceForSession: (sessionId: string) => AttendanceRecord | undefined;
  reportError: (message: string | null) => void;
  retry: () => void;
};

export type StudentLeaveViewModel = {
  leaveRequests: LeaveRequest[];
  loading: boolean;
  submitting: boolean;
  error: string | null;
  getLeaveForSession: (sessionId: string) => LeaveRequest | undefined;
  previewAiClassification: (reason: string) => Promise<AiClassificationResult>;
  submitLeaveRequest: (input: {
    session: Session;
    reason: string;
  }) => Promise<AsyncActionResult<LeaveRequest>>;
  cancellingId: string | null;
  cancelLeaveRequest: (leave: LeaveRequest) => Promise<AsyncActionResult>;
  retry: () => void;
};

export type AssistantLeaveViewModel = {
  leaveRequests: LeaveRequest[];
  loading: boolean;
  reviewingId: string | null;
  error: string | null;
  approveLeave: (
    leaveId: string,
    decisionNote?: string,
  ) => Promise<AsyncActionResult>;
  rejectLeave: (
    leaveId: string,
    decisionNote?: string,
  ) => Promise<AsyncActionResult>;
  retry: () => void;
};

export type PaymentTransactionStatus = 'pending' | 'success' | 'failed';

/** Uang masuk yang tidak melunasi denda; ditindak Aslab, tanpa refund otomatis. */
export type PaymentReconciliation = 'paid_after_waived' | 'duplicate_payment';

export type PaymentTransaction = {
  id: string; // orderId Midtrans
  fineId: string;
  studentId: string;
  sessionId?: string;
  amount: number; // rupiah integer
  status: PaymentTransactionStatus;
  createdAt: string; // ISO 8601 UTC
  updatedAt: string; // ISO 8601 UTC
  paidAt?: string | null;
  snapRedirectUrl?: string | null;
  midtransTransactionId?: string | null;
  paymentType?: string | null;
  failureReason?: string | null;
  reconciliation?: PaymentReconciliation | null;
};

// --- Tipe transisi Sprint 1 yang masih dipakai domain rules & fixtures ---

export type SessionActionFailure =
  | 'session_not_found'
  | 'invalid_status'
  | 'outside_window'
  | 'active_session_conflict'
  | 'already_checked_in';

export type SessionActionResult =
  { ok: true } | { ok: false; reason: SessionActionFailure };
