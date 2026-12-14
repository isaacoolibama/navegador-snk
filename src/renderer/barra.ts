import type { GuiaParaTela } from '../main/dados/modelo.ts';
import { mostrarAviso } from './faixa.ts';
import { TEXTOS } from './textos.ts';
import { el, textoDoIcone } from './utilidades.ts';

/** Logo pequeno da guia: imagem da base ou iniciais sobre a cor. */
export function logoPequeno(guia: Pick<GuiaParaTela, 'logoUrl' | 'cor' | 'nomeDaBase' | 'sigla'>, classe: string): HTMLElement {
  if (guia.logoUrl) {
    const img = document.createElement('img');
    img.className = classe;
    img.src = guia.logoUrl;
    img.alt = '';
    return img;
  }
  const span = document.createElement('span');
  span.className = classe;
  span.style.background = guia.cor;
  span.textContent = textoDoIcone(guia.nomeDaBase, guia.sigla);
  return span;
}

/** Enquanto a guia ativa é limpa e reaberta, cobre o Início com o andamento, no lugar da guia. */
function mostrarTransicao(ativa: GuiaParaTela | undefined): void {
  const transicao = document.getElementById('transicao')!;
  transicao.hidden = !ativa?.limpando;
  if (ativa?.limpando) transicao.querySelector('.transicao__texto')!.textContent = TEXTOS.login.limpando(ativa.nomeDaBase);
}

export function renderizarGuias(guias: GuiaParaTela[], ativaId: string | null): void {
  const lista = document.getElementById('lista-de-guias')!;
  const casa = document.getElementById('botao-inicio')!;
  document.getElementById('botao-recarregar')!.hidden = ativaId === null;
  mostrarTransicao(guias.find((g) => g.id === ativaId));
  if (ativaId === null) casa.setAttribute('aria-current', 'page');
  else casa.removeAttribute('aria-current');
  lista.replaceChildren(
    ...guias.map((g) => {
      const botao = document.createElement('div');
      botao.className = `guia${g.carregando ? ' guia--carregando' : ''}${g.borda ? ' guia--borda' : ''}`;
      botao.style.setProperty('--cor-da-guia', g.cor);
      botao.setAttribute('role', 'tab');
      botao.tabIndex = 0;
      botao.dataset.guiaId = g.id;
      botao.dataset.titulo = g.titulo;
      botao.title = g.titulo;
      botao.setAttribute('aria-selected', String(g.id === ativaId));

      const fechar = document.createElement('button');
      fechar.type = 'button';
      fechar.className = 'guia__fechar';
      fechar.textContent = '✕';
      fechar.setAttribute('aria-label', `Fechar ${g.titulo}`);
      fechar.addEventListener('click', (e) => {
        e.stopPropagation();
        void window.navegador.fecharGuia(g.id);
      });

      const titulo = document.createElement('span');
      titulo.className = 'guia__titulo';
      titulo.textContent = g.nomeDaBase;

      // Duas guias da mesma base só se distinguem pelo usuário.
      const usuario = g.nomeDoUsuario ? [el('span', 'guia__usuario', g.nomeDoUsuario)] : [];
      botao.append(logoPequeno(g, 'guia__logo'), titulo, ...usuario, fechar);
      botao.addEventListener('click', () => void window.navegador.ativarGuia(g.id));
      botao.addEventListener('auxclick', (e) => {
        if (e.button === 1) void window.navegador.fecharGuia(g.id);
      });
      botao.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') void window.navegador.ativarGuia(g.id);
      });
      return botao;
    }),
  );
  // Quando a barra fica cheia, a guia ativa precisa continuar visível após a troca por atalho.
  lista.querySelector('.guia[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

export function ligarBarra(): void {
  document.getElementById('botao-inicio')!.addEventListener('click', () => void window.navegador.irParaInicio());
  document.getElementById('botao-nova-janela')!.addEventListener('click', () => {
    void window.navegador.novaJanela().catch(() => mostrarAviso({ tipo: 'erro', texto: 'Não foi possível abrir uma nova janela.' }));
  });
  const recarregar = document.querySelector<HTMLButtonElement>('#botao-recarregar')!;
  recarregar.addEventListener('click', async () => {
    recarregar.disabled = true;
    try {
      await window.navegador.limparERecarregarBase();
    } catch {
      mostrarAviso({ tipo: 'erro', texto: 'Não foi possível limpar os dados e recarregar a base.' });
    } finally {
      recarregar.disabled = false;
    }
  });

  const busca = document.getElementById('busca') as HTMLFormElement;
  const campo = document.getElementById('busca-texto') as HTMLInputElement;
  window.navegador.aoPedirBusca(() => {
    busca.hidden = false;
    campo.select();
    campo.focus();
  });
  busca.addEventListener('submit', (e) => {
    e.preventDefault();
    void window.navegador.buscarNaPagina(campo.value, false);
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      void window.navegador.buscarNaPagina(campo.value, true);
    } else if (e.key === 'Escape') {
      busca.hidden = true;
      campo.value = '';
      void window.navegador.pararBusca();
    }
  });

  window.navegador.aoMudarGuias(renderizarGuias);
}
