import { NOME_DO_APP } from '../compartilhado/marca.ts';
import type { SituacaoDaAtualizacao } from './dados/modelo.ts';

export interface NotificacaoDoSistema {
  titulo: string;
  texto: string;
  aoClicar: () => void;
}

export interface DependenciasDoAviso {
  janelaEmFoco: () => boolean;
  mostrar: (n: NotificacaoDoSistema) => void;
  reiniciar: () => void;
}

/**
 * Versão nova baixada com o app em segundo plano: avisa pela notificação do sistema, e o clique
 * reinicia e atualiza. Com a janela em foco, a pergunta do próprio app já aparece; o sistema não
 * repete. Cada versão é avisada uma vez.
 */
export function avisoDeAtualizacao(d: DependenciasDoAviso): (s: SituacaoDaAtualizacao) => void {
  let avisada: string | null = null;
  return (s) => {
    if (s.estado !== 'pronta' || avisada === s.versaoNova) return;
    avisada = s.versaoNova;
    if (d.janelaEmFoco()) return;
    d.mostrar({
      titulo: `Versão ${s.versaoNova} pronta`,
      texto: `Clique para reiniciar o ${NOME_DO_APP} e concluir a atualização.`,
      aoClicar: d.reiniciar,
    });
  };
}
