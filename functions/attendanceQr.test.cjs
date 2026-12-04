const assert = require('node:assert/strict');
const { test } = require('node:test');

const {
  QR_VALIDITY_MS,
  isLeaveBlockingCheckIn,
  issueQrToken,
  validateQrCheckIn,
  verifyQrToken,
} = require('./attendanceQr.cjs');

const secret = 'test-only-secret';
const now = 1_764_000_000_000;
const lab = {
  labId: 'lab-rpl',
  isActive: true,
  radiusMeters: 50,
  location: { latitude: -7.05068, longitude: 110.43828 },
};
const session = {
  status: 'open',
  labId: 'lab-rpl',
  participantIds: ['budi'],
  startsAtMs: now - 10 * 60_000,
  endsAtMs: now + 50 * 60_000,
};
const inside = { latitude: -7.05068, longitude: 110.43828, accuracyMeters: 15 };

test('isLeaveBlockingCheckIn: hanya izin approved yang memblokir presensi', () => {
  assert.equal(isLeaveBlockingCheckIn({ status: 'approved' }), true);
  assert.equal(isLeaveBlockingCheckIn({ status: 'pending' }), false);
  assert.equal(isLeaveBlockingCheckIn({ status: 'rejected' }), false);
  assert.equal(isLeaveBlockingCheckIn(null), false);
  assert.equal(isLeaveBlockingCheckIn(undefined), false);
});

test('QR token berlaku 15 menit dan terverifikasi dengan secret yang sama', () => {
  const issued = issueQrToken('session-01', secret, now);
  assert.equal(issued?.token.split('.')[0], 'session-01');
  assert.equal(issued?.issuedAt, now);
  assert.equal(verifyQrToken(issued?.token, secret, now), 'session-01');
  assert.equal(
    verifyQrToken(issued?.token, secret, now + QR_VALIDITY_MS - 1),
    'session-01',
  );
  assert.equal(
    verifyQrToken(issued?.token, secret, now + QR_VALIDITY_MS),
    null,
  );
});

test('QR token generasi lama ditolak setelah asisten membuat QR baru', () => {
  const first = issueQrToken('session-01', secret, now);
  const second = issueQrToken('session-01', secret, now + 1);
  assert.equal(verifyQrToken(first?.token, secret, now + 2, second?.issuedAt), null);
  assert.equal(verifyQrToken(second?.token, secret, now + 2, second?.issuedAt), 'session-01');
});

test('QR token ditolak bila signature diubah atau secret berbeda', () => {
  const issued = issueQrToken('session-01', secret, now);
  assert.equal(
    verifyQrToken(issued?.token.replace(/.$/, '0'), secret, now),
    null,
  );
  assert.equal(verifyQrToken(issued?.token, 'secret-lain', now), null);
  assert.equal(
    verifyQrToken('session-01.123.' + 'a'.repeat(64), secret, now),
    null,
  );
  assert.equal(issueQrToken('../users/abc', secret, now), null);
});

test('validasi presensi QR memakai radius lab dan akurasi dari server', () => {
  assert.deepEqual(
    validateQrCheckIn({
      session,
      lab,
      location: inside,
      studentId: 'budi',
      nowMs: now,
    }),
    { ok: true, distanceMeters: 0 },
  );
  assert.equal(
    validateQrCheckIn({
      session,
      lab,
      location: { ...inside, latitude: inside.latitude - 200 / 111320 },
      studentId: 'budi',
      nowMs: now,
    }).reason,
    'outside_geofence',
  );
  assert.equal(
    validateQrCheckIn({
      session,
      lab,
      location: { ...inside, accuracyMeters: 150 },
      studentId: 'budi',
      nowMs: now,
    }).reason,
    'inaccurate_location',
  );
});

test('validasi presensi QR menolak sesi, peserta, dan jendela yang tidak sah', () => {
  for (const override of [
    { status: 'scheduled' },
    { participantIds: ['orang-lain'] },
    { startsAtMs: now - 30 * 60_000, endsAtMs: now - 20 * 60_000 },
  ]) {
    assert.equal(
      validateQrCheckIn({
        session: { ...session, ...override },
        lab,
        location: inside,
        studentId: 'budi',
        nowMs: now,
      }).reason,
      override.status
        ? 'invalid_status'
        : override.endsAtMs
          ? 'outside_window'
          : 'not_participant',
    );
  }
  assert.equal(
    validateQrCheckIn({
      session,
      lab: { ...lab, isActive: false },
      location: inside,
      studentId: 'budi',
      nowMs: now,
    }).reason,
    'lab_inactive',
  );
});
