/**
 * Quem desenha a moldura da janela. O app não imita o macOS: segue o sistema de quem usa.
 * - Windows: controles nativos sobre a barra de guias (sempre à direita, como no Windows).
 * - Linux e outros: moldura do próprio sistema, que respeita o lado e o tema configurados
 *   no KDE, no GNOME etc.
 */
export type Moldura = 'sistema' | 'sobreposta';

export interface OpcoesDaMoldura {
  frame?: boolean;
  titleBarStyle?: 'hidden';
  titleBarOverlay?: { color: string; symbolColor: string; height: number };
}

/** Mesma altura da barra de guias (`--altura-barra`). */
const ALTURA_DA_BARRA = 44;

/** Cores de `--barra` e `--texto` em `tokens.css`, para os controles se fundirem à barra. */
const CORES = {
  escuro: { color: '#15212c', symbolColor: '#eff5f8' },
  claro: { color: '#f8fafb', symbolColor: '#192b39' },
} as const;

export function molduraDa(plataforma: string): Moldura {
  return plataforma === 'win32' ? 'sobreposta' : 'sistema';
}

export function opcoesDaMoldura(moldura: Moldura, tema: 'claro' | 'escuro'): OpcoesDaMoldura {
  if (moldura === 'sistema') return { frame: true };
  return { titleBarStyle: 'hidden', titleBarOverlay: { ...CORES[tema], height: ALTURA_DA_BARRA } };
}
