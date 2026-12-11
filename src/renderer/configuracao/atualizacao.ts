import type { SituacaoDaAtualizacao } from '../../main/dados/modelo.ts';
import { TEXTOS } from '../textos.ts';
import { confirmar } from '../confirmacao.ts';
import { botao, el } from '../utilidades.ts';
import { registrarPainel } from './modal.ts';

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
  p.append(lista, acoes);
  return p;
}

/** Pergunta uma vez se reinicia agora; a guia sai de cena enquanto a pergunta está aberta. */
async function perguntarReinicio(versaoNova: string): Promise<void> {
  await window.navegador.confirmacaoAberta(true);
  try {
    const agora = await confirmar({ titulo: T.perguntaTitulo, texto: T.perguntaTexto(versaoNova), botao: T.reiniciar, cancelar: T.depois });
    if (agora) await window.navegador.reiniciarParaAtualizar();
  } finally {
    await window.navegador.confirmacaoAberta(false);
  }
}

function abrirPainel(): void {
  document.dispatchEvent(new CustomEvent('navegador:abrir-configuracao', { detail: { painel: 'atualizacao' } }));
}

/**
 * Versão sempre à vista na barra. Durante o download, um anel mostra o progresso; com a versão
 * nova baixada, um ponto avisa e o clique pergunta se reinicia. Tudo sem interromper o uso.
 */
function indicadorNaBarra(versaoAtual: string): (s: SituacaoDaAtualizacao) => void {
  const b = document.getElementById('versao-app') as HTMLButtonElement;
  const anel = el('span', 'versao__anel');
  anel.setAttribute('aria-hidden', 'true');
  b.append(anel, el('span', 'versao__texto', T.naBarra(versaoAtual)));
  b.hidden = false;
  let estado: SituacaoDaAtualizacao = { estado: 'atualizado', versao: versaoAtual };
  b.addEventListener('click', () => {
    if (estado.estado === 'pronta') void perguntarReinicio(estado.versaoNova);
    else abrirPainel();
  });
  return (s) => {
    estado = s;
    b.dataset.estado = s.estado;
    const dica =
      s.estado === 'baixando' ? T.dicaBaixando(s.versaoNova, s.progresso) : s.estado === 'pronta' ? T.dicaPronta(s.versaoNova) : T.dicaAtual(versaoAtual);
    b.title = dica;
    b.setAttribute('aria-label', dica);
    anel.style.setProperty('--progresso', `${s.estado === 'baixando' ? s.progresso : 0}%`);
  };
}

export function ligarAtualizacao(): void {
  registrarPainel('atualizacao', T.titulo, painel);
  void Promise.all([window.navegador.versaoDoApp(), window.navegador.atualizacao()]).then(([versao, { situacao }]) => {
    const aplicar = indicadorNaBarra(versao);
    aplicar(situacao);
    window.navegador.aoMudarAtualizacao((s) => {
      const acabouDeBaixar = s.estado === 'pronta' && document.getElementById('versao-app')?.dataset.estado !== 'pronta';
      aplicar(s);
      if (acabouDeBaixar) void perguntarReinicio(s.versaoNova);
      if (document.querySelector('.folha [aria-current] .icone--atualizacao')) abrirPainel();
    });
  });
}
