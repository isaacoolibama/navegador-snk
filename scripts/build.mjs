// Empacota main, preloads e interface com o esbuild e copia os arquivos estáticos.
import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';

// Versão do TypeScript usado no build, exibida no Sobre.
const versaoDoTypeScript = JSON.parse(readFileSync('node_modules/typescript/package.json', 'utf8')).version;

const comum = { bundle: true, sourcemap: true, logLevel: 'warning', target: 'es2023' };

await rm('dist', { recursive: true, force: true });
await build({ ...comum, entryPoints: ['src/main/main.ts'], outfile: 'dist/main/main.cjs', platform: 'node', format: 'cjs', external: ['electron', 'electron-updater'] });
for (const nome of ['interface', 'base']) {
  if (existsSync(`src/preload/${nome}.ts`)) {
    await build({ ...comum, entryPoints: [`src/preload/${nome}.ts`], outfile: `dist/preload/${nome}.cjs`, platform: 'node', format: 'cjs', external: ['electron'] });
  }
}
if (existsSync('src/renderer/app.ts')) {
  await build({ ...comum, entryPoints: ['src/renderer/app.ts'], outfile: 'dist/renderer/app.js', platform: 'browser', format: 'esm', define: { __VERSAO_DO_TYPESCRIPT__: JSON.stringify(versaoDoTypeScript) } });
  await mkdir('dist/renderer', { recursive: true });
  for (const item of ['index.html', 'estilo.css', 'tokens.css', 'fontes', 'imagens']) {
    if (existsSync(`src/renderer/${item}`)) await cp(`src/renderer/${item}`, `dist/renderer/${item}`, { recursive: true });
  }
}
