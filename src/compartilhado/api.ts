/**
 * Contrato entre a interface do app e o processo principal (`window.navegador`).
 * Só tipos: importado pelo preload e pela interface.
 */
import type { BaseParaTela, EntradaDeBase, EstiloDaGuiaAtiva, GuiaParaTela, SituacaoDaAtualizacao, SituacaoDoWc, Tema } from '../main/dados/modelo.ts';
import type { DetalhesDoWc } from '../main/webconnection/gerenciador.ts';


export type ResultadoDoSalvar = { ok: true; base: BaseParaTela } | { ok: false; mensagens: string[] };

export interface PedidoDeConfiguracao {
  baseId?: string;
  nova?: boolean;
  painel?: 'aparencia' | 'webconnection' | 'atualizacao' | 'versoes' | 'sobre';
}

export interface Aviso {
  tipo: 'info' | 'aviso' | 'erro';
  titulo?: string;
  texto: string;
  acao?: { rotulo: string; pedido: PedidoDeConfiguracao };
}

export interface PerguntaDeSenha {
  id: string;
  texto: string;
}

export interface VersoesDaPlataforma {
  electron: string;
  chromium: string;
  node: string;
}

export type DownloadOficial = 'instalador' | 'central';
export type EscolhaDePastaDoWc = { estado: 'cancelado' } | { estado: 'invalida' } | { estado: 'salva'; pasta: string };

export interface ApiDoNavegador {
  versaoDoApp(): Promise<string>;
  /** Versões do Electron, do Chromium embutido e do Node.js em execução, para o Sobre. */
  versoesDaPlataforma(): Promise<VersoesDaPlataforma>;
  listarBases(): Promise<BaseParaTela[]>;
  novaJanela(): Promise<void>;
  abrirBase(baseId: string): Promise<void>;
  abrirPerfil(baseId: string, usuarioId: string): Promise<void>;
  ativarGuia(id: string): Promise<void>;
  fecharGuia(id: string): Promise<void>;
  limparERecarregarBase(): Promise<void>;
  irParaInicio(): Promise<void>;
  buscarNaPagina(texto: string, paraTras: boolean): Promise<void>;
  pararBusca(): Promise<void>;
  temaAtual(): Promise<Tema>;
  definirTema(tema: Tema): Promise<void>;
  /** Tema em uso depois de aplicar a escolha sobre o tema do sistema. */
  temaResolvido(): Promise<'claro' | 'escuro'>;
  aoMudarTemaResolvido(cb: (tema: 'claro' | 'escuro') => void): void;
  /** No Linux a barra desenha min/max/fechar; no Windows o sistema os sobrepõe. */
  controlesNaBarra(): Promise<boolean>;
  minimizarJanela(): Promise<void>;
  alternarMaximizarJanela(): Promise<void>;
  fecharJanela(): Promise<void>;
  aoMudarMaximizada(cb: (maximizada: boolean) => void): void;
  estiloDaGuiaAtiva(): Promise<EstiloDaGuiaAtiva>;
  definirEstiloDaGuiaAtiva(estilo: EstiloDaGuiaAtiva): Promise<void>;
  aoMudarEstiloDaGuiaAtiva(cb: (estilo: EstiloDaGuiaAtiva) => void): void;
  cofreDisponivel(): Promise<boolean>;
  salvarBase(entrada: EntradaDeBase): Promise<ResultadoDoSalvar>;
  excluirBase(id: string): Promise<void>;
  /** Apaga as senhas salvas e as sessões da base e fecha as guias dela; mantém a base e os usuários. */
  limparCredenciais(baseId: string): Promise<void>;
  /** Foto da guia ativa (data URL) enquanto ela está à vista; null sem guia ou já escondida. */
  capturarGuia(): Promise<string | null>;
  /** A guia ativa sai de cena (a view fica acima do HTML) enquanto a Configuração está aberta. */
  modalAberto(aberto: boolean): Promise<void>;
  aoAbrirConfiguracao(cb: (pedido: PedidoDeConfiguracao) => void): void;
  /** Faixa de aviso abaixo da barra: a guia desce essa altura. */
  alturaDaFaixa(altura: number): Promise<void>;
  responderSenha(id: string, salvar: boolean): Promise<void>;
  /** A guia ativa sai de cena enquanto uma pergunta ou caixa da barra está aberta. */
  confirmacaoAberta(aberto: boolean): Promise<void>;
  aoAvisar(cb: (aviso: Aviso) => void): void;
  aoPerguntarSenha(cb: (p: PerguntaDeSenha) => void): void;
  wcDetalhes(): Promise<DetalhesDoWc>;
  religarWc(): Promise<void>;
  reinstalarWc(): Promise<void>;
  /** Instalador oficial mais recente para este sistema; null sem internet. O endereço fica no main. */
  wcInstaladorOficial(): Promise<{ versao: string; sistema: 'Windows' | 'Linux' } | null>;
  /** Abre no navegador do sistema um endereço oficial escolhido pelo processo principal. */
  abrirDownloadOficial(qual: DownloadOficial): Promise<void>;
  wcEscolherPasta(): Promise<EscolhaDePastaDoWc>;
  aoMudarWc(cb: (s: SituacaoDoWc) => void): void;
  /** `ativa` é falso fora do app instalado (desenvolvimento): não há o que procurar. */
  atualizacao(): Promise<{ situacao: SituacaoDaAtualizacao; ativa: boolean }>;
  novidadesDaVersao(): Promise<{ versao: string; notas: string } | null>;
  confirmarNovidadesDaVersao(): Promise<void>;
  procurarAtualizacao(): Promise<void>;
  reiniciarParaAtualizar(): Promise<void>;
  aoMudarAtualizacao(cb: (s: SituacaoDaAtualizacao) => void): void;
  aoMudarGuias(cb: (guias: GuiaParaTela[], ativaId: string | null) => void): void;
  aoMudarBases(cb: () => void): void;
  aoPedirBusca(cb: () => void): void;
}

declare global {
  interface Window {
    navegador: ApiDoNavegador;
  }
}
