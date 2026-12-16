/**
 * Preload da interface do app: expõe `window.navegador` e nada mais. Cada função é um canal
 * `navegador:<nome>` tratado em `src/main/ipc.ts`.
 */
import { contextBridge, ipcRenderer } from 'electron';
import type { ApiDoNavegador } from '../compartilhado/api.ts';

function evento(nome: string) {
  return (cb: (...args: never[]) => void) => {
    ipcRenderer.on(`navegador:evento:${nome}`, (_e, ...args) => (cb as (...a: unknown[]) => void)(...args));
  };
}

const api: ApiDoNavegador = {
  versaoDoApp: () => ipcRenderer.invoke('navegador:versaoDoApp'),
  versoesDaPlataforma: () => ipcRenderer.invoke('navegador:versoesDaPlataforma'),
  listarBases: () => ipcRenderer.invoke('navegador:listarBases'),
  novaJanela: () => ipcRenderer.invoke('navegador:novaJanela'),
  abrirBase: (baseId) => ipcRenderer.invoke('navegador:abrirBase', baseId),
  abrirPerfil: (baseId, usuarioId) => ipcRenderer.invoke('navegador:abrirPerfil', baseId, usuarioId),
  ativarGuia: (id) => ipcRenderer.invoke('navegador:ativarGuia', id),
  fecharGuia: (id) => ipcRenderer.invoke('navegador:fecharGuia', id),
  limparERecarregarBase: () => ipcRenderer.invoke('navegador:limparERecarregarBase'),
  irParaInicio: () => ipcRenderer.invoke('navegador:irParaInicio'),
  buscarNaPagina: (texto, paraTras) => ipcRenderer.invoke('navegador:buscarNaPagina', texto, paraTras),
  pararBusca: () => ipcRenderer.invoke('navegador:pararBusca'),
  temaAtual: () => ipcRenderer.invoke('navegador:temaAtual'),
  definirTema: (tema) => ipcRenderer.invoke('navegador:definirTema', tema),
  temaResolvido: () => ipcRenderer.invoke('navegador:temaResolvido'),
  aoMudarTemaResolvido: evento('temaResolvido'),
  controlesNaBarra: () => ipcRenderer.invoke('navegador:controlesNaBarra'),
  minimizarJanela: () => ipcRenderer.invoke('navegador:minimizarJanela'),
  alternarMaximizarJanela: () => ipcRenderer.invoke('navegador:alternarMaximizarJanela'),
  fecharJanela: () => ipcRenderer.invoke('navegador:fecharJanela'),
  aoMudarMaximizada: evento('maximizada'),
  estiloDaGuiaAtiva: () => ipcRenderer.invoke('navegador:estiloDaGuiaAtiva'),
  definirEstiloDaGuiaAtiva: (estilo) => ipcRenderer.invoke('navegador:definirEstiloDaGuiaAtiva', estilo),
  aoMudarEstiloDaGuiaAtiva: evento('estiloDaGuiaAtiva'),
  cofreDisponivel: () => ipcRenderer.invoke('navegador:cofreDisponivel'),
  salvarBase: (entrada) => ipcRenderer.invoke('navegador:salvarBase', entrada),
  excluirBase: (id) => ipcRenderer.invoke('navegador:excluirBase', id),
  limparCredenciais: (id) => ipcRenderer.invoke('navegador:limparCredenciais', id),
  capturarGuia: () => ipcRenderer.invoke('navegador:capturarGuia'),
  modalAberto: (aberto) => ipcRenderer.invoke('navegador:modalAberto', aberto),
  aoAbrirConfiguracao: evento('abrirConfiguracao'),
  alturaDaFaixa: (altura) => ipcRenderer.invoke('navegador:alturaDaFaixa', altura),
  responderSenha: (id, salvar) => ipcRenderer.invoke('navegador:responderSenha', id, salvar),
  confirmacaoAberta: (aberto) => ipcRenderer.invoke('navegador:confirmacaoAberta', aberto),
  aoAvisar: evento('avisar'),
  aoPerguntarSenha: evento('perguntarSenha'),
  wcDetalhes: () => ipcRenderer.invoke('navegador:wcDetalhes'),
  religarWc: () => ipcRenderer.invoke('navegador:religarWc'),
  reinstalarWc: () => ipcRenderer.invoke('navegador:reinstalarWc'),
  wcInstaladorOficial: () => ipcRenderer.invoke('navegador:wcInstaladorOficial'),
  abrirDownloadOficial: (qual) => ipcRenderer.invoke('navegador:abrirDownloadOficial', qual),
  wcEscolherPasta: () => ipcRenderer.invoke('navegador:wcEscolherPasta'),
  aoMudarWc: evento('wc'),
  atualizacao: () => ipcRenderer.invoke('navegador:atualizacao'),
  novidadesDaVersao: () => ipcRenderer.invoke('navegador:novidadesDaVersao'),
  confirmarNovidadesDaVersao: () => ipcRenderer.invoke('navegador:confirmarNovidadesDaVersao'),
  procurarAtualizacao: () => ipcRenderer.invoke('navegador:procurarAtualizacao'),
  reiniciarParaAtualizar: () => ipcRenderer.invoke('navegador:reiniciarParaAtualizar'),
  aoMudarAtualizacao: evento('atualizacao'),
  aoMudarGuias: evento('guias'),
  aoMudarBases: evento('bases'),
  aoPedirBusca: evento('buscar'),
};

contextBridge.exposeInMainWorld('navegador', api);
