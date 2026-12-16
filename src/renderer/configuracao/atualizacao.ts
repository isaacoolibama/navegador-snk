import type { SituacaoDaAtualizacao } from '../../main/dados/modelo.ts';
import { TEXTOS } from '../textos.ts';
import { confirmarSobreAGuia } from '../confirmacao.ts';
import { NOME_DO_APP } from '../../compartilhado/marca.ts';
import { notasDaVersao } from '../notasDeVersao.ts';
import { botao, el } from '../utilidades.ts';
import { registrarPainel } from './modal.ts';
import { mostrarAviso } from '../faixa.ts';
import { abrirCaixaDaBarra } from '../caixaDaBarra.ts';

const T = TEXTOS.atualizacao;

function texto(s: SituacaoDaAtualizacao): string {
  switch (s.estado) {
    case 'atualizado': return T.atualizado;
    case 'procurando': return T.procurando;
    case 'baixando': return T.baixando(s.progresso);
    case 'pronta': return T.pronta(s.versaoNova);
    case 'sem-conexao': return T.semConexao;
    case 'erro': return s.mensagem;
  }
}

function linha(rotulo: string, valor: string): HTMLElement {
  const l = el('div', 'linha');
  l.append(el('span', 'linha__rotulo', rotulo), el('span', 'linha__valor', valor));
  return l;
}

async function painel(): Promise<HTMLElement> {
  const [{ situacao, ativa }, versao] = await Promise.all([window.navegador.atualizacao(), window.navegador.versaoDoApp()]);
  const p = el('div', 'painel');
  p.append(el('p', 'painel__explicacao', ativa ? T.explicacao : T.inativa));
  const lista = el('div', 'lista');
  lista.append(linha(T.versaoAtual, versao), linha(T.situacao, texto(situacao)));
  const acoes = el('div', 'painel__acoes');
  const reabrir = () => document.dispatchEvent(new CustomEvent('navegador:abrir-configuracao', { detail: { painel: 'atualizacao' } }));
  if (situacao.estado === 'pronta') {
    acoes.append(botao(T.reiniciar, 'botao botao--principal', () => void window.navegador.reiniciarParaAtualizar()));
  } else {
    const procurar = botao(T.procurar, 'botao', () => void window.navegador.procurarAtualizacao().then(reabrir));
    procurar.disabled = !ativa || situacao.estado === 'procurando' || situacao.estado === 'baixando';
    acoes.append(procurar);
  }
  p.append(lista);
  if (situacao.estado === 'pronta' && situacao.notas) {
    p.append(el('h3', 'notas-de-versao__titulo', T.oQueMudou), notasDaVersao(situacao.versaoNova, situacao.notas));
  }
  p.append(acoes);
  return p;
}

/** Pergunta uma vez se reinicia agora, com a guia da base ao fundo. */
async function perguntarReinicio(s: Extract<SituacaoDaAtualizacao, { estado: 'pronta' }>): Promise<void> {
  const detalhes = s.notas ? el('div') : undefined;
  if (detalhes && s.notas) detalhes.append(el('h3', 'notas-de-versao__titulo', T.oQueMudou), notasDaVersao(s.versaoNova, s.notas));
  const agora = await confirmarSobreAGuia({
    titulo: T.perguntaTitulo, texto: T.perguntaTexto(s.versaoNova), detalhes,
    botao: T.reiniciar, cancelar: T.depois, focarCancelar: true,
  });
  if (agora) await window.navegador.reiniciarParaAtualizar();
}

function abrirPainel(): void {
  document.dispatchEvent(new CustomEvent('navegador:abrir-configuracao', { detail: { painel: 'atualizacao' } }));
}

/** Caixa da versão, aberta pelo botão da barra: mostra a versão, já procura uma nova e diz o resultado. */
let fecharCaixa: (() => void) | null = null;
let atualizarCaixa: ((s: SituacaoDaAtualizacao) => void) | null = null;

let ultimaSituacao: SituacaoDaAtualizacao | null = null;

