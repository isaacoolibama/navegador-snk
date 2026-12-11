import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compararVersoes, escolherInstalador, interpretarListagem } from '../src/main/webconnection/listagem.ts';

const xml = await readFile(new URL('./fixtures/listagem-wc.xml', import.meta.url), 'utf8');

test('a listagem real de 10/12/2026 tem cinco arquivos', () => {
  const arquivos = interpretarListagem(xml);
  assert.equal(arquivos.length, 5);
  assert.ok(arquivos.every((a) => a.tamanho > 0 && /^[0-9a-f]{32}$/.test(a.etag)));
});

test('Linux escolhe o .run de 64 bits', () => {
  const r = escolherInstalador(interpretarListagem(xml), 'linux');
  assert.equal(r?.arquivo.chave, 'SankhyaWebConnection_linuxx64_2_0b725.run');
  assert.equal(r?.versao, '2.0b725');
  assert.equal(r?.arquivo.tamanho, 155862922);
});

test('Windows escolhe o .exe de 64 bits', () => {
  const r = escolherInstalador(interpretarListagem(xml), 'win32');
  assert.equal(r?.arquivo.chave, 'SankhyaWebConnection_windowsx64_2_0b725.exe');
  assert.equal(r?.arquivo.tamanho, 118124368);
});

test('com duas versões, escolhe a maior', () => {
  const arquivos = [
    { chave: 'SankhyaWebConnection_linuxx64_2_0b725.run', tamanho: 1, etag: 'a' },
    { chave: 'SankhyaWebConnection_linuxx64_2_0b730.run', tamanho: 2, etag: 'b' },
    { chave: 'SankhyaWebConnection_linux_2_0b999.run', tamanho: 3, etag: 'c' },
  ];
  assert.equal(escolherInstalador(arquivos, 'linux')?.versao, '2.0b730');
});

test('sem arquivo do sistema devolve null', () => {
  assert.equal(escolherInstalador([{ chave: 'SankhyaWebConnection_mac_2_0b725.tar.gz', tamanho: 1, etag: 'x' }], 'linux'), null);
});

test('compararVersoes ordena maior, menor e build', () => {
  assert.ok(compararVersoes('2.0b725', '2.0b730') < 0);
  assert.ok(compararVersoes('2.1b1', '2.0b999') > 0);
  assert.equal(compararVersoes('2.0b725', '2.0b725'), 0);
});
