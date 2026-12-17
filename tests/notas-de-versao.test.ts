import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novidadesPorVersao, NOVIDADES } from '../src/renderer/dados/novidades.ts';

test('1.3.0 tem título e ícone em cada item', () => {
  const v = novidadesPorVersao('1.3.0');
  assert.ok(v);
  const itens = v.secoes.flatMap((s) => s.itens);
  assert.ok(itens.length >= 1);
  for (const item of itens) {
    assert.ok(item.titulo.trim());
    assert.ok(item.texto.trim());
    assert.ok(item.icone);
  }
  assert.ok(itens.some((i) => i.icone === 'guia' && i.titulo === 'Base fora do ar'));
});

test('histórico em tela cobre as versões públicas na ordem nova → antiga', () => {
  assert.deepEqual(NOVIDADES.map((n) => n.versao), ['1.3.0', '1.2.0', '1.1.1', '1.0.0', '0.1.0']);
});

test('versão desconhecida não tem entrada estruturada', () => {
  assert.equal(novidadesPorVersao('9.9.9'), undefined);
});
