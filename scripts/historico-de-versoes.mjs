import { readFileSync, writeFileSync } from 'node:fs';

const ARQUIVO = 'CHANGELOG.md';

export function lerHistorico(changelog) {
  return changelog.split(/^## /m).flatMap((secao) => {
    const [cabecalho, ...linhas] = secao.split(/\r?\n/);
    const entrada = /^\[(\d+\.\d+\.\d+(?:-[\w.-]+)?)\](?: - (\d{4}-\d{2}-\d{2}))?\s*$/.exec(cabecalho);
    return entrada ? [{ versao: entrada[1], data: entrada[2] ?? null, notas: linhas.join('\n').trim() }] : [];
  });
}

export function notasDoElectron(versao, chromium) {
  const runtime = '- Electron atualizado para a versão ' + versao;
  return chromium ? runtime + ', com Chromium ' + chromium + '.' : runtime + ', com a versão correspondente do Chromium.';
}

export function registrarVersaoDoElectron(chromium) {
  const { version, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
  const changelog = readFileSync(ARQUIVO, 'utf8');
  if (lerHistorico(changelog).some((entrada) => entrada.versao === version)) return;

  const data = new Date().toISOString().slice(0, 10);
  const primeiroTitulo = /^## \[\d+\.\d+\.\d+/m.exec(changelog);
  if (!primeiroTitulo) throw new Error('Nenhuma versão encontrada no changelog.');
  const { index } = primeiroTitulo;
  const entrada = '## [' + version + '] - ' + data + '\n\n' + notasDoElectron(devDependencies.electron, chromium);
  writeFileSync(ARQUIVO, changelog.slice(0, index) + entrada + '\n\n' + changelog.slice(index));
}
