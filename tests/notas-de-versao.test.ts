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
  const versoes = NOVIDADES.map((n) => n.versao);
  for (const conhecida of ['1.3.0', '1.2.0', '1.1.1', '1.0.0', '0.1.0']) {
    assert.ok(versoes.includes(conhecida), `falta a versão ${conhecida}`);
  }
  // SemVer simples (só números): cada entrada deve ser mais nova que a seguinte.
  function partes(v: string): number[] {
    return v.split('.').map((n) => Number(n) || 0);
  }
  for (let i = 1; i < versoes.length; i++) {
    const a = partes(versoes[i - 1]!);
    const b = partes(versoes[i]!);
    const cmp = a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;
    assert.ok(cmp > 0, `${versoes[i - 1]} deveria vir antes de ${versoes[i]}`);
  }
});

test('versão desconhecida não tem entrada estruturada', () => {
  assert.equal(novidadesPorVersao('9.9.9'), undefined);
});
