import { fotoDaGuia, quadroPintado } from './fundoDaGuia.ts';
import { el } from './utilidades.ts';

/**
 * Caixa presa a um botão da barra (versão, Web Connection). A guia da base sai de cena enquanto
 * ela está aberta, porque a view fica acima do HTML; a captura da guia ocupa o lugar dela.
 * Esc ou um clique fora fecham. Só uma caixa fica aberta por vez.
 */
export interface CaixaDaBarra {
  caixa: HTMLElement;
  fechar: () => void;
}

let aberta: CaixaDaBarra | null = null;

export async function abrirCaixaDaBarra(ancora: HTMLElement, rotulo: string, classe: string, aoFechar: () => void): Promise<CaixaDaBarra> {
  aberta?.fechar();
  const fundo = await fotoDaGuia('confirmacao__fundo');
  if (fundo) {
    document.body.append(fundo);
    await quadroPintado();
  }
  await window.navegador.confirmacaoAberta(true);
  const camada = el('div', 'caixa-barra__camada');
  const caixa = el('div', `caixa-barra ${classe}`);
  caixa.setAttribute('role', 'dialog');
  caixa.setAttribute('aria-label', rotulo);
  caixa.tabIndex = -1;
  const borda = ancora.getBoundingClientRect();
  caixa.style.right = `${Math.max(8, window.innerWidth - borda.right)}px`;

  const aoTeclar = (e: KeyboardEvent) => {
    // Uma confirmação aberta por cima da caixa trata o próprio Esc.
    if (e.key !== 'Escape' || document.querySelector('.confirmacao')) return;
    e.stopPropagation();
    fechar();
  };
  const fechar = () => {
    if (aberta !== atual) return;
    aberta = null;
    camada.remove();
    document.removeEventListener('keydown', aoTeclar, true);
    aoFechar();
    ancora.focus();
    // A foto só sai depois que a guia voltou, para a tela inicial não aparecer no meio.
    void window.navegador
      .confirmacaoAberta(false)
      .then(quadroPintado)
      .then(() => fundo?.remove(), (erro: unknown) => {
        fundo?.remove();
        console.error('A guia não voltou a aparecer depois da caixa', erro);
      });
  };
  const atual: CaixaDaBarra = { caixa, fechar };
  camada.addEventListener('click', (e) => {
    if (e.target === camada) fechar();
  });
  document.addEventListener('keydown', aoTeclar, true);
  aberta = atual;

  camada.append(caixa);
  document.body.append(camada);
  caixa.focus();
  return atual;
}
