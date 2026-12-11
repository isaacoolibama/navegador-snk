import type { PedidoDeConfiguracao } from '../../compartilhado/api.ts';
import type { BaseParaTela } from '../../main/dados/modelo.ts';
import { validarEntradaDeBase } from '../../main/dados/modelo.ts';
import { confirmar } from '../confirmacao.ts';
import { logoDaBase } from '../inicio.ts';
import { TEXTOS } from '../textos.ts';
import { botao, el } from '../utilidades.ts';
import { painelAparencia, painelSobre } from './aparencia.ts';
import { assinatura, cabecalhoDaBase, errosPorCampo, formularioDaBase, paraEntrada, rascunhoDe, type ErrosPorCampo, type Rascunho } from './base.ts';

const T = TEXTOS.configuracao;

type Painel = NonNullable<PedidoDeConfiguracao['painel']>;
type Selecao = { tipo: 'base'; id: string } | { tipo: 'nova' } | { tipo: 'painel'; painel: Painel };

/** Painéis do grupo Aplicativo. Outras tarefas registram os seus (Web Connection, Atualização). */
const PAINEIS: { painel: Painel; rotulo: string; criar: () => Promise<HTMLElement> }[] = [
  { painel: 'aparencia', rotulo: T.aparencia, criar: painelAparencia },
  { painel: 'sobre', rotulo: T.sobre, criar: painelSobre },
];

export function registrarPainel(painel: Painel, rotulo: string, criar: () => Promise<HTMLElement>, antesDe: Painel = 'sobre'): void {
  const i = PAINEIS.findIndex((p) => p.painel === antesDe);
  PAINEIS.splice(i < 0 ? PAINEIS.length : i, 0, { painel, rotulo, criar });
}

interface Estado {
  bases: BaseParaTela[];
  cofre: boolean;
  selecao: Selecao;
  rascunho: Rascunho | null;
  original: string;
  erros: ErrosPorCampo;
  falha: string | null;
  busca: string;
}

let estado: Estado | null = null;
let ocupado = false;

const camada = () => document.getElementById('camada-modal')!;

/** Com o modal aberto, o que está por trás sai do Tab e do leitor de tela. Os botões da janela continuam. */
function fundoInerte(inerte: boolean): void {
  for (const seletor of ['#inicio', '.guias', '.acoes', '#busca']) {
    const alvo = document.querySelector<HTMLElement>(seletor);
    if (!alvo) continue;
    alvo.inert = inerte;
    if (inerte) alvo.setAttribute('aria-hidden', 'true');
    else alvo.removeAttribute('aria-hidden');
  }
}

function alterado(): boolean {
  return !!estado?.rascunho && assinatura(estado.rascunho) !== estado.original;
}

function selecionar(s: Selecao): void {
  const e = estado!;
  e.selecao = s;
  e.erros = { outros: [] };
  e.falha = null;
  if (s.tipo === 'painel') {
    e.rascunho = null;
    e.original = '';
    return;
  }
  e.rascunho = rascunhoDe(s.tipo === 'base' ? e.bases.find((b) => b.id === s.id) : undefined);
  e.original = assinatura(e.rascunho);
}

/** Antes de trocar de seleção ou fechar: se houver alteração, pergunta. */
async function podeSair(): Promise<boolean> {
  if (!alterado()) return true;
  return confirmar({ titulo: T.descartarTitulo, texto: T.descartarTexto, botao: T.descartar, cancelar: T.voltar, perigo: true });
}

async function irPara(s: Selecao): Promise<void> {
  if (!(await podeSair())) return;
  selecionar(s);
  await desenhar();
  // O redesenho remove o botão clicado; sem isto o foco cai no body e o Esc deixa de fechar.
  if (!document.querySelector('.folha')?.contains(document.activeElement)) {
    document.querySelector<HTMLElement>('.lateral__item--ativo')?.focus();
  }
}

function itemLateral(rotulo: string, icone: HTMLElement, ativo: boolean, aoClicar: () => void): HTMLElement {
  const b = botao('', `lateral__item${ativo ? ' lateral__item--ativo' : ''}`, aoClicar);
  icone.setAttribute('aria-hidden', 'true');
  b.append(icone, el('span', 'lateral__texto', rotulo));
  if (ativo) b.setAttribute('aria-current', 'true');
  return b;
}

