import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
