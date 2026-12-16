import { BrowserWindow, screen } from 'electron';
import { join } from 'node:path';
import { NOME_DO_APP } from '../compartilhado/marca.ts';
import type { PosicaoDaJanela } from './dados/preferencias.ts';
import { coresDoOverlay, opcoesDaMoldura } from './moldura.ts';

const LARGURA_PADRAO = 1280;
const ALTURA_PADRAO = 800;

// Cor de `--fundo` durante a transição entre a moldura nativa e o conteúdo.
export const FUNDO_DA_JANELA = { claro: '#eef3f6', escuro: '#101922' } as const;

export { coresDoOverlay };

/** A posição salva só vale se ainda cair dentro de algum monitor. */
function posicaoValida(p: PosicaoDaJanela | undefined): p is PosicaoDaJanela {
  if (!p) return false;
  return screen.getAllDisplays().some(({ workArea: a }) => p.x < a.x + a.width && p.x + p.largura > a.x && p.y < a.y + a.height && p.y + p.altura > a.y);
}

export function criarJanela(raiz: string, posicao: PosicaoDaJanela | undefined, icone: string, tema: 'claro' | 'escuro'): BrowserWindow {
  const p = posicaoValida(posicao) ? posicao : undefined;
  const janela = new BrowserWindow({
    width: p?.largura ?? LARGURA_PADRAO,
    height: p?.altura ?? ALTURA_PADRAO,
    ...(p ? { x: p.x, y: p.y } : {}),
    minWidth: 900,
    minHeight: 600,
    ...opcoesDaMoldura(tema),
    backgroundColor: FUNDO_DA_JANELA[tema],
    title: NOME_DO_APP,
    icon: icone,
    show: false,
    webPreferences: {
      preload: join(raiz, 'dist/preload/interface.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  if (p?.maximizada) janela.maximize();
  janela.once('ready-to-show', () => janela.show());
  janela.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  janela.webContents.on('will-navigate', (e) => e.preventDefault());
  void janela.loadFile(join(raiz, 'dist/renderer/index.html'));
  return janela;
}

export function posicaoAtual(janela: BrowserWindow): PosicaoDaJanela {
  const b = janela.getNormalBounds();
  return { x: b.x, y: b.y, largura: b.width, altura: b.height, maximizada: janela.isMaximized() };
}
