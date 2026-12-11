import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validarPastaDoWebConnection } from '../src/main/webconnection/instalacao.ts';

async function pasta(arquivo: string): Promise<string> {
  const raiz = await mkdtemp(join(tmpdir(), 'nsnk-pasta-'));
  await mkdir(join(raiz, arquivo, '..'), { recursive: true });
  await writeFile(join(raiz, arquivo), '');
  return raiz;
}

test('Linux: aceita a pasta do jar ou uma acima dela', async () => {
  const raiz = await pasta('contents/snklocalapp.jar');
  assert.equal(await validarPastaDoWebConnection('linux', raiz), join(raiz, 'contents'));
  assert.equal(await validarPastaDoWebConnection('linux', join(raiz, 'contents')), join(raiz, 'contents'));
});

test('Windows: aceita a pasta do pacote, a executar ou a de dentro do instalador', async () => {
  const raiz = await pasta('Sankhya_web_connectionx64/executar/iniciar_web_connection.exe');
  const executar = join(raiz, 'Sankhya_web_connectionx64', 'executar');
  assert.equal(await validarPastaDoWebConnection('win32', raiz), executar);
  assert.equal(await validarPastaDoWebConnection('win32', join(raiz, 'Sankhya_web_connectionx64')), executar);
  assert.equal(await validarPastaDoWebConnection('win32', executar), executar);
});

test('pasta sem o Web Connection é recusada', async () => {
  const raiz = await pasta('leia-me.txt');
  assert.equal(await validarPastaDoWebConnection('linux', raiz), null);
  assert.equal(await validarPastaDoWebConnection('win32', raiz), null);
});
