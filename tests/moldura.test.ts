import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ALTURA_DA_MOLDURA, controlesNaBarra, coresDoOverlay, opcoesDaMoldura } from '../src/main/moldura.ts';

test('Windows unifica guias com botões nativos sobrepostos', () => {
  const o = opcoesDaMoldura('escuro', 'win32');
  assert.equal(o.frame, true);
  assert.equal(o.titleBarStyle, 'hidden');
  assert.deepEqual(o.titleBarOverlay, {
    color: '#15212c',
    symbolColor: '#eff5f8',
    height: ALTURA_DA_MOLDURA,
  });
  assert.equal(controlesNaBarra('win32'), false);
});

test('Linux unifica a faixa sem moldura do toolkit e desenha min/max/fechar na barra', () => {
  const o = opcoesDaMoldura('escuro', 'linux');
  assert.equal(o.frame, false);
  assert.equal('titleBarStyle' in o, false);
  assert.equal('titleBarOverlay' in o, false);
  assert.equal(controlesNaBarra('linux'), true);
});

test('overlay claro e escuro acompanham a barra do app', () => {
  assert.equal(coresDoOverlay('claro').color, '#f8fafb');
  assert.equal(coresDoOverlay('escuro').color, '#15212c');
  assert.equal(coresDoOverlay('claro').height, 50);
});
