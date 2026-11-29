/**
 * sessionTimeRules.ts — Blok waktu sesi praktikum (#69).
 *
 * Sesi dimulai dan berakhir tepat di jam bulat, berada di antara 07.00 dan
 * 20.00 waktu perangkat, dan berdurasi 1–4 jam. Dipakai form sesi untuk
 * membatasi pilihan dan layanan sesi sebagai guard sebelum menyimpan.
 */

import type { Session } from './types';

export const SESSION_FIRST_HOUR = 7;
export const SESSION_LAST_HOUR = 20;
export const SESSION_MIN_HOURS = 1;
export const SESSION_MAX_HOURS = 4;
export const SESSION_DEFAULT_HOURS = 2;

const HOUR_MS = 60 * 60 * 1000;

export type SessionTimeFailure =
  | 'invalid_time'
  | 'not_whole_hour'
  | 'different_day'
  | 'outside_hours'
  | 'too_short'
  | 'too_long';

export type SessionTimeResult =
  { ok: true } | { ok: false; reason: SessionTimeFailure; message: string };

const MESSAGES: Record<SessionTimeFailure, string> = {
  invalid_time: 'Waktu sesi tidak valid.',
  not_whole_hour:
    'Jam mulai dan selesai harus jam bulat, misalnya 08.00 atau 10.00.',
  different_day: 'Sesi harus dimulai dan selesai pada hari yang sama.',
  outside_hours: `Sesi hanya boleh berlangsung antara ${pad(SESSION_FIRST_HOUR)}.00 dan ${pad(SESSION_LAST_HOUR)}.00.`,
  too_short: `Durasi sesi minimal ${SESSION_MIN_HOURS} jam.`,
  too_long: `Durasi sesi maksimal ${SESSION_MAX_HOURS} jam.`,
};

function pad(hour: number): string {
  return hour.toString().padStart(2, '0');
}

function fail(reason: SessionTimeFailure): SessionTimeResult {
  return { ok: false, reason, message: MESSAGES[reason] };
}

function isWholeHour(date: Date): boolean {
  return (
    date.getMinutes() === 0 &&
    date.getSeconds() === 0 &&
    date.getMilliseconds() === 0
  );
}

/** Label pilihan jam, contoh `"08.00"`. */
export function formatHourLabel(hour: number): string {
  return `${pad(hour)}.00`;
}

/** Jam mulai yang masih menyisakan durasi minimal sebelum batas akhir. */
export function startHourOptions(): number[] {
  const hours: number[] = [];
  for (
    let hour = SESSION_FIRST_HOUR;
    hour <= SESSION_LAST_HOUR - SESSION_MIN_HOURS;
    hour += 1
  ) {
    hours.push(hour);
  }
  return hours;
}

/** Jam selesai yang sah untuk jam mulai tertentu. */
export function endHourOptions(startHour: number): number[] {
  const last = Math.min(startHour + SESSION_MAX_HOURS, SESSION_LAST_HOUR);
  const hours: number[] = [];
  for (let hour = startHour + SESSION_MIN_HOURS; hour <= last; hour += 1) {
    hours.push(hour);
  }
  return hours;
}

/** Jam selesai bawaan: durasi standar, dipotong ke batas akhir. */
export function defaultEndHour(startHour: number): number {
  return Math.min(startHour + SESSION_DEFAULT_HOURS, SESSION_LAST_HOUR);
}

/**
 * Blok jam yang sudah dipakai sesi lain pada lab dan hari yang sama.
 * Sesi lama tanpa `labId` dicocokkan lewat label labnya agar tidak bentrok.
 */
