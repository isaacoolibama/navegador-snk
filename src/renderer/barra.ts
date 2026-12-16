import type { GuiaParaTela } from '../main/dados/modelo.ts';
import { abrirCaixaDaBarra } from './caixaDaBarra.ts';
import { marcarGuiaAtivaNoMenu } from './menuBarra.ts';
import { TEXTOS } from './textos.ts';
import { el, textoDoIcone } from './utilidades.ts';

const T = TEXTOS.barra;
/** Guia encolhe até este mínimo para caber mais uma; acima disso, preenche a faixa. */
const LARGURA_MINIMA = 148;
const LARGURA_MAXIMA = 220;
const FOLGA_ENTRE_GUIAS = 6;

let guiasAtuais: GuiaParaTela[] = [];
let ativaIdAtual: string | null = null;
let fecharMenuMais: (() => void) | null = null;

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

/** Quantas guias cabem e com que largura, preenchendo a faixa sem vão. */
export function layoutDasGuias(larguraDisponivel: number, total: number): { capacidade: number; largura: number } {
  if (total <= 0 || larguraDisponivel <= 0) return { capacidade: 0, largura: LARGURA_MINIMA };
  const capacidade = Math.min(
    total,
    Math.max(1, Math.floor((larguraDisponivel + FOLGA_ENTRE_GUIAS) / (LARGURA_MINIMA + FOLGA_ENTRE_GUIAS))),
  );
  const preenchida = Math.floor((larguraDisponivel - (capacidade - 1) * FOLGA_ENTRE_GUIAS) / capacidade);
  // Com guias ocultas, preenche a faixa toda (sem vão). Sem overflow, não estica além do máximo.
  const largura =
    capacidade < total
      ? Math.max(LARGURA_MINIMA, preenchida)
      : Math.min(LARGURA_MAXIMA, Math.max(LARGURA_MINIMA, preenchida));
  return { capacidade, largura };
}

export function capacidadeDeGuias(larguraDisponivel: number, total: number): number {
  return layoutDasGuias(larguraDisponivel, total).capacidade;
}

/**
 * Janela contígua na ordem das guias; a ativa permanece na faixa.
 * Evita puxar a ativa para o fim e deixar um vão no meio.
 */
export function particionarGuias(guias: GuiaParaTela[], ativaId: string | null, capacidade: number): {
  visiveis: GuiaParaTela[];
  ocultas: GuiaParaTela[];
} {
  if (guias.length <= capacidade) return { visiveis: [...guias], ocultas: [] };
  const idx = ativaId ? guias.findIndex((g) => g.id === ativaId) : -1;
  let inicio = 0;
  if (idx >= capacidade) inicio = idx - capacidade + 1;
  const visiveis = guias.slice(inicio, inicio + capacidade);
  const ids = new Set(visiveis.map((g) => g.id));
  return { visiveis, ocultas: guias.filter((g) => !ids.has(g.id)) };
}

function montarGuia(g: GuiaParaTela, ativaId: string | null, largura: number): HTMLElement {
  const classes = ['guia'];
  if (g.carregando) classes.push('guia--carregando');
  if (g.borda) classes.push('guia--borda');
  const botao = el('div', classes.join(' '));
  botao.style.width = `${largura}px`;
  botao.style.setProperty('--cor-da-guia', g.cor);
  botao.setAttribute('role', 'tab');
  botao.tabIndex = 0;
  botao.dataset.guiaId = g.id;
  botao.dataset.titulo = g.titulo;
  botao.title = g.titulo;
  botao.setAttribute('aria-selected', String(g.id === ativaId));

  const fechar = el('button', 'guia__fechar', '✕');
  fechar.type = 'button';
  fechar.setAttribute('aria-label', T.fecharGuia(g.titulo));
  fechar.addEventListener('click', (e) => {
    e.stopPropagation();
    void window.navegador.fecharGuia(g.id);
  });

  const corpo = el('span', 'guia__corpo');
  corpo.append(el('span', 'guia__titulo', g.nomeDaBase));
  if (g.nomeDoUsuario) corpo.append(el('span', 'guia__usuario', g.nomeDoUsuario));
  botao.append(logoPequeno(g, 'guia__logo'), corpo, fechar);
  botao.addEventListener('click', () => void window.navegador.ativarGuia(g.id));
  botao.addEventListener('auxclick', (e) => {
    if (e.button === 1) void window.navegador.fecharGuia(g.id);
  });
  botao.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') void window.navegador.ativarGuia(g.id);
  });
  return botao;
}

