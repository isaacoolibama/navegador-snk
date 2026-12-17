import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  blocoDeNovidadesDoElectron,
  inserirNovidadeNoFonte,
  itemDeNovidadeDoElectron,
  lerHistorico,
  normalizarChromium,
  notasDoElectron,
  registrarVersaoDoElectron,
} from '../scripts/historico-de-versoes.mjs';

test('normalizarChromium extrai só a linha da versão', () => {
  assert.equal(normalizarChromium('156.0.8078.157'), '156.0.8078.157');
  assert.equal(normalizarChromium('Downloading Electron binary...\n156.0.8078.157\n'), '156.0.8078.157');
  assert.equal(normalizarChromium('lixo'), null);
});

test('notasDoElectron menciona Electron e Chromium', () => {
  assert.equal(
    notasDoElectron('45.8.1', '156.0.8078.157'),
    '- Electron atualizado para a versão 45.8.1, com Chromium 156.0.8078.157.',
  );
  assert.equal(
    notasDoElectron('45.8.1', 'Downloading...\n156.0.8078.157'),
    '- Electron atualizado para a versão 45.8.1, com Chromium 156.0.8078.157.',
  );
});

test('item de novidade do Electron evita jargão na tela e traz as versões', () => {
  const item = itemDeNovidadeDoElectron('45.8.1', '156.0.8078.157');
  assert.equal(item.icone, 'atualizacao');
  assert.equal(item.titulo, 'Motor do navegador');
  assert.match(item.texto, /45\.8\.1/);
  assert.match(item.texto, /156\.0\.8078\.157/);
});

test('inserirNovidadeNoFonte coloca a versão nova no topo da lista', () => {
  const fonte = `export const NOVIDADES: readonly VersaoComNovidades[] = [
  {
    versao: '1.3.0',
    data: '2026-12-17',
    secoes: [],
  },
];
`;
  const bloco = blocoDeNovidadesDoElectron({
    versao: '1.3.1',
    data: '2026-12-17',
    versaoElectron: '45.8.1',
    chromium: '156.0.8078.157',
  });
  const atualizado = inserirNovidadeNoFonte(fonte, bloco);
  assert.match(atualizado, /versao: '1\.3\.1'/);
  assert.ok(atualizado.indexOf('1.3.1') < atualizado.indexOf('1.3.0'));
});

test('registrarVersaoDoElectron grava changelog e novidades juntos', () => {
  const pasta = mkdtempSync(join(tmpdir(), 'nsnk-historico-'));
  const changelog = join(pasta, 'CHANGELOG.md');
  const novidades = join(pasta, 'novidades.ts');
  const packageJson = join(pasta, 'package.json');

  writeFileSync(packageJson, JSON.stringify({
    version: '1.3.1',
    devDependencies: { electron: '45.8.1' },
  }));
  writeFileSync(changelog, '# Changelog\n\n## [Unreleased]\n\n## [1.3.0] - 2026-12-17\n\n- nota antiga.\n');
  writeFileSync(novidades, `export const NOVIDADES: readonly VersaoComNovidades[] = [
  {
    versao: '1.3.0',
    data: '2026-12-17',
    secoes: [],
  },
];
`);

  assert.equal(registrarVersaoDoElectron('156.0.8078.157', { changelog, novidades, packageJson }), true);
  assert.equal(registrarVersaoDoElectron('156.0.8078.157', { changelog, novidades, packageJson }), false);

  const historico = lerHistorico(readFileSync(changelog, 'utf8'));
  assert.equal(historico[0]?.versao, '1.3.1');
  assert.match(historico[0]?.notas ?? '', /45\.8\.1/);

  const fonte = readFileSync(novidades, 'utf8');
  assert.match(fonte, /versao: '1\.3\.1'/);
  assert.match(fonte, /Motor do navegador/);
  assert.ok(fonte.indexOf('1.3.1') < fonte.indexOf('1.3.0'));
});
