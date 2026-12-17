import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paginaDeErroDeCarga, tipoDeFalhaDeRede, tipoDeFalhaHttp } from '../src/main/erroDeCarga.ts';

function htmlDaPagina(url: string): string {
  assert.match(url, /^data:text\/html;charset=utf-8,/);
  return decodeURIComponent(url.replace(/^data:text\/html;charset=utf-8,/, ''));
}

test('ERR_ABORTED é ignorada', () => {
  assert.equal(tipoDeFalhaDeRede(-3), 'ignorada');
});

test('ERR_INTERNET_DISCONNECTED é sem-internet', () => {
  assert.equal(tipoDeFalhaDeRede(-106), 'sem-internet');
});

test('connection refused é sem-resposta', () => {
  assert.equal(tipoDeFalhaDeRede(-102), 'sem-resposta');
});

test('NAME_NOT_RESOLVED é inalcancavel', () => {
  assert.equal(tipoDeFalhaDeRede(-105), 'inalcancavel');
});

test('404 e 503 são http; 401 e 403 são ignoradas', () => {
  assert.equal(tipoDeFalhaHttp(404), 'http');
  assert.equal(tipoDeFalhaHttp(503), 'http');
  assert.equal(tipoDeFalhaHttp(401), 'ignorada');
  assert.equal(tipoDeFalhaHttp(403), 'ignorada');
  assert.equal(tipoDeFalhaHttp(200), 'ignorada');
});

test('página inclui título, solução e link para a base', () => {
  const url = paginaDeErroDeCarga({
    tema: 'escuro',
    tipo: 'sem-resposta',
    nomeDaBase: 'ERP Exemplo',
    urlDaBase: 'https://erp.exemplo.com.br/',
  });
  const html = htmlDaPagina(url);
  assert.match(html, /Não foi possível abrir ERP Exemplo/);
  assert.match(html, /Tentar novamente/);
  assert.match(html, /https:\/\/erp\.exemplo\.com\.br\//);
});

test('sem-internet e http 404 têm textos distintos', () => {
  const semNet = htmlDaPagina(paginaDeErroDeCarga({
    tema: 'claro',
    tipo: 'sem-internet',
    nomeDaBase: 'ERP Exemplo',
    urlDaBase: 'https://erp.exemplo.com.br/',
  }));
  const http404 = htmlDaPagina(paginaDeErroDeCarga({
    tema: 'claro',
    tipo: 'http',
    nomeDaBase: 'ERP Exemplo',
    urlDaBase: 'https://erp.exemplo.com.br/',
    statusHttp: 404,
  }));
  assert.match(semNet, /Sem conexão com a internet/);
  assert.match(http404, /Não encontramos a página de ERP Exemplo/);
  assert.notEqual(semNet, http404);
});
