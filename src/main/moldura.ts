/**
 * Moldura unificada: guias e botões da janela na mesma faixa.
 * Windows: botões nativos via titleBarOverlay.
 * Linux: overlay nativo fica miúdo — a barra desenha min/max/fechar.
 */
import type { BrowserWindowConstructorOptions } from 'electron';

export const ALTURA_DA_MOLDURA = 50;

const SOBREPOSICAO = {
  claro: { color: '#f8fafb', symbolColor: '#192b39' },
  escuro: { color: '#15212c', symbolColor: '#eff5f8' },
} as const;

export type TemaDaMoldura = keyof typeof SOBREPOSICAO;

/** No Linux a barra do app desenha os botões; no Windows o sistema os sobrepõe. */
export function controlesNaBarra(plataforma: NodeJS.Platform = process.platform): boolean {
  return plataforma === 'linux';
}

export function opcoesDaMoldura(
  tema: TemaDaMoldura = 'escuro',
  plataforma: NodeJS.Platform = process.platform,
): BrowserWindowConstructorOptions {
  if (controlesNaBarra(plataforma)) {
    // Sem moldura do toolkit: ao maximizar some o arredondamento e a janela encosta nas bordas.
    return { frame: false };
  }
  return {
    frame: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      ...SOBREPOSICAO[tema],
      height: ALTURA_DA_MOLDURA,
    },
  };
}

export function coresDoOverlay(tema: TemaDaMoldura): { color: string; symbolColor: string; height: number } {
  return { ...SOBREPOSICAO[tema], height: ALTURA_DA_MOLDURA };
}
