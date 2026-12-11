import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avisoDeAtualizacao } from '../src/main/avisoDeAtualizacao.ts';

function montar(emFoco: boolean) {
  const mostradas: { titulo: string; texto: string; aoClicar: () => void }[] = [];
  let reinicios = 0;
  const aviso = avisoDeAtualizacao({ janelaEmFoco: () => emFoco, mostrar: (n) => mostradas.push(n), reiniciar: () => reinicios++ });
  return { aviso, mostradas, reinicios: () => reinicios };
}

test('versão pronta com a janela fora de foco vira notificação do sistema; o clique reinicia', () => {
  const { aviso, mostradas, reinicios } = montar(false);
  aviso({ estado: 'baixando', progresso: 50, versaoNova: '1.0.0' });
  assert.equal(mostradas.length, 0);
  aviso({ estado: 'pronta', versaoNova: '1.0.0' });
  assert.equal(mostradas.length, 1);
  assert.equal(mostradas[0]!.titulo, 'Versão 1.0.0 pronta');
  assert.equal(mostradas[0]!.texto, 'Clique para reiniciar o Navegador SNK e concluir a atualização.');
  mostradas[0]!.aoClicar();
  assert.equal(reinicios(), 1);
});

test('a mesma versão pronta não avisa duas vezes', () => {
  const { aviso, mostradas } = montar(false);
  aviso({ estado: 'pronta', versaoNova: '1.0.0' });
  aviso({ estado: 'pronta', versaoNova: '1.0.0' });
  assert.equal(mostradas.length, 1);
});

test('com a janela em foco, a pergunta do próprio app basta: sem notificação', () => {
  const { aviso, mostradas } = montar(true);
  aviso({ estado: 'pronta', versaoNova: '1.0.0' });
  assert.equal(mostradas.length, 0);
});
