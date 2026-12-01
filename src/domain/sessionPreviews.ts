/**
 * sessionPreviews.ts — Cuplikan sesi untuk beranda.
 *
 * Menentukan sesi mana yang dianggap "selanjutnya hari ini" di sini supaya
 * aturannya bisa diuji tanpa React dan tidak tersebar di JSX layar.
 */

import type { Session } from './types';
import { isFinishedSession } from './sessionRules';

export const UPCOMING_SESSION_LIMIT = 3;

const startsAtMs = (session: Session) =>
  session.startsAtMs ?? Date.parse(session.startsAt);

function isSameDay(date: Date, now: Date): boolean {
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

/** Sesi hari ini yang belum mulai, diurutkan dari yang terdekat. */
export function upcomingSessionsToday(
  sessions: readonly Session[],
  now: Date,
  limit: number = UPCOMING_SESSION_LIMIT,
): Session[] {
  const nowMs = now.getTime();
  return sessions
    .filter((session) => {
      if (isFinishedSession(session)) return false;
      const start = startsAtMs(session);
      return (
        Number.isFinite(start) &&
        start > nowMs &&
        isSameDay(new Date(start), now)
      );
    })
    .sort((a, b) => startsAtMs(a) - startsAtMs(b))
    .slice(0, Math.max(0, limit));
}