function lateral(): HTMLElement {
  const e = estado!;
  const aside = el('nav', 'lateral');
  aside.setAttribute('aria-label', T.titulo);
  const busca = el('input', 'lateral__busca');
  busca.type = 'search';
  busca.placeholder = T.buscar;
  busca.setAttribute('aria-label', T.buscar);
  busca.value = e.busca;

  const lista = el('div', 'lateral__lista');
  const preencher = () => {
    const termo = e.busca.trim().toLocaleLowerCase('pt-BR');
    const visiveis = e.bases.filter((b) => b.nome.toLocaleLowerCase('pt-BR').includes(termo));
    lista.replaceChildren(
      ...visiveis.map((b) => itemLateral(b.nome, logoDaBase(b, 'logo logo--mini'), e.selecao.tipo === 'base' && e.selecao.id === b.id, () => void irPara({ tipo: 'base', id: b.id }))),
    );
    if (termo && visiveis.length === 0) lista.append(el('p', 'lateral__vazio', T.semResultado));
  };
  busca.addEventListener('input', () => {
    e.busca = busca.value;
    preencher();
  });
  preencher();

  const mais = el('span', 'logo logo--mini logo--mais', '+');
  const aplicativo = PAINEIS.map((p) =>
    itemLateral(p.rotulo, el('span', `icone icone--${p.painel}`), e.selecao.tipo === 'painel' && e.selecao.painel === p.painel, () => void irPara({ tipo: 'painel', painel: p.painel })),
  );
  aside.append(
    busca,
    el('h3', 'lateral__grupo', T.grupoBases),
    lista,
    itemLateral(T.novaBase, mais, e.selecao.tipo === 'nova', () => void irPara({ tipo: 'nova' })),
    el('h3', 'lateral__grupo', T.grupoAplicativo),
    ...aplicativo,
  );
  return aside;
}

function atualizarRodape(): void {
  const salvar = camada().querySelector<HTMLButtonElement>('[data-acao="salvar"]');
  const cancelar = camada().querySelector<HTMLButtonElement>('[data-acao="cancelar"]');
  const mudou = alterado();
  if (salvar) salvar.disabled = !mudou || ocupado;
  if (cancelar) cancelar.disabled = !mudou || ocupado;
}

async function salvar(): Promise<void> {
  const e = estado!;
  if (!e.rascunho || ocupado) return;
  const entrada = paraEntrada(e.rascunho);
  const mensagens = validarEntradaDeBase(entrada);
  if (mensagens.length) {
    e.erros = errosPorCampo(mensagens);
    await desenhar();
    return;
  }
  ocupado = true;
  atualizarRodape();
  try {
    const r = await window.navegador.salvarBase(entrada);
    if (!r.ok) {
      e.erros = errosPorCampo(r.mensagens);
      return;
    }
    e.bases = await window.navegador.listarBases();
    selecionar({ tipo: 'base', id: r.base.id });
  } catch (erro) {
    console.error(erro);
    e.falha = T.falhaAoSalvar;
  } finally {
    ocupado = false;
    await desenhar();
  }
}

async function excluir(): Promise<void> {
  const e = estado!;
  if (e.selecao.tipo !== 'base') return;
  const base = e.bases.find((b) => b.id === (e.selecao as { id: string }).id);
  if (!base) return;
  const ok = await confirmar({ titulo: T.excluirTitulo(base.nome), texto: T.excluirTexto, botao: T.excluirBotao, perigo: true });
  if (!ok) return;
  await window.navegador.excluirBase(base.id);
  e.bases = await window.navegador.listarBases();
  selecionar(e.bases[0] ? { tipo: 'base', id: e.bases[0].id } : { tipo: 'nova' });
  await desenhar();
}

function rodape(): HTMLElement {
  const e = estado!;
  const r = el('footer', 'rodape');
  if (e.selecao.tipo === 'base') r.append(botao(T.excluir, 'botao botao--perigo', () => void excluir()));
  if (e.falha) r.append(el('p', 'rodape__falha', e.falha));
  const cancelar = botao(T.cancelar, 'botao rodape__primeiro', () => {
    selecionar(e.selecao);
    void desenhar();
  });
  cancelar.dataset.acao = 'cancelar';
  const salvarBotao = botao(T.salvar, 'botao botao--principal', () => void salvar());
  salvarBotao.dataset.acao = 'salvar';
  r.append(cancelar, salvarBotao);
  return r;
}

