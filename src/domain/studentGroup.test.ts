import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  normalizeCohort,
  normalizeStudentClass,
  splitIdentifierList,
} from './studentGroup';

test('normalizeStudentClass: huruf besar, tanpa spasi', () => {
  assert.equal(normalizeStudentClass(' ti2 '), 'TI2');
  assert.equal(normalizeStudentClass('A B'), null);
  assert.equal(normalizeStudentClass(''), null);
});

test('normalizeCohort: tahun empat digit dalam rentang', () => {
  assert.equal(normalizeCohort('2023'), 2023);
  assert.equal(normalizeCohort('1999'), null);
  assert.equal(normalizeCohort('23'), null);
  assert.equal(normalizeCohort('2023.5'), null);
});

test('splitIdentifierList: pemisah campuran dan duplikat', () => {
  assert.deepEqual(splitIdentifierList('a@x.id, H1D022001\nb@x.id;a@x.id '), [
    'a@x.id',
    'H1D022001',
    'b@x.id',
  ]);
  assert.deepEqual(splitIdentifierList('  '), []);
});
