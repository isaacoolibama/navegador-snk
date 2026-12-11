import { app, ipcMain, type BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { paraTela, type EntradaDeBase } from './dados/modelo.ts';
import { EntradaInvalidaError } from './dados/repositorio.ts';
import type { Cofre } from './cofre.ts';
import type { RepositorioDeBases } from './dados/repositorio.ts';
import type { GerenciadorDeGuias } from './guias.ts';
import { registrar } from './log.ts';

export interface DependenciasDoIpc {
  janela: BrowserWindow;
  repo: RepositorioDeBases;
  guias: GerenciadorDeGuias;
  logoUrl: (baseId: string) => string | null;
}

function texto(v: unknown, campo: string): string {
  if (typeof v !== 'string' || !v) throw new Error(`Parâmetro inválido: ${campo}`);
  return v;
}

/** Registra um canal só para a janela do app: pedidos de outra origem são recusados. */
export function tratar(janela: BrowserWindow, canal: string, fn: (...args: unknown[]) => unknown): void {
  ipcMain.handle(`navegador:${canal}`, async (e: IpcMainInvokeEvent, ...args: unknown[]) => {
    if (e.sender !== janela.webContents || e.senderFrame !== janela.webContents.mainFrame) throw new Error('Origem não autorizada.');
    try {
      return await fn(...args);
    } catch (erro) {
      registrar('erro', `Falha no canal ${canal}`, erro);
      throw erro;
    }
  });
}

export function enviar(janela: BrowserWindow, evento: string, ...args: unknown[]): void {
  if (!janela.isDestroyed()) janela.webContents.send(`navegador:evento:${evento}`, ...args);
}

export function registrarIpcDasGuias({ janela, repo, guias, logoUrl }: DependenciasDoIpc): void {
  tratar(janela, 'versaoDoApp', () => app.getVersion());
  tratar(janela, 'versoesDaPlataforma', () => ({ electron: process.versions.electron, chromium: process.versions.chrome, node: process.versions.node }));
  tratar(janela, 'listarBases', () => repo.listar().map((b) => paraTela(b, logoUrl(b.id))));
  tratar(janela, 'abrirBase', (baseId) => { guias.abrir(texto(baseId, 'baseId'), null); });
  tratar(janela, 'abrirPerfil', (baseId, usuarioId) => {
    guias.abrir(texto(baseId, 'baseId'), texto(usuarioId, 'usuarioId'));
  });
  tratar(janela, 'ativarGuia', (id) => guias.ativar(texto(id, 'id')));
  tratar(janela, 'fecharGuia', (id) => guias.fechar(texto(id, 'id')));
  tratar(janela, 'irParaInicio', () => guias.ativar(null));
  tratar(janela, 'alturaDaFaixa', (altura) => guias.definirFaixa(typeof altura === 'number' ? altura : 0));
  tratar(janela, 'buscarNaPagina', (busca, paraTras) => {
    const wc = guias.guiaAtiva()?.view.webContents;
    if (wc && typeof busca === 'string' && busca) wc.findInPage(busca, { forward: paraTras !== true, findNext: true });
  });
  tratar(janela, 'pararBusca', () => guias.guiaAtiva()?.view.webContents.stopFindInPage('clearSelection'));
  guias.aoMudar((lista, ativa) => enviar(janela, 'guias', lista, ativa));
}

/** Cadastro de bases pelo modal de configuração. */
export function registrarIpcDaConfiguracao({ janela, repo, guias, logoUrl }: DependenciasDoIpc, cofre: Cofre): void {
  const avisarBases = () => {
    enviar(janela, 'bases');
    guias.avisar();
  };
  tratar(janela, 'cofreDisponivel', () => cofre.disponivel());
  tratar(janela, 'salvarBase', async (entrada) => {
    try {
      const base = await repo.salvar(entrada as EntradaDeBase);
      avisarBases();
      return { ok: true, base: paraTela(base, logoUrl(base.id)) };
    } catch (erro) {
      if (erro instanceof EntradaInvalidaError) return { ok: false, mensagens: erro.mensagens };
      throw erro;
    }
  });
  tratar(janela, 'excluirBase', async (id) => {
    const baseId = texto(id, 'id');
    guias.fecharDaBase(baseId);
    await repo.excluir(baseId);
    avisarBases();
  });
  /** Abrir o modal esconde a guia ativa (a view fica acima do HTML) e devolve a captura dela para o fundo. */
  tratar(janela, 'modalAberto', async (aberto) => {
    if (aberto !== true) {
      guias.esconderAtiva(false);
      return null;
    }
    const wc = guias.guiaAtiva()?.view.webContents;
    const captura = wc ? (await wc.capturePage()).toDataURL() : null;
    guias.esconderAtiva(true);
    return captura;
  });
}