export function occupiedHourBlocks(
  sessions: readonly Session[],
  day: Date,
  lab: { id: string; name: string } | null,
  excludeSessionId?: string,
): Set<number> {
  const occupied = new Set<number>();
  if (!lab) return occupied;

  const wantedDay = day.toDateString();
  const wantedName = lab.name.trim().toLowerCase();
  for (const session of sessions) {
    if (session.id === excludeSessionId || session.status === 'cancelled')
      continue;
    const starts = new Date(session.startsAt);
    const ends = new Date(session.endsAt);
    if (Number.isNaN(starts.getTime()) || Number.isNaN(ends.getTime()))
      continue;
    if (starts.toDateString() !== wantedDay) continue;

    const sameLab = session.labId
      ? session.labId === lab.id
      : !!session.lab && session.lab.trim().toLowerCase() === wantedName;
    if (!sameLab) continue;

    for (let hour = starts.getHours(); hour < ends.getHours(); hour += 1) {
      occupied.add(hour);
    }
  }
  return occupied;
}

/** Rentang blok `[startHour, endHour)` bebas pertama dekat jam yang diminta. */
export function firstFreeHourBlock(
  occupied: ReadonlySet<number>,
  preferredStart: number,
  length: number = SESSION_DEFAULT_HOURS,
): { startHour: number; endHour: number } | null {
  const wanted = Math.min(
    Math.max(Math.trunc(length), SESSION_MIN_HOURS),
    SESSION_MAX_HOURS,
  );
  const starts = startHourOptions();
  for (const startHour of [preferredStart, ...starts]) {
    if (!starts.includes(startHour)) continue;
    let size = 0;
    while (
      size < wanted &&
      startHour + size < SESSION_LAST_HOUR &&
      !occupied.has(startHour + size)
    ) {
      size += 1;
    }
    if (size >= SESSION_MIN_HOURS) {
      return { startHour, endHour: startHour + size };
    }
  }
  return null;
}

/**
 * Pilihan baru dari ketukan pada grid jam. Mengetuk blok dalam rentang
 * mengembalikan blok itu saja; mengetuk di luar rentang memperpanjangnya
 * bila masih ≤ 4 jam dan tidak melewati blok terisi.
 */
export function nextHourBlockSelection(
  hour: number,
  startHour: number | null,
  endHour: number | null,
  occupied: ReadonlySet<number>,
): { startHour: number; endHour: number } | null {
  if (!startHourOptions().includes(hour) || occupied.has(hour)) return null;
  const single = { startHour: hour, endHour: hour + 1 };
  if (startHour === null || endHour === null) return single;
  if (hour >= startHour && hour < endHour) return single;

  const nextStart = Math.min(startHour, hour);
  const nextEnd = Math.max(endHour, hour + 1);
  if (nextEnd - nextStart > SESSION_MAX_HOURS) return single;
  for (let h = nextStart; h < nextEnd; h += 1) {
    if (occupied.has(h)) return single;
  }
  return { startHour: nextStart, endHour: nextEnd };
}

/** Jam bulat dari waktu yang sudah tersimpan, atau `null` bila di luar blok. */
export function blockHourOf(
  date: Date,
  options: readonly number[],
): number | null {
  if (Number.isNaN(date.getTime()) || !isWholeHour(date)) return null;
  return options.includes(date.getHours()) ? date.getHours() : null;
}

export function validateSessionTimeBlock(
  startsAt: Date,
  endsAt: Date,
): SessionTimeResult {
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return fail('invalid_time');
  }
  if (!isWholeHour(startsAt) || !isWholeHour(endsAt)) {
    return fail('not_whole_hour');
  }

  const durationHours = (endsAt.getTime() - startsAt.getTime()) / HOUR_MS;
  if (durationHours < SESSION_MIN_HOURS) return fail('too_short');
  if (durationHours > SESSION_MAX_HOURS) return fail('too_long');

  if (startsAt.toDateString() !== endsAt.toDateString()) {
    return fail('different_day');
  }
  if (
    startsAt.getHours() < SESSION_FIRST_HOUR ||
    endsAt.getHours() > SESSION_LAST_HOUR
  ) {
    return fail('outside_hours');
  }
  return { ok: true };
}
