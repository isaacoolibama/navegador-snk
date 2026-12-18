import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conferirAssinaturas, respostaTransitoriaDoRegistro } from '../scripts/auditar-assinaturas.mjs';

const ERRO_DO_REGISTRO = `npm error code FETCH_ERROR
npm error invalid json response body at https://registry.npmjs.org/-/npm/v1/attestations/electron-publish@26.18.0 reason: Unexpected token 'O', "OK" is not valid JSON
`;

test('resposta transitoria reconhece o OK do registro e ignora assinatura invalida', () => {
  assert.equal(respostaTransitoriaDoRegistro(ERRO_DO_REGISTRO), true);
  assert.equal(respostaTransitoriaDoRegistro('npm error code ENOTFOUND'), true);
  assert.equal(respostaTransitoriaDoRegistro('1 package has an invalid signature'), false);
});

test('assinatura invalida nao tenta de novo', async () => {
  let chamadas = 0;
  const resultado = await conferirAssinaturas(async () => {
    chamadas += 1;
    return { codigo: 1, saida: 'missing registry signature for electron-publish' };
  }, async () => {});
  assert.equal(chamadas, 1);
  assert.equal(resultado.codigo, 1);
});

test('OK do registro tenta de novo e segue quando a consulta passa', async () => {
  const esperas: number[] = [];
  let chamadas = 0;
  const resultado = await conferirAssinaturas(async () => {
    chamadas += 1;
    return chamadas === 1 ? { codigo: 1, saida: ERRO_DO_REGISTRO } : { codigo: 0, saida: 'signatures verified' };
  }, async (tentativa) => {
    esperas.push(tentativa);
  });
  assert.deepEqual(esperas, [1]);
  assert.equal(chamadas, 2);
  assert.equal(resultado.codigo, 0);
});

test('registro quebrado nas tres tentativas continua falhando', async () => {
  let chamadas = 0;
  const resultado = await conferirAssinaturas(async () => {
    chamadas += 1;
    return { codigo: 1, saida: ERRO_DO_REGISTRO };
  }, async () => {});
  assert.equal(chamadas, 3);
  assert.equal(resultado.codigo, 1);
});
