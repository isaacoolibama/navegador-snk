import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Atualizador, type AutoUpdaterMinimo } from '../src/main/atualizacao.ts';

function falso() {
  const ee = new EventEmitter();
  const chamadas = { procurar: 0, reiniciar: 0, argumentos: [] as unknown[][] };
  const au: AutoUpdaterMinimo = {
    autoDownload: false,
    autoInstallOnAppQuit: false,
    on: (evento: string, cb: (...a: unknown[]) => void) => {
      ee.on(evento, cb);
      return au;
    },
    checkForUpdates: async () => {
      chamadas.procurar += 1;
      return null;
    },
    quitAndInstall: (...args: unknown[]) => {
      chamadas.reiniciar += 1;
      chamadas.argumentos.push(args);
    },
  } as AutoUpdaterMinimo;
  const logs: string[] = [];
  const a = new Atualizador({ autoUpdater: au, registrar: (_n, m) => void logs.push(m), versaoAtual: '1.0.0' });
  return { ee, au, a, logs, chamadas };
}

test('liga o download automático e a instalação ao sair', () => {
  const { au } = falso();
  assert.equal(au.autoDownload, true);
  assert.equal(au.autoInstallOnAppQuit, true);
});

test('começa atualizado com a versão atual', () => {
  assert.deepEqual(falso().a.situacao(), { estado: 'atualizado', versao: '1.0.0' });
});

test('versão encontrada vira baixando, com progresso', () => {
  const { ee, a } = falso();
  ee.emit('update-available', { version: '1.0.1' });
  assert.deepEqual(a.situacao(), { estado: 'baixando', progresso: 0, versaoNova: '1.0.1' });
  ee.emit('download-progress', { percent: 42 });
  assert.deepEqual(a.situacao(), { estado: 'baixando', progresso: 42, versaoNova: '1.0.1' });
});

test('download concluído fica pronta', () => {
  const { ee, a } = falso();
  ee.emit('update-downloaded', { version: '1.0.1' });
  assert.deepEqual(a.situacao(), { estado: 'pronta', versaoNova: '1.0.1' });
});

test('a versão pronta mantém as notas recebidas no início do download', () => {
  const { ee, a } = falso();
  ee.emit('update-available', { version: '1.1.0', releaseNotes: '- Nova janela' });
  ee.emit('download-progress', { percent: 61 });
  ee.emit('update-downloaded', { version: '1.1.0' });
  assert.deepEqual(a.situacao(), { estado: 'pronta', versaoNova: '1.1.0', notas: '- Nova janela' });
});

test('a versão pronta usa as notas do download e não reutiliza notas de outra versão', () => {
  const { ee, a } = falso();
  ee.emit('update-available', { version: '1.1.0', releaseNotes: '- Nova janela' });
  ee.emit('update-downloaded', { version: '1.2.0', releaseNotes: [{ version: '1.2.0', note: 'Novo recurso' }] });
  assert.deepEqual(a.situacao(), { estado: 'pronta', versaoNova: '1.2.0', notas: '1.2.0\nNovo recurso' });
  ee.emit('update-downloaded', { version: '1.3.0' });
  assert.deepEqual(a.situacao(), { estado: 'pronta', versaoNova: '1.3.0' });
});

test('reiniciar instala sem mostrar o instalador e abre o app de novo', () => {
  const { ee, a, chamadas } = falso();
  ee.emit('update-downloaded', { version: '1.0.1' });
  a.reiniciar();
  assert.deepEqual(chamadas.argumentos, [[true, true]]);
});

test('sem internet vira sem-conexao e vai para o log', () => {
  const { ee, a, logs } = falso();
  ee.emit('error', new Error('net::ERR_INTERNET_DISCONNECTED'));
  assert.deepEqual(a.situacao(), { estado: 'sem-conexao' });
  assert.equal(logs.length, 1);
});

test('outro erro vira erro e vai para o log', () => {
  const { ee, a, logs } = falso();
  ee.emit('error', new Error('Cannot parse releases feed'));
  assert.equal(a.situacao().estado, 'erro');
  assert.equal(logs.length, 1);
});

test('nenhuma versão nova volta para atualizado', () => {
  const { ee, a } = falso();
  ee.emit('checking-for-update');
  assert.deepEqual(a.situacao(), { estado: 'procurando' });
  ee.emit('update-not-available', { version: '1.0.0' });
  assert.deepEqual(a.situacao(), { estado: 'atualizado', versao: '1.0.0' });
});

test('reiniciar só instala quando há versão pronta', () => {
  const { ee, a, chamadas } = falso();
  a.reiniciar();
  assert.equal(chamadas.reiniciar, 0);
  ee.emit('update-downloaded', { version: '1.0.1' });
  a.reiniciar();
  assert.equal(chamadas.reiniciar, 1);
});

test('procurarAgora chama o autoUpdater e falha não escapa', async () => {
  const { au, a, chamadas, logs } = falso();
  await a.procurarAgora();
  assert.equal(chamadas.procurar, 1);
  au.checkForUpdates = async () => {
    throw new Error('getaddrinfo ENOTFOUND github.com');
  };
  await a.procurarAgora();
  assert.deepEqual(a.situacao(), { estado: 'sem-conexao' });
  assert.ok(logs.length >= 1);
});