function montarItemDoMenu(g: GuiaParaTela, ativaId: string | null, aoFechar: () => void): HTMLElement {
  const item = el('button', `mais-guias__item${g.id === ativaId ? ' mais-guias__item--ativa' : ''}`);
  item.type = 'button';
  item.title = g.titulo;
  const textos = el('span', 'mais-guias__textos');
  textos.append(el('span', 'mais-guias__nome', g.nomeDaBase));
  if (g.nomeDoUsuario) textos.append(el('span', 'mais-guias__usuario', g.nomeDoUsuario));
  const fechar = el('button', 'mais-guias__fechar', '✕');
  fechar.type = 'button';
  fechar.setAttribute('aria-label', T.fecharGuia(g.titulo));
  fechar.addEventListener('click', (e) => {
    e.stopPropagation();
    void window.navegador.fecharGuia(g.id);
  });
  item.append(logoPequeno(g, 'mais-guias__logo'), textos, fechar);
  item.addEventListener('click', () => {
    aoFechar();
    void window.navegador.ativarGuia(g.id);
  });
  return item;
}

async function abrirMenuMais(ocultas: GuiaParaTela[], ativaId: string | null, ancora: HTMLElement): Promise<void> {
  if (fecharMenuMais) {
    fecharMenuMais();
    return;
  }
  const { caixa, fechar } = await abrirCaixaDaBarra(ancora, T.maisGuiasN(ocultas.length), 'caixa-mais-guias', () => {
    fecharMenuMais = null;
    ancora.setAttribute('aria-expanded', 'false');
  });
  fecharMenuMais = fechar;
  ancora.setAttribute('aria-expanded', 'true');
  const lista = el('div', 'mais-guias__lista');
  const colunas = Math.min(3, Math.max(1, ocultas.length));
  lista.style.gridTemplateColumns = `repeat(${colunas}, 200px)`;
  lista.append(...ocultas.map((g) => montarItemDoMenu(g, ativaId, fechar)));
  caixa.replaceChildren(lista);
}

function atualizarFaixa(): void {
  const lista = document.getElementById('lista-de-guias')!;
  const botaoMais = document.getElementById('botao-mais-guias') as HTMLButtonElement;
  const nav = document.querySelector('.guias') as HTMLElement;
  const casa = document.getElementById('botao-inicio')!;
  marcarGuiaAtivaNoMenu(ativaIdAtual !== null);
  mostrarTransicao(guiasAtuais.find((g) => g.id === ativaIdAtual));
  if (ativaIdAtual === null) casa.setAttribute('aria-current', 'page');
  else casa.removeAttribute('aria-current');

  const { capacidade, largura } = layoutDasGuias(nav.clientWidth, guiasAtuais.length);
  const { visiveis, ocultas } = particionarGuias(guiasAtuais, ativaIdAtual, capacidade);
  const larguraLista =
    visiveis.length === 0 ? 0 : visiveis.length * largura + (visiveis.length - 1) * FOLGA_ENTRE_GUIAS;
  lista.style.width = `${larguraLista}px`;
  lista.replaceChildren(...visiveis.map((g) => montarGuia(g, ativaIdAtual, largura)));

  if (ocultas.length === 0) {
    botaoMais.hidden = true;
    fecharMenuMais?.();
  } else {
    botaoMais.hidden = false;
    botaoMais.title = T.maisGuiasN(ocultas.length);
    botaoMais.setAttribute('aria-label', T.maisGuiasN(ocultas.length));
    botaoMais.onclick = () => void abrirMenuMais(ocultas, ativaIdAtual, botaoMais);
  }
}

export function renderizarGuias(guias: GuiaParaTela[], ativaId: string | null): void {
  guiasAtuais = guias;
  ativaIdAtual = ativaId;
  fecharMenuMais?.();
  atualizarFaixa();
}

function ligarControlesDaJanela(): void {
  const grupo = document.getElementById('controles-janela')!;
  const maximizar = document.getElementById('botao-maximizar')!;
  void window.navegador.controlesNaBarra().then((naBarra) => {
    grupo.hidden = !naBarra;
    if (!naBarra) return;
    document.getElementById('botao-minimizar')!.addEventListener('click', () => void window.navegador.minimizarJanela());
    maximizar.addEventListener('click', () => void window.navegador.alternarMaximizarJanela());
    document.getElementById('botao-fechar')!.addEventListener('click', () => void window.navegador.fecharJanela());
    const marcar = (maximizada: boolean) => {
      document.documentElement.dataset.maximizada = maximizada ? '1' : '0';
      maximizar.dataset.estado = maximizada ? 'maximizada' : 'normal';
      maximizar.setAttribute('aria-label', maximizada ? 'Restaurar' : 'Maximizar');
      maximizar.title = maximizada ? 'Restaurar' : 'Maximizar';
    };
    window.navegador.aoMudarMaximizada(marcar);
  });
}

export function ligarBarra(): void {
  document.getElementById('botao-inicio')!.addEventListener('click', () => void window.navegador.irParaInicio());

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

  const nav = document.querySelector('.guias')!;
  new ResizeObserver(() => {
    if (guiasAtuais.length) atualizarFaixa();
  }).observe(nav);

  ligarControlesDaJanela();
  window.navegador.aoMudarGuias(renderizarGuias);
}
