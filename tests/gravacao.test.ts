import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ArquivoCorrompidoError, gravarJsonAtomico, lerJson } from '../src/main/dados/gravacao.ts';
import { lerPreferencias, gravarPreferencias } from '../src/main/dados/preferencias.ts';

async function pasta(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'nsnk-gravacao-'));
}

test('gravarJsonAtomico grava o conteúdo e não deixa .tmp para trás', async () => {
  const p = await pasta();
  await gravarJsonAtomico(join(p, 'a.json'), { x: 1 });
  assert.deepEqual(JSON.parse(await readFile(join(p, 'a.json'), 'utf8')), { x: 1 });
  assert.deepEqual(await readdir(p), ['a.json']);
});

test('lerJson devolve null quando o arquivo não existe', async () => {
  assert.equal(await lerJson(join(await pasta(), 'nada.json')), null);
});

test('lerJson lança ArquivoCorrompidoError com JSON inválido', async () => {
  const p = await pasta();
  await writeFile(join(p, 'b.json'), '{ "versao": 1, "bases": [');
  await assert.rejects(lerJson(join(p, 'b.json')), ArquivoCorrompidoError);
});

test('preferências ausentes valem tema do sistema e marcação ponto', async () => {
  assert.deepEqual(await lerPreferencias(await pasta()), { versao: 1, tema: 'sistema', estiloDaGuiaAtiva: 'ponto' });
});

test('preferências gravadas voltam iguais e tema desconhecido vira sistema', async () => {
  const p = await pasta();
  await gravarPreferencias(p, { versao: 1, tema: 'escuro', estiloDaGuiaAtiva: 'linha', janela: { x: 1, y: 2, largura: 1280, altura: 720, maximizada: false } });
  const lidas = await lerPreferencias(p);
  assert.equal(lidas.tema, 'escuro');
  assert.equal(lidas.estiloDaGuiaAtiva, 'linha');
  await writeFile(join(p, 'preferencias.json'), JSON.stringify({ versao: 1, tema: 'roxo' }));
  assert.equal((await lerPreferencias(p)).tema, 'sistema');
});

test('pasta do Web Connection gravada volta igual; valor inválido é ignorado', async () => {
  const p = await pasta();
  await gravarPreferencias(p, { versao: 1, tema: 'sistema', estiloDaGuiaAtiva: 'ponto', pastaDoWebConnection: '/opt/wc' });
  assert.equal((await lerPreferencias(p)).pastaDoWebConnection, '/opt/wc');
  await writeFile(join(p, 'preferencias.json'), JSON.stringify({ versao: 1, tema: 'claro', pastaDoWebConnection: 42 }));
  assert.equal((await lerPreferencias(p)).pastaDoWebConnection, undefined);
});

test('tema escolhido vira a fonte de tema do Electron', async () => {
  const { fonteDoTema } = await import('../src/main/dados/preferencias.ts');
  assert.equal(fonteDoTema('sistema'), 'system');
  assert.equal(fonteDoTema('claro'), 'light');
  assert.equal(fonteDoTema('escuro'), 'dark');
});

test('estiloDaGuiaAtiva inválido ou ausente volta para ponto', async () => {
  const p = await pasta();
  await writeFile(join(p, 'preferencias.json'), JSON.stringify({ versao: 1, tema: 'claro', estiloDaGuiaAtiva: 'neon' }));
  assert.equal((await lerPreferencias(p)).estiloDaGuiaAtiva, 'ponto');
  await writeFile(join(p, 'preferencias.json'), JSON.stringify({ versao: 1, tema: 'escuro' }));
  assert.equal((await lerPreferencias(p)).estiloDaGuiaAtiva, 'ponto');
});
