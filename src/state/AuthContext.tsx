import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Platform } from 'react-native';

import { isAssistantRole } from '../domain/asprakScope';
import { normalizeNim, NIM_INVALID } from '../domain/nim';
import {
  COHORT_INVALID,
  STUDENT_CLASS_INVALID,
  normalizeCohort,
  normalizeStudentClass,
} from '../domain/studentGroup';
import type {
  ActionFailureReason,
  AsyncActionResult,
  AuthContextValue,
  AuthStatus,
  UserProfile,
  UserRole,
} from '../domain/types';
import { hasAssistantInvite } from '../services/firestore/assistantInviteService';
import { logServiceError } from '../services/firestore/serviceLog';
import { claimPendingPlacements } from '../services/sessionServer/enrollment';
import { auth, db, isFirebaseConfigured } from '../services/firebase';
import {
  disablePushBeforeLogout,
  resumePushRegistration,
} from '../services/firestore/notificationTokenService';

WebBrowser.maybeCompleteAuthSession();

const AuthContext = createContext<AuthContextValue | null>(null);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeManagedCourseIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  );
}

function mapFirebaseAuthError(err: unknown): {
  reason: ActionFailureReason;
  message: string;
} {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return {
        reason: 'validation_error',
        message: 'Format email tidak valid.',
      };
    case 'auth/user-disabled':
      return {
        reason: 'forbidden',
        message: 'Akun ini telah dinonaktifkan.',
      };
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return {
        reason: 'unauthenticated',
        message: 'Email atau password salah.',
      };
    case 'auth/email-already-in-use':
      return {
        reason: 'validation_error',
        message:
          'Email sudah terdaftar. Silakan masuk dengan akun tersebut atau gunakan metode login yang sama.',
      };
    case 'auth/weak-password':
      return {
        reason: 'validation_error',
        message: 'Password terlalu lemah (minimal 6 karakter).',
      };
    case 'auth/credential-already-in-use':
      return {
        reason: 'validation_error',
        message:
          'Akun dengan email ini sudah terdaftar dengan metode login lain. Silakan gunakan metode login yang sama atau masuk dengan email dan password terlebih dahulu.',
      };
    case 'auth/too-many-requests':
      return {
        reason: 'forbidden',
        message: 'Terlalu banyak percobaan. Coba beberapa saat lagi.',
      };
    case 'auth/network-request-failed':
    case 'unavailable':
      return {
        reason: 'network_error',
        message: 'Koneksi internet bermasalah. Periksa jaringan Anda.',
      };
    case 'permission-denied':
      return {
        reason: 'forbidden',
        message: 'Akses ke data profil ditolak oleh aturan keamanan.',
      };
    case 'auth/operation-not-allowed':
      return {
        reason: 'forbidden',
        message:
          'Metode login ini belum diaktifkan di Firebase Authentication.',
      };
    case 'auth/configuration-not-found':
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
      return {
        reason: 'unknown_error',
        message: 'Konfigurasi Firebase tidak valid. Periksa isi file .env.',
      };
    default:
      logServiceError({
        service: 'AuthContext',
        operation: 'mapFirebaseAuthError',
        error: err,
      });
      return {
        reason: 'unknown_error',
        message: 'Terjadi kesalahan pada layanan autentikasi. Coba lagi.',
      };
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsRoleSelection, setNeedsRoleSelection] = useState(false);
  const registeringRef = useRef(false);
  const googleResolveRef = useRef<((result: AsyncActionResult) => void) | null>(
    null,
  );

  const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '';
  const googleAndroidClientId =
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '';
  const googleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '';
  const [, googleResponse, promptGoogleAsync] = Google.useIdTokenAuthRequest({
    webClientId: googleWebClientId || undefined,
    androidClientId: googleAndroidClientId || undefined,
    iosClientId: googleIosClientId || undefined,
  });

  useEffect(() => {
    if (Platform.OS === 'web' || !googleResponse) return;
    const resolve = googleResolveRef.current;
    if (!resolve) return;

    const finish = (result: AsyncActionResult) => {
      googleResolveRef.current = null;
      resolve(result);
    };

    if (googleResponse.type !== 'success') {
      finish(
        googleResponse.type === 'cancel' || googleResponse.type === 'dismiss'
          ? {
              ok: false,
              reason: 'unknown_error',
              message: 'Login Google dibatalkan.',
            }
          : {
              ok: false,
              reason: 'unknown_error',
              message: 'Login Google gagal. Coba lagi.',
            },
      );
      return;
    }

    const idToken = googleResponse.params?.id_token;
    if (!idToken) {
      finish({
        ok: false,
        reason: 'unknown_error',
        message: 'Token Google tidak diterima.',
      });
      return;
    }

    const credential = GoogleAuthProvider.credential(idToken);
    signInWithCredential(auth, credential)
      .then(() => finish({ ok: true }))
      .catch((err) => {
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        finish({ ok: false, reason: mapped.reason, message: mapped.message });
      });
  }, [googleResponse]);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      if (!firebaseUser) {
        setUser(null);
        setAuthStatus('unauthenticated');
        return;
      }

      setAuthStatus('loading');
      const userRef = doc(db, 'users', firebaseUser.uid);

      unsubscribeProfile = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as Partial<UserProfile>;
            // Role disimpan di Firestore dan dipakai sebagai kebenaran tunggal.
            const role: UserRole =
              data.role === 'lab_assistant' || data.role === 'assistant'
                ? data.role
                : 'student';
            const managedCourseIds = normalizeManagedCourseIds(
              data.managedCourseIds,
            );
            setUser({
              uid: firebaseUser.uid,
              displayName:
                data.displayName ||
                firebaseUser.displayName ||
                firebaseUser.email ||
                'Pengguna',
              email: data.email || firebaseUser.email || '',
              role,
              nim: typeof data.nim === 'string' ? data.nim : undefined,
              managedCourseIds,
              createdAt:
                typeof data.createdAt === 'string'
                  ? data.createdAt
                  : new Date().toISOString(),
            });
            setError(null);
            setAuthStatus('authenticated');
            return;
          }

          // Saat proses registrasi sedang berjalan, tunggu setDoc selesai menulis users/{uid}.
          if (registeringRef.current) {
            return;
          }

          // Jika profil tidak ada di Firestore (mis. login pertama kali dengan Google
          // atau email yang belum pernah daftar), arahkan ke layar pemilihan peran.
          setUser(null);
          setNeedsRoleSelection(true);
          setAuthStatus('authenticated');
        },
        (snapshotError) => {
          logServiceError({
            service: 'AuthContext',
            operation: 'profileSnapshot',
            uid: firebaseUser.uid,
            error: snapshotError,
          });
          const mapped = mapFirebaseAuthError(snapshotError);
          setError(mapped.message);
          setUser(null);
          setAuthStatus('unauthenticated');
        },
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
    };
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<AsyncActionResult> => {
    setError(null);
    setNeedsRoleSelection(false);

    if (!isFirebaseConfigured) {
      const message =
        'Konfigurasi Firebase belum diisi pada file .env. Hubungi PM.';
      setError(message);
      return { ok: false, reason: 'unknown_error', message };
    }

    if (Platform.OS === 'web') {
      try {
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        await signInWithPopup(auth, provider);
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        return { ok: false, reason: mapped.reason, message: mapped.message };
      }
    }

    if (!googleWebClientId) {
      const message =
        'Google login native belum dikonfigurasi. Isi EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID di .env.';
      setError(message);
      return { ok: false, reason: 'unknown_error', message };
    }

    return new Promise<AsyncActionResult>((resolve) => {
      googleResolveRef.current = resolve;
      promptGoogleAsync().catch((err) => {
        googleResolveRef.current = null;
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        resolve({ ok: false, reason: mapped.reason, message: mapped.message });
      });
    });
  }, [googleWebClientId, promptGoogleAsync]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<AsyncActionResult> => {
      setError(null);

      if (!isFirebaseConfigured) {
        const message =
          'Konfigurasi Firebase belum diisi pada file .env. Hubungi PM.';
        setError(message);
        return { ok: false, reason: 'unknown_error', message };
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
        const message = 'Masukkan alamat email yang valid.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      if (!password) {
        const message = 'Password wajib diisi.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }

      try {
        await signInWithEmailAndPassword(auth, normalizedEmail, password);
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        return { ok: false, reason: mapped.reason, message: mapped.message };
      }
    },
    [],
  );

  const register = useCallback(
    async (input: {
      displayName: string;
      email: string;
      password: string;
      nim: string;
      studentClass: string;
      cohort: string;
    }): Promise<AsyncActionResult> => {
      setError(null);

      if (!isFirebaseConfigured) {
        const message =
          'Konfigurasi Firebase belum diisi pada file .env. Hubungi PM.';
        setError(message);
        return { ok: false, reason: 'unknown_error', message };
      }

      const trimmedName = input.displayName.trim();
      const normalizedEmail = input.email.trim().toLowerCase();
      const nim = normalizeNim(input.nim);
      const studentClass = normalizeStudentClass(input.studentClass);
      const cohort = normalizeCohort(input.cohort);

      if (!nim) {
        const message = NIM_INVALID;
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      if (!studentClass || !cohort) {
        const message = studentClass ? COHORT_INVALID : STUDENT_CLASS_INVALID;
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      if (trimmedName.length < 2) {
        const message = 'Nama lengkap minimal 2 karakter.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
        const message = 'Masukkan alamat email yang valid.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      if (input.password.length < 6) {
        const message = 'Password minimal 6 karakter.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      registeringRef.current = true;
      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          normalizedEmail,
          input.password,
        );

        await updateProfile(credential.user, { displayName: trimmedName });

        const profile: UserProfile = {
          uid: credential.user.uid,
          displayName: trimmedName,
          email: normalizedEmail,
          role: 'student',
          nim,
          studentClass,
          cohort,
          managedCourseIds: [],
          createdAt: new Date().toISOString(),
        };

        await setDoc(doc(db, 'users', credential.user.uid), profile);
        // Penempatan menunggu diambil di latar; gagal tidak menggagalkan registrasi.
        void claimPendingPlacements();
        setUser(profile);
        setAuthStatus('authenticated');
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        return { ok: false, reason: mapped.reason, message: mapped.message };
      } finally {
        registeringRef.current = false;
      }
    },
    [],
  );

  const setUserRole = useCallback(
    async (role: UserRole): Promise<AsyncActionResult> => {
      setError(null);

      if (!isFirebaseConfigured) {
        const message =
          'Konfigurasi Firebase belum diisi pada file .env. Hubungi PM.';
        setError(message);
        return { ok: false, reason: 'unknown_error', message };
      }

      const currentUser = auth.currentUser;
      if (!currentUser) {
        const message = 'Pengguna belum masuk. Silakan login kembali.';
        setError(message);
        return { ok: false, reason: 'unauthenticated', message };
      }

      // Peran Aslab ('lab_assistant') tidak dapat dipilih secara mandiri saat registrasi/pemilihan peran.
      if (role !== 'student' && role !== 'assistant') {
        const message = 'Peran tidak valid.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }

      if (
        role === 'assistant' &&
        !(await hasAssistantInvite(currentUser.email))
      ) {
        const message =
          'Peran asisten memerlukan undangan dari pengelola praktikum.';
        setError(message);
        return { ok: false, reason: 'forbidden', message };
      }

      try {
        const profile: UserProfile = {
          uid: currentUser.uid,
          displayName:
            currentUser.displayName || currentUser.email || 'Pengguna',
          email: currentUser.email || '',
          role,
          managedCourseIds: [],
          createdAt: new Date().toISOString(),
        };

        await setDoc(doc(db, 'users', currentUser.uid), profile);
        await updateProfile(currentUser, { displayName: profile.displayName });
        if (role === 'student') void claimPendingPlacements();

        setUser(profile);
        setNeedsRoleSelection(false);
        setAuthStatus('authenticated');
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        return { ok: false, reason: mapped.reason, message: mapped.message };
      }
    },
    [],
  );

  const logout = useCallback(async (): Promise<AsyncActionResult> => {
    setError(null);
    const uid = auth.currentUser?.uid;
    try {
      if (uid) await disablePushBeforeLogout(uid);
    } catch {
      const message =
        'Perangkat belum dapat dilepas dari notifikasi akun ini. Sambungkan internet lalu coba keluar lagi.';
      setError(message);
      return { ok: false, reason: 'network_error', message };
    }
    try {
      await signOut(auth);
      setUser(null);
      setAuthStatus('unauthenticated');
      return { ok: true };
    } catch (err) {
      if (uid) resumePushRegistration(uid);
      const mapped = mapFirebaseAuthError(err);
      setError(mapped.message);
      return { ok: false, reason: mapped.reason, message: mapped.message };
    }
  }, []);

  const updateUserProfile = useCallback(
    async (input: {
      displayName: string;
      nim?: string;
    }): Promise<AsyncActionResult> => {
      setError(null);
      if (!user) {
        const message = 'Anda harus masuk terlebih dahulu.';
        setError(message);
        return { ok: false, reason: 'unauthenticated', message };
      }

      const trimmed = input.displayName.trim();
      if (trimmed.length < 2) {
        const message = 'Nama lengkap minimal 2 karakter.';
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }
      const nim = input.nim?.trim() ? normalizeNim(input.nim) : undefined;
      if (input.nim?.trim() && !nim) {
        const message = NIM_INVALID;
        setError(message);
        return { ok: false, reason: 'validation_error', message };
      }

      try {
        const patch: Partial<UserProfile> = { displayName: trimmed };
        if (nim) patch.nim = nim;
        await updateDoc(doc(db, 'users', user.uid), patch);
        if (auth.currentUser) {
          await updateProfile(auth.currentUser, { displayName: trimmed });
        }
        return { ok: true };
      } catch (err) {
        const mapped = mapFirebaseAuthError(err);
        setError(mapped.message);
        return { ok: false, reason: mapped.reason, message: mapped.message };
      }
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      authStatus,
      user,
      error,
      needsRoleSelection,
      login,
      register,
      loginWithGoogle,
      setUserRole,
      logout,
      updateUserProfile,
      clearError,
    }),
    [
      authStatus,
      user,
      error,
      needsRoleSelection,
      login,
      register,
      loginWithGoogle,
      setUserRole,
      logout,
      updateUserProfile,
      clearError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

export type ActorRole = 'praktikan' | 'asisten';

export function useActorRole(): ActorRole {
  const { user } = useAuth();
  return isAssistantRole(user?.role) ? 'asisten' : 'praktikan';
}
