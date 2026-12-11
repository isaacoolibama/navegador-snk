import { test } from 'node:test';
import assert from 'node:assert/strict';
import { procurarWebConnection, type ProcessoDoSistema } from '../src/main/webconnection/processo.ts';

const linux = (processos: ProcessoDoSistema[]) => procurarWebConnection('linux', { lerProcessos: async () => processos });

test('Linux: sem processo do Web Connection, não encontra', async () => {
  assert.equal(await linux([{ argumentos: ['/usr/bin/bash'], pasta: '/home/x' }]), null);
});

test('Linux: jar relativo usa a pasta de trabalho do processo (autostart com cd na pasta)', async () => {
  const achado = await linux([{ argumentos: ['jre/bin/java', '-Xms256m', '-jar', 'snklocalapp.jar'], pasta: '/home/x/webconnection/contents' }]);
  assert.deepEqual(achado, { pasta: '/home/x/webconnection/contents' });
});

test('Linux: jar com caminho absoluto usa a pasta do jar', async () => {
  const achado = await linux([{ argumentos: ['/opt/wc/jre/bin/java', '-jar', '/opt/wc/snklocalapp.jar'], pasta: null }]);
  assert.deepEqual(achado, { pasta: '/opt/wc' });
});

test('Linux: processo encontrado sem pasta legível ainda conta como em execução', async () => {
  assert.deepEqual(await linux([{ argumentos: ['java', '-jar', 'snklocalapp.jar'], pasta: null }]), { pasta: null });
});

test('Windows: consulta os processos pelo PowerShell, sem shell, e lê a pasta do iniciador', async () => {
  const chamadas: { comando: string; args: string[] }[] = [];
  const consultar = async (comando: string, args: string[]) => {
    chamadas.push({ comando, args });
    return JSON.stringify([
      { Name: 'javaw.exe', ExecutablePath: 'C:\\Users\\x\\Sankhya web\\Sankhya_web_connectionx64\\jre\\bin\\javaw.exe' },
      { Name: 'web_connection.exe', ExecutablePath: 'C:\\Users\\x\\Sankhya web\\Sankhya_web_connectionx64\\executar\\web_connection.exe' },
    ]);
  };
  const achado = await procurarWebConnection('win32', { consultar });
  assert.deepEqual(achado, { pasta: 'C:\\Users\\x\\Sankhya web\\Sankhya_web_connectionx64\\executar' });
  assert.equal(chamadas[0]?.comando, 'powershell.exe');
  const script = chamadas[0]?.args.at(-1) ?? '';
  // javaw do JRE do pacote (classpath build\snklocalapp.jar) e os iniciadores Launch4j da Sankhya.
  assert.match(script, /snklocalapp\.jar/);
  assert.match(script, /web_connection\.exe/);
  assert.match(script, /iniciar_web_connection\.exe/);
  // A própria consulta tem "snklocalapp.jar" na linha de comando: não pode se contar.
  assert.match(script, /\$PID/);
});

test('Windows: só o javaw do pacote em execução aponta para a pasta executar ao lado do jre', async () => {
  const consultar = async () => JSON.stringify([{ Name: 'javaw.exe', ExecutablePath: 'D:\\WC\\Sankhya_web_connectionx64\\jre\\bin\\javaw.exe' }]);
  assert.deepEqual(await procurarWebConnection('win32', { consultar }), { pasta: 'D:\\WC\\Sankhya_web_connectionx64\\executar' });
});

test('Windows: nenhum processo encontrado responde null', async () => {
  assert.equal(await procurarWebConnection('win32', { consultar: async () => '[]' }), null);
});

test('Windows: falha da consulta sobe como erro (não vira "não está rodando" calado)', async () => {
  await assert.rejects(procurarWebConnection('win32', { consultar: async () => { throw new Error('powershell ausente'); } }), /powershell ausente/);
});
