import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capacidadeDeGuias, layoutDasGuias, particionarGuias } from '../src/renderer/barra.ts';
import type { GuiaParaTela } from '../src/main/dados/modelo.ts';

function guia(id: string): GuiaParaTela {
  return {
    id,
    baseId: id,
    usuarioId: null,
    titulo: id,
    nomeDaBase: id,
    nomeDoUsuario: null,
    cor: '#0A84FF',
    sigla: null,
    logoUrl: null,
    borda: false,
    carregando: false,
    limpando: false,
  };
}

test('layout encaixa o máximo na mínima e preenche a faixa', () => {
  // 4 × 148 + 3 × 6 = 610
  assert.equal(capacidadeDeGuias(610, 6), 4);
  const { capacidade, largura } = layoutDasGuias(820, 5);
  assert.equal(capacidade, 5);
  assert.ok(largura >= 148);
  assert.ok(largura <= 220);
  // Com overflow, a largura usa a faixa (sem vão sobrando além do máximo)
  const cheio = layoutDasGuias(800, 10);
  assert.equal(cheio.capacidade, Math.floor((800 + 6) / (148 + 6)));
  assert.equal(cheio.largura, Math.floor((800 - (cheio.capacidade - 1) * 6) / cheio.capacidade));
});

test('particionar mantém janela contígua com a guia ativa', () => {
  const guias = [guia('a'), guia('b'), guia('c'), guia('d'), guia('e')];
  const { visiveis, ocultas } = particionarGuias(guias, 'e', 3);
  assert.deepEqual(visiveis.map((g) => g.id), ['c', 'd', 'e']);
  assert.deepEqual(ocultas.map((g) => g.id), ['a', 'b']);
});

test('particionar preserva a ordem quando a ativa já cabe', () => {
  const guias = [guia('a'), guia('b'), guia('c'), guia('d')];
  const { visiveis, ocultas } = particionarGuias(guias, 'b', 3);
  assert.deepEqual(visiveis.map((g) => g.id), ['a', 'b', 'c']);
  assert.deepEqual(ocultas.map((g) => g.id), ['d']);
});
