// Empacota main, preloads e interface com o esbuild e copia os arquivos estáticos.
import { build } from 'esbuild';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { lerHistorico, notasDoElectron } from './historico-de-versoes.mjs';

// Versão do TypeScript usado no build, exibida no Sobre.
const versaoDoTypeScript = JSON.parse(readFileSync('node_modules/typescript/package.json', 'utf8')).version;

const { version, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
const historico = lerHistorico(readFileSync('CHANGELOG.md', 'utf8'));
const atual = historico.find((entrada) => entrada.versao === version);
const notas = atual?.notas || notasDoElectron(devDependencies.electron);
if (!atual) historico.unshift({ versao: version, data: null, notas });

const comum = { bundle: true, sourcemap: true, logLevel: 'warning', target: 'es2023' };

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await writeFile('dist/release-notes.md', `${notas}\n`);
await build({ ...comum, entryPoints: ['src/main/main.ts'], outfile: 'dist/main/main.cjs', platform: 'node', format: 'cjs', external: ['electron', 'electron-updater'] });
for (const nome of ['interface', 'base']) {
  if (existsSync(`src/preload/${nome}.ts`)) {
    await build({ ...comum, entryPoints: [`src/preload/${nome}.ts`], outfile: `dist/preload/${nome}.cjs`, platform: 'node', format: 'cjs', external: ['electron'] });
  }
}
if (existsSync('src/renderer/app.ts')) {
  await build({ ...comum, entryPoints: ['src/renderer/app.ts'], outfile: 'dist/renderer/app.js', platform: 'browser', format: 'esm', define: { __VERSAO_DO_TYPESCRIPT__: JSON.stringify(versaoDoTypeScript), __HISTORICO_DE_VERSOES__: JSON.stringify(historico) } });
  await mkdir('dist/renderer', { recursive: true });
  for (const item of ['index.html', 'estilo.css', 'tokens.css', 'fontes', 'imagens']) {
    if (existsSync(`src/renderer/${item}`)) await cp(`src/renderer/${item}`, `dist/renderer/${item}`, { recursive: true });
  }
}
