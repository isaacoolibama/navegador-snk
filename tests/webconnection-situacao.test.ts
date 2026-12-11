import { test } from 'node:test';
import assert from 'node:assert/strict';
import { consultarSituacao, interpretarInfo } from '../src/main/webconnection/situacao.ts';

test('interpretarInfo lê a versão', () => {
  assert.deepEqual(interpretarInfo('dados do sistema:  versao: 2.0b725 uptime: 5:45:42'), { ligado: true, versao: '2.0b725' });
});

test('texto sem versao: é desligado', () => {
  assert.deepEqual(interpretarInfo('<html>outra coisa</html>'), { ligado: false });
});

test('consultarSituacao com erro de rede é desligado', async () => {
  const buscar = (async () => {
    throw new TypeError('fetch failed');
  }) as unknown as typeof fetch;
  assert.deepEqual(await consultarSituacao(buscar), { ligado: false });
});

test('consultarSituacao consulta 127.0.0.1:9096/.info', async () => {
  let pedido = '';
  const buscar = (async (url: string) => {
    pedido = url;
    return new Response('versao: 2.0b725 uptime: 1:00');
  }) as unknown as typeof fetch;
  assert.deepEqual(await consultarSituacao(buscar), { ligado: true, versao: '2.0b725' });
  assert.equal(pedido, 'http://127.0.0.1:9096/.info');
});
