/**
 * Quem desenha a moldura da janela: o próprio sistema, no Windows e no Linux. Título e botões
 * ficam numa barra própria, acima das guias, no lado e no tema configurados no sistema
 * (Windows, KDE, GNOME etc.). O app não imita o macOS nem desenha controles sobre as guias.
 */
export interface OpcoesDaMoldura {
  frame: true;
}

export function opcoesDaMoldura(): OpcoesDaMoldura {
  return { frame: true };
}