export async function abrirCaixaDaVersao(botaoDaBarra: HTMLElement, versaoAtual: string): Promise<void> {
  if (fecharCaixa) return fecharCaixa();
  const consulta = await window.navegador.atualizacao();
  const { ativa } = consulta;
  // A barra já recebeu o evento mais recente; a caixa mostra o mesmo estado que ela.
  const situacao = ultimaSituacao ?? consulta.situacao;
  const { caixa, fechar } = await abrirCaixaDaBarra(botaoDaBarra, T.caixaTitulo, 'caixa-versao', () => {
    fecharCaixa = null;
    atualizarCaixa = null;
  });

  const icone = el('img', 'caixa-versao__icone');
  icone.src = 'imagens/icone.png';
  icone.alt = '';
  const cabecalho = el('div', 'caixa-versao__cabecalho');
  const nomes = el('div');
  nomes.append(el('p', 'caixa-versao__nome', NOME_DO_APP), el('p', 'caixa-versao__versao', T.naBarra(versaoAtual)));
  cabecalho.append(icone, nomes);
  const situacaoEl = el('div', 'caixa-versao__situacao');
  situacaoEl.setAttribute('role', 'status');
  caixa.append(cabecalho, situacaoEl);

  let verificando = false;
  const desenhar = (s: SituacaoDaAtualizacao) => {
    situacaoEl.replaceChildren();
    situacaoEl.dataset.estado = verificando || s.estado === 'procurando' ? 'procurando' : s.estado;
    if (s.estado === 'baixando') {
      const barra = el('div', 'caixa-versao__progresso');
      barra.style.setProperty('--progresso', `${s.progresso}%`);
      situacaoEl.append(el('p', 'caixa-versao__texto', T.encontrada(s.versaoNova, s.progresso)), barra);
      return;
    }
    if (s.estado === 'pronta') {
      situacaoEl.append(el('p', 'caixa-versao__texto', T.prontaCaixa(s.versaoNova)));
      if (s.notas) situacaoEl.append(el('h3', 'notas-de-versao__titulo', T.oQueMudou), notasDaVersao(s.versaoNova, s.notas));
      situacaoEl.append(botao(T.reiniciar, 'botao botao--principal', () => void window.navegador.reiniciarParaAtualizar()));
      return;
    }
    if (!ativa) {
      situacaoEl.append(el('p', 'caixa-versao__texto', T.inativa));
      return;
    }
    if (verificando || s.estado === 'procurando') {
      situacaoEl.append(el('span', 'caixa-versao__indicador'), el('p', 'caixa-versao__texto', T.verificando));
      return;
    }
    const resultado = s.estado === 'atualizado' ? T.maisRecente : texto(s);
    situacaoEl.append(el('p', 'caixa-versao__texto', resultado), botao(T.procurar, 'botao botao--pequeno', () => void procurar()));
  };
  const procurar = async () => {
    verificando = true;
    desenhar({ estado: 'procurando' });
    try {
      await window.navegador.procurarAtualizacao();
    } finally {
      verificando = false;
      if (atualizarCaixa) desenhar((await window.navegador.atualizacao()).situacao);
    }
  };

  fecharCaixa = fechar;
  atualizarCaixa = (s) => {
    if (!verificando) desenhar(s);
  };
  desenhar(situacao);
  // Abrir já procura, salvo quando há download em andamento ou versão pronta.
  if (ativa && situacao.estado !== 'baixando' && situacao.estado !== 'pronta' && situacao.estado !== 'procurando') void procurar();
}

/**
 * Estado da versão no botão do menu da barra. Download: anel de progresso; pronta: ponto.
 * O texto completo e a caixa ficam no menu.
 */
function indicadorNaBarra(versaoAtual: string): (s: SituacaoDaAtualizacao) => void {
  const b = document.getElementById('botao-menu-barra') as HTMLButtonElement;
  const anel = el('span', 'menu-barra__anel');
  anel.setAttribute('aria-hidden', 'true');
  b.append(anel);
  // Espelho oculto: testes e o rodapé do menu leem o mesmo estado.
  const espelho = document.getElementById('versao-app') as HTMLButtonElement;
  espelho.replaceChildren(el('span', 'versao__texto', T.naBarra(versaoAtual)));
  return (s) => {
    ultimaSituacao = s;
    b.dataset.estado = s.estado;
    espelho.dataset.estado = s.estado;
    const dica =
      s.estado === 'baixando' ? T.dicaBaixando(s.versaoNova, s.progresso) : s.estado === 'pronta' ? T.dicaPronta(s.versaoNova) : TEXTOS.barra.menu;
    if (s.estado === 'baixando' || s.estado === 'pronta') {
      b.title = dica;
      b.setAttribute('aria-label', dica);
    } else {
      b.title = TEXTOS.barra.menu;
      b.setAttribute('aria-label', TEXTOS.barra.menu);
    }
    anel.style.setProperty('--progresso', `${s.estado === 'baixando' ? s.progresso : 0}%`);
  };
}

export function ligarAtualizacao(): void {
  registrarPainel('atualizacao', T.titulo, painel, 'versoes');
  const avisarFalha = (erro: unknown) => {
    console.error(erro);
    mostrarAviso({ tipo: 'erro', texto: T.erroAviso });
  };
  let filaDeAvisos = window.navegador.novidadesDaVersao().then(async (novidades) => {
    if (!novidades) return;
    await confirmarSobreAGuia({
      titulo: T.novidadesInstaladas(novidades.versao),
      detalhes: notasDaVersao(novidades.versao, novidades.notas),
      botao: T.fecharNovidades,
      cancelar: false,
    });
    await window.navegador.confirmarNovidadesDaVersao();
  }).catch(avisarFalha);
  void Promise.all([window.navegador.versaoDoApp(), window.navegador.atualizacao()]).then(([versao, { situacao }]) => {
    const aplicar = indicadorNaBarra(versao);
    aplicar(situacao);
    window.navegador.aoMudarAtualizacao((s) => {
      const acabouDeBaixar = s.estado === 'pronta' && document.getElementById('botao-menu-barra')?.dataset.estado !== 'pronta';
      aplicar(s);
      atualizarCaixa?.(s);
      if (acabouDeBaixar && !fecharCaixa) {
        filaDeAvisos = filaDeAvisos.then(() => perguntarReinicio(s)).catch(avisarFalha);
      }
      if (document.querySelector('.folha [aria-current] .icone--atualizacao')) abrirPainel();
    });
  });
}
