import type { Aviso } from '../compartilhado/api.ts';
import { botao, el, pedirConfiguracao } from './utilidades.ts';

const ALTURA = 40;

interface Acao {
  rotulo: string;
  principal?: boolean;
  aoClicar: () => void;
}

/** Uma faixa por vez, logo abaixo da barra, empurrando a guia para baixo (como no Chrome). */
function mostrar(tipo: Aviso['tipo'], texto: string, acoes: Acao[], aoDispensar: () => void): void {
  const raiz = document.getElementById('faixa')!;
  const fechar = () => {
    raiz.hidden = true;
    raiz.replaceChildren();
    void window.navegador.alturaDaFaixa(0);
  };
  const conteudo = el('div', `faixa faixa--${tipo}`);
  conteudo.setAttribute('role', 'alert');
  const mensagem = el('span', 'faixa__texto', texto);
  mensagem.title = texto;
  conteudo.append(mensagem);
  for (const a of acoes) {
    conteudo.append(botao(a.rotulo, `botao botao--pequeno${a.principal ? ' botao--principal' : ''}`, () => {
      fechar();
      a.aoClicar();
    }));
  }
  const x = botao('✕', 'botao-icone faixa__fechar', () => {
    fechar();
    aoDispensar();
  });
  x.setAttribute('aria-label', 'Dispensar');
  conteudo.append(x);
  raiz.replaceChildren(conteudo);
  raiz.hidden = false;
  void window.navegador.alturaDaFaixa(ALTURA);
}

export function mostrarAviso(aviso: Aviso): void {
  const texto = aviso.titulo ? `${aviso.titulo}. ${aviso.texto}` : aviso.texto;
  const acoes: Acao[] = aviso.acao ? [{ rotulo: aviso.acao.rotulo, principal: true, aoClicar: () => pedirConfiguracao(aviso.acao!.pedido) }] : [];
  mostrar(aviso.tipo, texto, acoes, () => undefined);
}

export function ligarFaixa(): void {
  window.navegador.aoAvisar(mostrarAviso);
}
