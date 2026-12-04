import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SessionServerError,
  sessionServerEndpoint,
  sessionServerFailure,
  sessionServerStatusMessage,
} from './sessionServerResult';

test('sessionServerEndpoint membuang slash akhir dan menolak base URL kosong', () => {
  assert.equal(
    sessionServerEndpoint('https://api.example.com/', '/openSession'),
    'https://api.example.com/openSession',
  );
  assert.equal(
    sessionServerEndpoint('worker.example.com/', '/openSession'),
    'https://worker.example.com/openSession',
  );
  assert.throws(
    () => sessionServerEndpoint('  ', '/openSession'),
    (error: unknown) =>
      error instanceof SessionServerError &&
      error.reason === 'server_not_configured',
  );
});

test('sessionServerFailure meneruskan reason server dan menandai jaringan gagal', () => {
  assert.deepEqual(
    sessionServerFailure(
      new SessionServerError('Sesi ditutup.', 'invalid_status', 409),
    ),
    { ok: false, reason: 'invalid_status', message: 'Sesi ditutup.' },
  );
  assert.deepEqual(sessionServerFailure(new Error('fetch failed')), {
    ok: false,
    reason: 'network_error',
    message: 'Server sesi tidak dapat dihubungi.',
  });
});

test('sessionServerStatusMessage memberi pesan spesifik per status', () => {
  assert.match(sessionServerStatusMessage(401), /login berakhir/);
  assert.match(sessionServerStatusMessage(403), /akses/);
  assert.match(sessionServerStatusMessage(404), /belum mendukung/);
  assert.match(sessionServerStatusMessage(409), /bentrok/);
  assert.match(sessionServerStatusMessage(503), /Server sedang bermasalah/);
  assert.equal(
    sessionServerStatusMessage(418),
    'Server menolak permintaan (kode 418).',
  );
});
