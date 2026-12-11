import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { NOME_DO_APP } from '../compartilhado/marca.ts';

/**
 * No Linux com Wayland, o KDE e o GNOME ignoram o ícone que a janela informa: buscam o atalho
 * `navegador-snk.desktop` (mesmo nome do `desktopName` do package.json) para pôr o ícone na barra de
 * título e no painel. O app registra esse atalho e o ícone na pasta do usuário ao abrir.
 */
const NOME = 'navegador-snk';

export function conteudoDoAtalho(comando: string): string {
  return [
    '[Desktop Entry]',
    'Type=Application',
    `Name=${NOME_DO_APP}`,
    'Comment=Navegador de bases Sankhya',
    `Exec=${comando}`,
    `Icon=${NOME}`,
    `StartupWMClass=${NOME}`,
    'Categories=Development;',
    'Terminal=false',
    '',
  ].join('\n');
}

/**
 * `semFuse`: o instalador do Linux, sem FUSE no sistema, abre a AppImage com
 * APPIMAGE_EXTRACT_AND_RUN=1; o atalho precisa manter a variável, senão deixa de abrir.
 */
export function comandoDoApp(o: { appImage?: string; semFuse?: boolean; executavel: string; empacotado: boolean; raiz: string }): string {
  if (o.appImage) return `${o.semFuse ? 'env APPIMAGE_EXTRACT_AND_RUN=1 ' : ''}"${o.appImage}" %U`;
  if (o.empacotado) return `"${o.executavel}" %U`;
  return `"${o.executavel}" "${o.raiz}"`;
}

async function igual(caminho: string, conteudo: Buffer | string): Promise<boolean> {
  try {
    const atual = await readFile(caminho);
    return atual.equals(Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(conteudo));
  } catch {
    return false;
  }
}

/** Grava atalho e ícone só quando mudaram. Devolve se gravou algo. */
export async function registrarNoSistema(home: string, iconePng: string, comando: string): Promise<boolean> {
  const atalho = join(home, '.local/share/applications', `${NOME}.desktop`);
  const icone = join(home, '.local/share/icons/hicolor/256x256/apps', `${NOME}.png`);
  const texto = conteudoDoAtalho(comando);
  let gravou = false;
  if (!(await igual(atalho, texto))) {
    await mkdir(dirname(atalho), { recursive: true });
    await writeFile(atalho, texto, { mode: 0o644 });
    gravou = true;
  }
  if (!(await igual(icone, await readFile(iconePng)))) {
    await mkdir(dirname(icone), { recursive: true });
    await copyFile(iconePng, icone);
    gravou = true;
  }
  return gravou;
}
