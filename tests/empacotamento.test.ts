import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ID_DO_APP } from '../src/compartilhado/marca.ts';

const config = readFileSync(new URL('../electron-builder.yml', import.meta.url), 'utf8');
const publicacao = config.slice(config.indexOf('\npublish:'));

// O electron-builder cria a release como rascunho por padrão, e o electron-updater não
// enxerga rascunho: o app instalado nunca veria a versão nova.
test('a publicação no GitHub sai como release, não como rascunho', () => {
  assert.match(publicacao, /^\s+releaseType:\s*release\s*$/m);
});

test('a publicação aponta para o repositório do navegador-snk', () => {
  assert.match(publicacao, /^\s+owner:\s*isaacoolibama\s*$/m);
  assert.match(publicacao, /^\s+repo:\s*navegador-snk\s*$/m);
});

// A página de licença do instalador do Windows abre com o resumo em português e traz o texto
// oficial da GPL; o texto oficial não pode divergir do LICENSE do repositório.
test('a licença do instalador traz o resumo em português e o texto oficial íntegro', () => {
  assert.match(config, /^\s+license:\s*build\/licenca\.txt\s*$/m);
  const licenca = readFileSync(new URL('../build/licenca.txt', import.meta.url));
  assert.deepEqual([...licenca.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'UTF-8 com BOM, para os acentos no instalador');
  const texto = licenca.toString('utf8').replace(/\r\n/g, '\n');
  assert.match(texto, /Resumo em português/);
  const oficial = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.ok(texto.endsWith(oficial));
});

// O Windows só mostra a notificação do app (atualização pronta) se o AppUserModelID do processo
// for o mesmo dos atalhos criados pelo instalador, que vem do appId.
test('o appId do instalador é o mesmo que o app usa nas notificações do Windows', () => {
  assert.match(config, new RegExp(`^appId:\\s*${ID_DO_APP.replace(/\./g, '\\.')}\\s*$`, 'm'));
});
