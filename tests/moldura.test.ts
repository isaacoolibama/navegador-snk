import { test } from 'node:test';
import assert from 'node:assert/strict';
import { molduraDa, opcoesDaMoldura } from '../src/main/moldura.ts';

test('Windows usa os controles nativos sobre a barra; Linux e outros, a moldura do sistema', () => {
  assert.equal(molduraDa('win32'), 'sobreposta');
  assert.equal(molduraDa('linux'), 'sistema');
  assert.equal(molduraDa('darwin'), 'sistema');
});

test('moldura do sistema: o próprio sistema desenha título e botões', () => {
  const o = opcoesDaMoldura('sistema', 'escuro');
  assert.equal(o.frame, true);
  assert.equal(o.titleBarOverlay, undefined);
  assert.equal(o.titleBarStyle, undefined);
});

test('moldura sobreposta: controles nativos com as cores da barra do tema', () => {
  assert.deepEqual(opcoesDaMoldura('sobreposta', 'claro'), {
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#f8fafb', symbolColor: '#192b39', height: 44 },
  });
  assert.deepEqual(opcoesDaMoldura('sobreposta', 'escuro').titleBarOverlay, { color: '#15212c', symbolColor: '#eff5f8', height: 44 });
});