async function conteudo(): Promise<HTMLElement> {
  const e = estado!;
  const secao = el('section', 'conteudo');
  const cabecalho = el('header', 'cabecalho');
  const fechar = botao('', 'botao-icone cabecalho__fechar', () => void fecharConfiguracao());
  fechar.setAttribute('aria-label', T.fechar);
  fechar.textContent = '✕';

  if (e.selecao.tipo === 'painel') {
    const painel = PAINEIS.find((p) => p.painel === (e.selecao as { painel: Painel }).painel)!;
    cabecalho.append(el('h2', 'cabecalho__titulo', painel.rotulo), fechar);
    const corpo = el('div', 'corpo');
    corpo.append(await painel.criar());
    secao.append(cabecalho, corpo);
    return secao;
  }

  const r = e.rascunho!;
  cabecalho.append(cabecalhoDaBase(r), fechar);
  const corpo = el('div', 'corpo');
  corpo.append(formularioDaBase(r, { cofre: e.cofre, erros: e.erros, aoMudar: atualizarRodape, redesenhar: () => void desenhar() }));
  secao.append(cabecalho, corpo, rodape());
  return secao;
}

async function desenhar(): Promise<void> {
  const folha = camada().querySelector('.folha');
  if (!folha || !estado) return;
  const rolagem = folha.querySelector('.corpo')?.scrollTop ?? 0;
  folha.replaceChildren(lateral(), await conteudo());
  const corpo = folha.querySelector('.corpo');
  if (corpo) corpo.scrollTop = rolagem;
  atualizarRodape();
  const erro = folha.querySelector<HTMLElement>('[aria-invalid="true"]');
  erro?.focus();
}

function selecaoInicial(pedido: PedidoDeConfiguracao, bases: BaseParaTela[]): Selecao {
  if (pedido.painel) return { tipo: 'painel', painel: pedido.painel };
  if (pedido.nova || bases.length === 0) return { tipo: 'nova' };
  const id = pedido.baseId && bases.some((b) => b.id === pedido.baseId) ? pedido.baseId : bases[0]!.id;
  return { tipo: 'base', id };
}

export async function abrirConfiguracao(pedido: PedidoDeConfiguracao = {}): Promise<void> {
  if (estado) {
    await irPara(selecaoInicial(pedido, estado.bases));
    return;
  }
  const [captura, bases, cofre] = await Promise.all([window.navegador.modalAberto(true), window.navegador.listarBases(), window.navegador.cofreDisponivel()]);
  estado = { bases, cofre, selecao: { tipo: 'nova' }, rascunho: null, original: '', erros: { outros: [] }, falha: null, busca: '' };
  selecionar(selecaoInicial(pedido, bases));

  const raiz = camada();
  if (captura) {
    const fundo = el('img', 'fundo-captura');
    fundo.id = 'fundo-captura';
    fundo.alt = '';
    fundo.src = captura;
    raiz.append(fundo);
  }
  const veu = el('div', 'veu');
  veu.addEventListener('click', () => void fecharConfiguracao());
  const folha = el('div', 'folha');
  folha.setAttribute('role', 'dialog');
  folha.setAttribute('aria-modal', 'true');
  folha.setAttribute('aria-label', T.titulo);
  folha.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      void fecharConfiguracao();
    }
  });
  raiz.append(veu, folha);
  document.body.classList.add('com-modal');
  fundoInerte(true);
  await desenhar();
  folha.querySelector<HTMLInputElement>('.linha__entrada')?.focus();
}

export async function fecharConfiguracao(): Promise<void> {
  if (!estado || !(await podeSair())) return;
  estado = null;
  camada().replaceChildren();
  document.body.classList.remove('com-modal');
  fundoInerte(false);
  await window.navegador.modalAberto(false);
  document.getElementById('botao-configuracao')?.focus();
}

export function ligarConfiguracao(): void {
  document.getElementById('botao-configuracao')!.addEventListener('click', () => void abrirConfiguracao());
  document.addEventListener('navegador:abrir-configuracao', (e) => void abrirConfiguracao((e as CustomEvent<PedidoDeConfiguracao>).detail));
  window.navegador.aoAbrirConfiguracao((pedido) => void abrirConfiguracao(pedido));
}
