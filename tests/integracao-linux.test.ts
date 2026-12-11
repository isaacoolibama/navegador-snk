import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { conteudoDoAtalho, comandoDoApp, registrarNoSistema } from '../src/main/integracaoLinux.ts';

test('o atalho liga a janela (navegador-snk) ao ícone e ao comando', () => {
  const t = conteudoDoAtalho('"/opt/navegador-snk.AppImage" %U');
  assert.match(t, /^\[Desktop Entry\]$/m);
  assert.match(t, /^Name=Navegador SNK$/m);
  assert.match(t, /^Exec="\/opt\/navegador-snk.AppImage" %U$/m);
  assert.match(t, /^Icon=navegador-snk$/m);
  assert.match(t, /^StartupWMClass=navegador-snk$/m);
});

test('comando: AppImage quando existe; senão o Electron com a pasta do app', () => {
  assert.equal(comandoDoApp({ appImage: '/home/x/navegador-snk.AppImage', executavel: '/tmp/.mount/navegador-snk', empacotado: true, raiz: '/r' }), '"/home/x/navegador-snk.AppImage" %U');
  assert.equal(comandoDoApp({ executavel: '/p/node_modules/electron/dist/electron', empacotado: false, raiz: '/p' }), '"/p/node_modules/electron/dist/electron" "/p"');
});

test('comando: sem FUSE, o atalho mantém a AppImage no modo que extrai ao abrir', () => {
  assert.equal(
    comandoDoApp({ appImage: '/home/x/navegador-snk.AppImage', semFuse: true, executavel: '/tmp/x/navegador-snk', empacotado: true, raiz: '/r' }),
    'env APPIMAGE_EXTRACT_AND_RUN=1 "/home/x/navegador-snk.AppImage" %U',
  );
});

test('registra atalho e ícone e não regrava o que já está igual', async () => {
  const home = await mkdtemp(join(tmpdir(), 'nsnk-home-'));
  const icone = join(home, 'icone.png');
  await writeFile(icone, 'png');
  const atalho = join(home, '.local/share/applications/navegador-snk.desktop');
  assert.equal(await registrarNoSistema(home, icone, '"/a" %U'), true);
  assert.match(await readFile(atalho, 'utf8'), /^Exec="\/a" %U$/m);
  assert.equal(await readFile(join(home, '.local/share/icons/hicolor/256x256/apps/navegador-snk.png'), 'utf8'), 'png');
  const antes = (await stat(atalho)).mtimeMs;
  assert.equal(await registrarNoSistema(home, icone, '"/a" %U'), false);
  assert.equal((await stat(atalho)).mtimeMs, antes);
});
