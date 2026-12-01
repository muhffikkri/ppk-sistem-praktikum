import { collection, getDocs, limit, query, where } from 'firebase/firestore';

import { db } from '../firebase';
import { callServerAction } from '../sessionServer/serverAction';

export type AssignableUser = {
  uid: string;
  displayName: string;
  email: string;
  nim: string | null;
  role: 'student' | 'assistant';
};

const cachedUsersByRole = new Map<'student' | 'assistant', AssignableUser[]>();

/**
 * Memuat daftar praktikan atau Asprak untuk saran pencarian (autocomplete) di
 * form kelas dan impor. Mencoba query Firestore langsung untuk Aslab terlebih
 * dahulu, lalu fallback ke callable server bila rules belum di-deploy.
 * Gagal diam-diam (return []) bila keduanya belum di-deploy karena UI memiliki
 * fallback pencarian lokal & input email/NIM langsung.
 */
export async function loadAssignableUsers(
  role: 'student' | 'assistant',
): Promise<AssignableUser[]> {
  const cached = cachedUsersByRole.get(role);
  if (cached) return cached;

  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('role', '==', role), limit(200)),
    );
    const list = snap.docs.map((item) => {
      const data = item.data() as Record<string, unknown>;
      const email = typeof data.email === 'string' ? data.email.trim() : '';
      const displayName =
        typeof data.displayName === 'string' && data.displayName.trim()
          ? data.displayName.trim()
          : email || item.id;
      const nim =
        typeof data.nim === 'string' && data.nim.trim()
          ? data.nim.trim()
          : null;
      return { uid: item.id, displayName, email, nim, role };
    });
    cachedUsersByRole.set(role, list);
    return list;
  } catch {
    try {
      const res = await callServerAction<{ users?: AssignableUser[] }>(
        '/listAssignableUsers',
        { role },
      );
      const list = Array.isArray(res?.users) ? res.users : [];
      cachedUsersByRole.set(role, list);
      return list;
    } catch {
      cachedUsersByRole.set(role, []);
      return [];
    }
  }
}

