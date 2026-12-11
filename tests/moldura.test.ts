import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opcoesDaMoldura } from '../src/main/moldura.ts';

test('Windows e Linux usam a moldura do sistema: título e botões numa barra própria, acima das guias', () => {
  const o = opcoesDaMoldura();
  assert.equal(o.frame, true);
  assert.equal('titleBarOverlay' in o, false);
  assert.equal('titleBarStyle' in o, false);
});
