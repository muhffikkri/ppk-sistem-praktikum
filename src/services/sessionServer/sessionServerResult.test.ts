import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SessionServerError,
  sessionServerEndpoint,
  sessionServerFailure,
} from './sessionServerResult';

test('sessionServerEndpoint membuang slash akhir dan menolak base URL kosong', () => {
  assert.equal(
    sessionServerEndpoint('https://api.example.com/', '/openSession'),
    'https://api.example.com/openSession',
  );
  assert.equal(
    sessionServerEndpoint('ppknotif.labserver.site/', '/openSession'),
    'https://ppknotif.labserver.site/openSession',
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
