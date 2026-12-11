import type { SituacaoDoWc } from '../../main/dados/modelo.ts';
import { confirmar } from '../confirmacao.ts';
import { TEXTOS } from '../textos.ts';
import { botao, el } from '../utilidades.ts';
import { registrarPainel } from './modal.ts';
import { abrirCaixaDaBarra } from '../caixaDaBarra.ts';

const T = TEXTOS.wc;

export function textoDaSituacao(s: SituacaoDoWc): string {
  switch (s.estado) {
    case 'ligado': return T.ligado;
    case 'parado': return T.parado;
    case 'iniciando': return T.iniciando;
    case 'baixando': return T.baixando(s.progresso);
    case 'instalando': return T.instalando;
    case 'aguardando-instalador': return T.aguardandoInstalador;
    case 'sem-conexao': return T.semConexao;
    case 'erro': return s.mensagem;
  }
}

function cor(s: SituacaoDoWc): 'verde' | 'cinza' | 'ambar' | 'vermelho' {
  if (s.estado === 'ligado') return 'verde';
  if (s.estado === 'parado') return 'cinza';
  if (s.estado === 'erro' || s.estado === 'sem-conexao') return 'vermelho';
  return 'ambar';
}

const ESTADOS_COM_INSTRUCAO: SituacaoDoWc['estado'][] = ['baixando', 'aguardando-instalador', 'sem-conexao', 'erro'];
/** Em andamento: iniciar ou reinstalar agora repetiria o que já está acontecendo. */
const ESTADOS_EM_ANDAMENTO: SituacaoDoWc['estado'][] = ['iniciando', 'baixando', 'instalando', 'aguardando-instalador'];

function linha(rotulo: string, valor: string, classe = ''): HTMLElement {
  const l = el('div', 'linha');
  l.append(el('span', 'linha__rotulo', rotulo), el('span', `linha__valor ${classe}`.trim(), valor));
  return l;
}

function logoOficial(classe: string): HTMLImageElement {
  // Ícone oficial do Web Connection (marca da Sankhya).
  const logo = el('img', classe);
  logo.src = 'imagens/webconnection.png';
  logo.alt = '';
  return logo;
}

/** Desenha de novo o lugar onde o conteúdo está: a caixa da barra ou o painel da Configuração. */
type Redesenhar = () => void;

function redesenharNaConfiguracao(): void {
  document.dispatchEvent(new CustomEvent('navegador:abrir-configuracao', { detail: { painel: 'webconnection' } }));
}

function cabecalho(s: SituacaoDoWc): HTMLElement {
  const topo = el('div', 'wc__cabecalho');
  const textos = el('div', 'wc__textos');
  const titulo = el('div', 'wc__titulo');
  const curto = T.curto[s.estado];
  const selo = el('span', 'selo', curto.charAt(0).toUpperCase() + curto.slice(1));
  selo.dataset.cor = cor(s);
  titulo.append(el('h3', 'wc__nome', T.nome), selo);
  textos.append(titulo, el('p', 'wc__descricao', T.explicacao));
  topo.append(logoOficial('wc__logo'), textos);
  return topo;
}

function linhaDaInstalacao(pasta: string | null, aviso: HTMLElement, redesenhar: Redesenhar): HTMLElement {
  const l = el('div', 'linha');
  const valor = el('span', `linha__valor${pasta ? ' linha__valor--mono' : ''}`, pasta ?? T.naoLocalizada);
  const escolher = botao(pasta ? T.alterarPasta : T.escolherPasta, 'botao botao--pequeno', async () => {
    const r = await window.navegador.wcEscolherPasta();
    if (r.estado === 'invalida') aviso.textContent = T.pastaInvalida;
    if (r.estado === 'salva') redesenhar();
  });
  l.append(el('span', 'linha__rotulo', T.instalacao), valor, escolher);
  return l;
}

function linhaDeDownload(titulo: string, detalhe: string, acao: HTMLButtonElement | null): { linha: HTMLElement; detalhe: HTMLElement } {
  const l = el('div', 'linha linha--download');
  const textos = el('span', 'linha__textos');
  const sub = el('span', 'linha__dica', detalhe);
  textos.append(el('span', 'linha__rotulo linha__rotulo--livre', titulo), sub);
  l.append(textos);
  if (acao) l.append(acao);
  return { linha: l, detalhe: sub };
}

function abrirDownload(qual: 'instalador' | 'central', aviso: HTMLElement): void {
  window.navegador.abrirDownloadOficial(qual).catch(() => (aviso.textContent = T.falhaAoAbrir));
}

function secaoDeDownloads(aviso: HTMLElement): HTMLElement {
  const secao = el('section');
  const lista = el('div', 'lista');
  const instalador = linhaDeDownload(T.instalador, T.instaladorConsultando, null);
  const central = linhaDeDownload(T.central, T.centralEndereco, botao(T.abrir, 'botao botao--pequeno', () => abrirDownload('central', aviso)));
  lista.append(instalador.linha, central.linha);
  secao.append(el('h3', 'grupo', T.downloadsTitulo), lista);
  // A listagem oficial pode demorar: o painel abre na hora e a linha se completa depois.
  void window.navegador.wcInstaladorOficial().then((i) => {
    if (!i) {
      instalador.detalhe.textContent = T.instaladorSemInternet;
      return;
    }
    instalador.linha.querySelector('.linha__rotulo')!.textContent = T.instaladorPara(i.sistema);
    instalador.detalhe.textContent = T.instaladorVersao(i.versao);
    instalador.linha.append(botao(T.baixar, 'botao botao--pequeno', () => abrirDownload('instalador', aviso)));
  });
  return secao;
}

