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
      const id = (entrada as EntradaDeBase | null)?.id;
      const antes = (typeof id === 'string' && repo.obter(id)?.usuarios.map((u) => u.id)) || [];
      const base = await repo.salvar(entrada as EntradaDeBase);
      // Usuário excluído do cadastro não deixa a sessão do Sankhya gravada neste computador.
      const removidos = antes.filter((u) => !base.usuarios.some((b) => b.id === u));
      if (removidos.length) await guias.limparSessoesDosPerfis(base.id, removidos);
      avisarBases();
      return { ok: true, base: paraTela(base, logoUrl(base.id)) };
    } catch (erro) {
      if (erro instanceof EntradaInvalidaError) return { ok: false, mensagens: erro.mensagens };
      throw erro;
    }
  });
  tratar(janela, 'excluirBase', async (id) => {
    const baseId = texto(id, 'id');
    await guias.limparSessoesDaBase(baseId, repo.obter(baseId)?.usuarios.map((u) => u.id) ?? []);
    await repo.excluir(baseId);
    avisarBases();
  });
  /** Para notebook compartilhado: apaga senhas e sessões da base; a base e os usuários ficam. */
  tratar(janela, 'limparCredenciais', async (id) => {
    const base = repo.obter(texto(id, 'id'));
    if (!base) throw new Error('Base não encontrada.');
    await guias.limparSessoesDaBase(base.id, base.usuarios.map((u) => u.id));
    await repo.apagarSenhas(base.id);
    registrar('info', 'Credenciais da base apagadas', { base: base.url });
    avisarBases();
  });
  /** Foto para o fundo dos modais; a guia continua à vista até a interface pedir para escondê-la. */
  tratar(janela, 'capturarGuia', () =>
    guias.capturarAtivaVisivel().catch((erro: unknown) => {
      registrar('aviso', 'Não foi possível capturar a guia para o fundo do modal', erro);
      return null;
    }),
  );
  /** A Configuração aberta esconde a guia ativa: a view fica acima do HTML. */
  tratar(janela, 'modalAberto', (aberto) => {
    if (typeof aberto !== 'boolean') throw new Error('Estado do modal inválido.');
    guias.esconderAtiva(aberto);
  });
}
