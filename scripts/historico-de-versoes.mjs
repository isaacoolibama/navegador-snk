import { readFileSync, writeFileSync } from 'node:fs';

const CHANGELOG = 'CHANGELOG.md';
const NOVIDADES = 'src/renderer/dados/novidades.ts';

export function lerHistorico(changelog) {
  return changelog.split(/^## /m).flatMap((secao) => {
    const [cabecalho, ...linhas] = secao.split(/\r?\n/);
    const entrada = /^\[(\d+\.\d+\.\d+(?:-[\w.-]+)?)\](?: - (\d{4}-\d{2}-\d{2}))?\s*$/.exec(cabecalho);
    return entrada ? [{ versao: entrada[1], data: entrada[2] ?? null, notas: linhas.join('\n').trim() }] : [];
  });
}

/** Aceita só `1.2.3` (ou com mais segmentos); ignora ruído de download/log. */
export function normalizarChromium(chromium) {
  if (chromium == null || chromium === '') return null;
  const candidata = String(chromium)
    .split(/\r?\n/)
    .map((linha) => linha.trim())
    .find((linha) => /^\d+(?:\.\d+)+$/.test(linha));
  return candidata ?? null;
}

function complementoDoChromium(chromium) {
  const chrome = normalizarChromium(chromium);
  return chrome ? `com Chromium ${chrome}` : 'com a versão correspondente do Chromium';
}

export function notasDoElectron(versao, chromium) {
  return `- Electron atualizado para a versão ${versao}, ${complementoDoChromium(chromium)}.`;
}

/** Texto da aba Versões / modal de novidades para bump automático do Electron. */
export function itemDeNovidadeDoElectron(versaoElectron, chromium) {
  return {
    icone: 'atualizacao',
    titulo: 'Motor do navegador',
    texto: `Atualizado para a versão ${versaoElectron}, ${complementoDoChromium(chromium)}.`,
  };
}

function aspasSimples(valor) {
  return "'" + String(valor).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
}

export function blocoDeNovidadesDoElectron({ versao, data, versaoElectron, chromium }) {
  const item = itemDeNovidadeDoElectron(versaoElectron, chromium);
  return `  {
    versao: ${aspasSimples(versao)},
    data: ${aspasSimples(data)},
    secoes: [
      {
        titulo: 'Alterações',
        itens: [
          {
            icone: ${aspasSimples(item.icone)},
            titulo: ${aspasSimples(item.titulo)},
            texto: ${aspasSimples(item.texto)},
          },
        ],
      },
    ],
  },`;
}

export function inserirNovidadeNoFonte(fonte, bloco) {
  const ancora = 'export const NOVIDADES: readonly VersaoComNovidades[] = [';
  const indice = fonte.indexOf(ancora);
  if (indice < 0) throw new Error('Lista NOVIDADES não encontrada em novidades.ts.');
  const inserirEm = indice + ancora.length;
  return fonte.slice(0, inserirEm) + '\n' + bloco + fonte.slice(inserirEm);
}

export function registrarVersaoDoElectron(chromium, caminhos = {}) {
  const arquivoChangelog = caminhos.changelog ?? CHANGELOG;
  const arquivoNovidades = caminhos.novidades ?? NOVIDADES;
  const arquivoPacote = caminhos.packageJson ?? 'package.json';

  const { version, devDependencies } = JSON.parse(readFileSync(arquivoPacote, 'utf8'));
  const changelog = readFileSync(arquivoChangelog, 'utf8');
  if (lerHistorico(changelog).some((entrada) => entrada.versao === version)) return false;

  const fonte = readFileSync(arquivoNovidades, 'utf8');
  if (fonte.includes(`versao: '${version}'`) || fonte.includes(`versao: "${version}"`)) {
    throw new Error(`A versão ${version} já está em novidades.ts, mas ainda não no changelog.`);
  }

  const data = new Date().toISOString().slice(0, 10);
  const primeiroTitulo = /^## \[\d+\.\d+\.\d+/m.exec(changelog);
  if (!primeiroTitulo) throw new Error('Nenhuma versão encontrada no changelog.');
  const versaoElectron = devDependencies.electron;
  const entrada = `## [${version}] - ${data}\n\n${notasDoElectron(versaoElectron, chromium)}`;
  const novidadesAtualizadas = inserirNovidadeNoFonte(
    fonte,
    blocoDeNovidadesDoElectron({ versao: version, data, versaoElectron, chromium }),
  );
  writeFileSync(arquivoChangelog, changelog.slice(0, primeiroTitulo.index) + entrada + '\n\n' + changelog.slice(primeiroTitulo.index));
  writeFileSync(arquivoNovidades, novidadesAtualizadas);
  return true;
}