async function painel(redesenhar: Redesenhar): Promise<HTMLElement> {
  const d = await window.navegador.wcDetalhes();
  const s = d.situacao;
  const p = el('div', 'painel painel--wc');
  const aviso = el('p', 'painel__aviso');
  aviso.setAttribute('role', 'status');
  p.append(cabecalho(s));
  // Estados com instrução ou progresso dizem, abaixo do cabeçalho, o que está acontecendo.
  if (ESTADOS_COM_INSTRUCAO.includes(s.estado)) p.append(el('p', 'painel__estado', textoDaSituacao(s)));

  const lista = el('div', 'lista');
  if (s.estado === 'ligado') lista.append(linha(T.versao, s.versao), linha(T.origem, s.nossa ? T.peloApp : T.foraDoApp));
  lista.append(linhaDaInstalacao(d.pasta, aviso, redesenhar));

  const acoes = el('div', 'painel__acoes');
  const emAndamento = ESTADOS_EM_ANDAMENTO.includes(s.estado);
  if (!emAndamento && (s.estado !== 'ligado' || s.nossa)) {
    acoes.append(botao(s.estado === 'ligado' ? T.reiniciar : T.iniciar, 'botao', () => void window.navegador.religarWc().then(redesenhar)));
  }
  // Reinstalar mexe só na instalação do app: vale quando ela está em uso ou quando nada está no ar.
  if (!emAndamento && (d.propria || s.estado !== 'ligado')) {
    acoes.append(botao(T.reinstalar, 'botao', async () => {
      if (await confirmar({ titulo: T.reinstalarTitulo, texto: T.reinstalarTexto, botao: T.reinstalar })) await window.navegador.reinstalarWc();
      redesenhar();
    }));
    if (d.versaoNova && d.propria) acoes.append(botao(T.atualizar(d.versaoNova), 'botao botao--principal', () => void window.navegador.reinstalarWc().then(redesenhar)));
  }
  p.append(lista, aviso);
  if (acoes.childElementCount) p.append(acoes);
  p.append(secaoDeDownloads(aviso));
  return p;
}

/** Caixa do Web Connection, aberta pelo ícone da barra, com o mesmo conteúdo do painel. */
let caixaAberta: { fechar: () => void; redesenhar: Redesenhar } | null = null;

async function abrirCaixaDoWc(ancora: HTMLElement): Promise<void> {
  if (caixaAberta) return caixaAberta.fechar();
  const { caixa, fechar } = await abrirCaixaDaBarra(ancora, T.nome, 'caixa-wc', () => (caixaAberta = null));
  // Estados mudam em sequência (baixando 10%, 20%…): só o desenho mais recente entra na caixa.
  let vez = 0;
  const redesenhar = () => {
    const minha = ++vez;
    void painel(redesenhar).then((conteudo) => {
      if (minha === vez && caixaAberta) caixa.replaceChildren(conteudo);
    }).catch((erro: unknown) => {
      console.error('Falha ao desenhar a caixa do Web Connection', erro);
      if (minha === vez && caixaAberta) caixa.replaceChildren(el('p', 'painel__aviso', T.falhaAoCarregar));
    });
  };
  caixaAberta = { fechar, redesenhar };
  redesenhar();
}

/** Ícone na barra: colorido no ar, cinza fora; ponto âmbar ou vermelho em andamento ou erro. O clique abre a caixa. */
export function ligarWebConnection(): void {
  registrarPainel('webconnection', T.titulo, () => painel(redesenharNaConfiguracao));
  const lugar = document.getElementById('luz-wc')!;
  const b = botao('', 'acao luz', () => void abrirCaixaDoWc(b));
  // Colorido em execução, cinza fora dela.
  const icone = logoOficial('luz__icone');
  const ponto = el('span', 'luz__ponto');
  ponto.setAttribute('aria-hidden', 'true');
  b.append(icone, ponto);
  lugar.replaceWith(b);
  b.id = 'luz-wc';
  const aplicar = (s: SituacaoDoWc) => {
    b.dataset.cor = cor(s);
    const nome = `${T.titulo}: ${T.curto[s.estado]}`;
    b.setAttribute('aria-label', nome);
    b.title = s.estado === 'ligado' ? `${nome} (${s.versao})` : `${nome}. ${textoDaSituacao(s)}`;
    caixaAberta?.redesenhar();
    if (document.querySelector('.folha [aria-current] .icone--webconnection')) redesenharNaConfiguracao();
  };
  window.navegador.aoMudarWc(aplicar);
  void window.navegador.wcDetalhes().then((d) => aplicar(d.situacao));
}
