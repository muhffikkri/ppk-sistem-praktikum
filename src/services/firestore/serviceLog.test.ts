import assert from 'node:assert/strict';
import test from 'node:test';

import { errorDetails, summarizeIds } from './serviceLog';

test('errorDetails mengambil code dan message Firebase', () => {
  assert.deepEqual(
    errorDetails({
      code: 'permission-denied',
      message: 'Missing or insufficient permissions.',
    }),
    {
      code: 'permission-denied',
      message: 'Missing or insufficient permissions.',
    },
  );
});

test('errorDetails memakai code bila message kosong', () => {
  assert.deepEqual(errorDetails({ code: 'unavailable' }), {
    code: 'unavailable',
    message: 'unavailable',
  });
});

test('summarizeIds meringkas daftar panjang', () => {
  assert.equal(summarizeIds([]), '-');
  assert.equal(summarizeIds(['a', 'b']), 'a,b');
  assert.equal(summarizeIds(['a', 'b', 'c', 'd']), 'a,b,c,+1');
});
