import { app, BrowserWindow, dialog, Menu, nativeTheme, net, Notification, protocol, shell } from 'electron';
import { join } from 'node:path';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { ID_DO_APP, NOME_DO_APP } from '../compartilhado/marca.ts';
import { criarCofreDeTeste, criarCofreDoSistema } from './cofre.ts';
import { fonteDoTema, gravarPreferencias, lerPreferencias, type Preferencias } from './dados/preferencias.ts';
import { ehEstiloDaGuiaAtiva, type Tema } from './dados/modelo.ts';
import { RepositorioDeBases } from './dados/repositorio.ts';
import { GerenciadorDeGuias } from './guias.ts';
import { enviar, registrarIpcDaConfiguracao, registrarIpcDasGuias, tratar } from './ipc.ts';
import { coresDoOverlay, criarJanela, FUNDO_DA_JANELA, posicaoAtual } from './janela.ts';
import { controlesNaBarra } from './moldura.ts';
import { comandoDoApp, registrarNoSistema } from './integracaoLinux.ts';
import { configurarLog, registrar } from './log.ts';
import { registrarLogin } from './login.ts';
import { Atualizador } from './atualizacao.ts';
import { avisoDeAtualizacao, type NotificacaoDoSistema } from './avisoDeAtualizacao.ts';
import { GerenciadorDoWebConnection } from './webconnection/gerenciador.ts';
import { validarPastaDoWebConnection } from './webconnection/instalacao.ts';
import { executarDeVerdade, procurarWebConnection } from './webconnection/processo.ts';
import { homedir } from 'node:os';
import { caminhoDoLogo } from './logos.ts';

// NSNK_DADOS isola os dados (e as sessões) nos testes de tela.
if (process.env.NSNK_DADOS) app.setPath('userData', process.env.NSNK_DADOS);
const pasta = app.getPath('userData');
// Raiz do projeto a partir de dist/main: vale para `electron .`, para o pacote e para os testes de tela.
const raiz = join(__dirname, '..', '..');
configurarLog(process.env.NSNK_DADOS ? join(pasta, 'logs') : app.getPath('logs'));

// No Windows, sem este ID a notificação sai sem o nome e o ícone do app instalado.
if (process.platform === 'win32') app.setAppUserModelId(ID_DO_APP);

protocol.registerSchemesAsPrivileged([{ scheme: 'navegador-logo', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

process.on('uncaughtException', (erro) => registrar('erro', 'Erro não tratado', erro));
process.on('unhandledRejection', (erro) => registrar('erro', 'Promessa rejeitada sem tratamento', erro));

interface JanelaDoNavegador {
  janela: BrowserWindow;
  guias: GerenciadorDeGuias;
  limparBase: () => Promise<void>;
}

function menuDeAtalhos(janelas: Map<number, JanelaDoNavegador>, abrirNovaJanela: () => void): void {
  const item = (accelerator: string, executar: (contexto: JanelaDoNavegador) => void) => ({
    label: accelerator,
    accelerator,
    click: () => {
      const id = BrowserWindow.getFocusedWindow()?.id;
      const contexto = id === undefined ? undefined : janelas.get(id);
      if (contexto) executar(contexto);
    },
  });
  const recarregar = ({ janela, limparBase }: JanelaDoNavegador) => void limparBase().catch((erro: unknown) => {
    registrar('erro', 'Falha ao limpar os dados da base', erro);
    enviar(janela, 'avisar', { tipo: 'erro', texto: 'Não foi possível limpar os dados e recarregar a base.' });
  });
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: NOME_DO_APP,
        submenu: [
          { label: 'Nova janela', accelerator: 'CmdOrCtrl+N', click: abrirNovaJanela },
          item('CmdOrCtrl+T', ({ guias }) => guias.ativar(null)),
          item('CmdOrCtrl+W', ({ guias }) => {
            const id = guias.ativaId();
            if (id) guias.fechar(id);
          }),
          item('Ctrl+Tab', ({ guias }) => guias.proxima(1)),
          item('Ctrl+Shift+Tab', ({ guias }) => guias.proxima(-1)),
          item('CmdOrCtrl+R', ({ guias }) => guias.guiaAtiva()?.view.webContents.reload()),
          item('Ctrl+F5', recarregar),
          item('Ctrl+Shift+F5', recarregar),
          item('CmdOrCtrl+F', ({ janela }) => enviar(janela, 'buscar')),
          item('CmdOrCtrl+,', ({ janela }) => enviar(janela, 'abrirConfiguracao', {})),
          item('CmdOrCtrl+Shift+I', ({ janela, guias }) => (guias.guiaAtiva()?.view.webContents ?? janela.webContents).toggleDevTools()),
        ],
      },
    ]),
  );
}

/** Central oficial de downloads da Sankhya. Os endereços abertos pelo painel ficam aqui, nunca vêm da interface. */
const CENTRAL_DE_DOWNLOADS_DA_SANKHYA = 'https://downloads.sankhya.com.br/';

/** NSNK_SEM_WC desliga o Web Connection (testes de tela): os canais respondem "parado". */
function ligarWebConnection(prefs: Preferencias, persistir: () => Promise<void>, transmitir: (evento: string, ...args: unknown[]) => void) {
  const plataforma = process.platform === 'win32' ? 'win32' : 'linux';
  const wc = process.env.NSNK_SEM_WC
    ? null
    : new GerenciadorDoWebConnection({
        pastaDeDados: pasta,
        home: homedir(),
        plataforma,
        buscar: fetch,
        executar: executarDeVerdade,
        procurarEmExecucao: () => procurarWebConnection(plataforma),
        pastaEscolhida: () => prefs.pastaDoWebConnection ?? null,
        registrar,
      });
  if (wc) {
    wc.aoMudar((s) => transmitir('wc', s));
    app.once('will-quit', () => wc.encerrarSeNosso());
    void wc.iniciar();
  }
  return (janela: BrowserWindow) => {
    tratar(janela, 'wcDetalhes', () => wc?.detalhes() ?? { situacao: { estado: 'parado' }, pasta: null, versaoNova: null, propria: false });
    tratar(janela, 'religarWc', () => wc?.religar());
    tratar(janela, 'reinstalarWc', () => wc?.reinstalar());
    const sistema = plataforma === 'win32' ? 'Windows' : 'Linux';
    tratar(janela, 'wcInstaladorOficial', async () => {
      const instalador = await wc?.instaladorOficial();
      return instalador ? { versao: instalador.versao, sistema } : null;
    });
    tratar(janela, 'abrirDownloadOficial', async (qual) => {
      if (qual === 'central') return shell.openExternal(CENTRAL_DE_DOWNLOADS_DA_SANKHYA);
      if (qual !== 'instalador') throw new Error('Download desconhecido.');
      const instalador = await wc?.instaladorOficial();
      if (!instalador) throw new Error('Instalador oficial indisponível.');
      return shell.openExternal(instalador.url);
    });
    tratar(janela, 'wcEscolherPasta', async () => {
      const escolha = await dialog.showOpenDialog(janela, { title: 'Pasta do Web Connection', properties: ['openDirectory'] });
      const indicada = escolha.filePaths[0];
      if (escolha.canceled || !indicada) return { estado: 'cancelado' };
      const pastaValida = await validarPastaDoWebConnection(plataforma, indicada);
      if (!pastaValida) return { estado: 'invalida' };
      prefs.pastaDoWebConnection = pastaValida;
      await persistir();
      if (wc && wc.situacao().estado !== 'ligado') void wc.religar();
      return { estado: 'salva', pasta: pastaValida };
    });
  };
}

/** Só o app instalado se atualiza; em desenvolvimento (ou NSNK_SEM_ATUALIZACAO) não procura. */
function ligarAtualizacao(transmitir: (evento: string, ...args: unknown[]) => void) {
  const ativa = app.isPackaged && !process.env.NSNK_SEM_ATUALIZACAO;
  const atualizador = ativa
    ? new Atualizador({ autoUpdater: (require('electron-updater') as typeof import('electron-updater')).autoUpdater, registrar, versaoAtual: app.getVersion() })
    : null;
  if (atualizador) {
    atualizador.aoMudar((s) => transmitir('atualizacao', s));
    atualizador.aoMudar(avisoDeAtualizacao({
      janelaEmFoco: () => {
        const janela = BrowserWindow.getFocusedWindow();
        return janela !== null && janela.isVisible() && !janela.isMinimized();
      },
      mostrar: mostrarNotificacao,
      reiniciar: () => atualizador.reiniciar(),
    }));
    atualizador.iniciar();
  }
  return (janela: BrowserWindow) => {
    tratar(janela, 'atualizacao', () => ({ situacao: atualizador?.situacao() ?? { estado: 'atualizado', versao: app.getVersion() }, ativa }));
    tratar(janela, 'procurarAtualizacao', () => atualizador?.procurarAgora());
    tratar(janela, 'reiniciarParaAtualizar', () => atualizador?.reiniciar());
  };
}

// Referência viva: notificação coletada pelo coletor de lixo perde o clique.
let notificacaoAberta: Notification | null = null;

function mostrarNotificacao(n: NotificacaoDoSistema): void {
  if (!Notification.isSupported()) {
    registrar('aviso', 'Notificação do sistema indisponível; a atualização pronta fica só no app');
    return;
  }
  const notificacao = new Notification({ title: n.titulo, body: n.texto, icon: join(raiz, 'dist/renderer/imagens/icone.png') });
  notificacao.on('click', () => {
    notificacaoAberta = null;
    n.aoClicar();
  });
  notificacao.on('failed', (_e, erro) => registrar('aviso', 'A notificação da atualização falhou', erro));
  notificacaoAberta = notificacao;
  notificacao.show();
}

/** Linux: atalho e ícone na pasta do usuário, para a barra de título e o menu mostrarem o ícone. */
function registrarNoLinux(): void {
  if (process.platform !== 'linux' || process.env.NSNK_DADOS) return;
  const comando = comandoDoApp({ appImage: process.env.APPIMAGE, semFuse: process.env.APPIMAGE_EXTRACT_AND_RUN === '1', executavel: process.execPath, empacotado: app.isPackaged, raiz });
  registrarNoSistema(app.getPath('home'), join(raiz, 'dist/renderer/imagens/icone.png'), comando)
    .then((gravou) => gravou && registrar('info', 'Atalho do navegador-snk registrado no sistema', { comando }))
    .catch((erro: unknown) => registrar('aviso', 'Não foi possível registrar o atalho do navegador-snk no sistema', erro));
}

async function iniciar(): Promise<() => void> {
  registrarNoLinux();
  // Cofre de teste só com os dados isolados dos testes de tela; nunca no uso normal.
  const cofre = process.env.NSNK_DADOS && process.env.NSNK_TESTE_COFRE === '1' ? criarCofreDeTeste() : criarCofreDoSistema();
  const repo = new RepositorioDeBases(pasta, cofre);
  const { avisoDeCorrompido } = await repo.carregar();
  if (avisoDeCorrompido) registrar('aviso', 'bases.json ilegível guardado como .corrompido; começando vazio');
  const prefs: Preferencias = await lerPreferencias(pasta);
  nativeTheme.themeSource = fonteDoTema(prefs.tema);
  let filaDePreferencias = Promise.resolve();
  const persistirPreferencias = () => {
    const operacao = filaDePreferencias.then(() => gravarPreferencias(pasta, prefs));
    filaDePreferencias = operacao.catch((erro: unknown) => registrar('erro', 'Falha ao gravar preferências', erro));
    return operacao;
  };

  const versaoInstalada = app.getVersion();
  let notasInstaladas: string | null = null;
  if (app.isPackaged && prefs.ultimaVersaoComNotas !== versaoInstalada) {
    const jaUsavaOApp = prefs.ultimaVersaoComNotas || prefs.janela || prefs.ultimoAcesso || repo.listar().length > 0;
    if (jaUsavaOApp) {
      try {
        notasInstaladas = (await readFile(join(raiz, 'dist/release-notes.md'), 'utf8')).trim() || null;
      } catch (erro) {
        registrar('erro', 'Não foi possível ler as notas da versão instalada', erro);
      }
    } else {
      prefs.ultimaVersaoComNotas = versaoInstalada;
      void persistirPreferencias();
    }
  }

  protocol.handle('navegador-logo', (req) => {
    const arquivo = new URL(req.url).hostname.replace(/[^a-z0-9.-]/gi, '');
    return net.fetch(pathToFileURL(caminhoDoLogo(pasta, arquivo)).toString());
  });
  const logoUrl = (baseId: string) => {
    const logo = repo.obter(baseId)?.logo;
    return logo ? `navegador-logo://${logo}?v=${Date.now()}` : null;
  };

  const temaResolvido = () => (nativeTheme.shouldUseDarkColors ? 'escuro' : 'claro');
  const janelas = new Map<number, JanelaDoNavegador>();
  const transmitir = (evento: string, ...args: unknown[]) => {
    for (const { janela } of janelas.values()) enviar(janela, evento, ...args);
  };
  const avisarBases = () => {
    transmitir('bases');
    for (const { guias } of janelas.values()) guias.avisar();
  };
  const registrarIpcDoWc = ligarWebConnection(prefs, persistirPreferencias, transmitir);
  const registrarIpcDaAtualizacao = ligarAtualizacao(transmitir);
  // Uma senha recusada em uma janela também deixa de ser tentada nas outras.
  const recusados = new Map<string, string>();
  let encerramento: 'normal' | 'gravando' | 'liberado' = 'normal';
  const salvarPosicao = (janela: BrowserWindow) => {
    prefs.janela = posicaoAtual(janela);
    void persistirPreferencias();
  };

  function abrirJanela(restaurar: boolean): void {
    if (encerramento !== 'normal') return;
    const janela = criarJanela(raiz, restaurar ? prefs.janela : undefined, join(raiz, 'dist/renderer/imagens', 'icone.png'), temaResolvido());
    janela.setMenuBarVisibility(false);
    const guias = new GerenciadorDeGuias(janela, repo, {
      preloadDaBase: join(raiz, 'dist/preload/base.cjs'), logoUrl,
      tema: temaResolvido,
      gerenciadores: () => [...janelas.values()].map((j) => j.guias),
    });
    const contexto = { janela, repo, guias, logoUrl, avisarBases };
    registrarIpcDasGuias(contexto);
    registrarIpcDaConfiguracao(contexto, cofre);
    const limparBase = registrarLogin({ ...contexto, cofre, recusados });
    const id = janela.id;
    janelas.set(id, { janela, guias, limparBase });
    janela.on('close', () => {
      if (encerramento === 'normal' && janelas.size === 1) salvarPosicao(janela);
    });
    janela.on('closed', () => janelas.delete(id));

    let ultimaGuiaId: string | null = null;
    const lembrarUltimoAcesso = (lista = guias.listar()) => {
      const guia = lista.find((g) => g.id === ultimaGuiaId);
      if (!guia) return;
      const anterior = prefs.ultimoAcesso;
      if (anterior?.baseId === guia.baseId && anterior.usuarioId === guia.usuarioId) return;
      prefs.ultimoAcesso = { baseId: guia.baseId, usuarioId: guia.usuarioId };
      void persistirPreferencias();
    };
    guias.aoMudar((lista, ativa) => {
      ultimaGuiaId = ativa ?? ultimaGuiaId;
      if (janela.isFocused() || janelas.size === 1) lembrarUltimoAcesso(lista);
    });
    janela.on('focus', () => lembrarUltimoAcesso());
    if (restaurar) {
      janela.webContents.once('did-finish-load', () => {
        const acesso = prefs.ultimoAcesso;
        const base = acesso && repo.obter(acesso.baseId);
        if (!base) return;
        const usuario = base.usuarios.find((u) => u.id === acesso.usuarioId);
        try {
          guias.abrir(base.id, usuario?.id ?? null);
        } catch (erro) {
          registrar('erro', 'Falha ao restaurar a última base', erro);
        }
      });
    }
    registrarIpcDoWc(janela);
    registrarIpcDaAtualizacao(janela);
    tratar(janela, 'novaJanela', () => abrirJanela(false));
    tratar(janela, 'novidadesDaVersao', () => restaurar && notasInstaladas
      ? { versao: versaoInstalada, notas: notasInstaladas }
      : null);
    tratar(janela, 'confirmarNovidadesDaVersao', async () => {
      if (!restaurar || !notasInstaladas) return;
      prefs.ultimaVersaoComNotas = versaoInstalada;
      await persistirPreferencias();
      notasInstaladas = null;
    });
    tratar(janela, 'temaAtual', () => prefs.tema);
    tratar(janela, 'temaResolvido', temaResolvido);
    tratar(janela, 'definirTema', async (tema) => {
      if (tema !== 'sistema' && tema !== 'claro' && tema !== 'escuro') throw new Error('Tema inválido.');
      prefs.tema = tema as Tema;
      nativeTheme.themeSource = fonteDoTema(prefs.tema);
      await persistirPreferencias();
    });
    tratar(janela, 'estiloDaGuiaAtiva', () => prefs.estiloDaGuiaAtiva);
    tratar(janela, 'definirEstiloDaGuiaAtiva', async (estilo) => {
      if (!ehEstiloDaGuiaAtiva(estilo)) throw new Error('Estilo de guia inválido.');
      prefs.estiloDaGuiaAtiva = estilo;
      await persistirPreferencias();
      transmitir('estiloDaGuiaAtiva', prefs.estiloDaGuiaAtiva);
    });
    tratar(janela, 'controlesNaBarra', () => controlesNaBarra());
    tratar(janela, 'minimizarJanela', () => janela.minimize());
    tratar(janela, 'alternarMaximizarJanela', () => {
      if (janela.isMaximized()) janela.unmaximize();
      else janela.maximize();
    });
    tratar(janela, 'fecharJanela', () => janela.close());
    const avisarMaximizada = () => enviar(janela, 'maximizada', janela.isMaximized());
    janela.on('maximize', avisarMaximizada);
    janela.on('unmaximize', avisarMaximizada);
    janela.webContents.once('did-finish-load', avisarMaximizada);
    if (restaurar && avisoDeCorrompido) {
      janela.webContents.once('did-finish-load', () =>
        enviar(janela, 'avisar', {
          tipo: 'aviso',
          titulo: 'Cadastro de bases não pôde ser lido',
          texto: 'O arquivo foi guardado com outro nome e o cadastro começou vazio.',
        }),
      );
    }
  }

  nativeTheme.on('updated', () => {
    const tema = temaResolvido();
    for (const { janela } of janelas.values()) {
      janela.setBackgroundColor(FUNDO_DA_JANELA[tema]);
      if (!controlesNaBarra()) janela.setTitleBarOverlay(coresDoOverlay(tema));
    }
    transmitir('temaResolvido', tema);
  });
  app.on('before-quit', (evento) => {
    if (encerramento === 'liberado') return;
    evento.preventDefault();
    if (encerramento === 'gravando') return;
    encerramento = 'gravando';
    const janela = BrowserWindow.getFocusedWindow() ?? janelas.values().next().value?.janela;
    if (janela && !janela.isDestroyed()) salvarPosicao(janela);
    void filaDePreferencias.then(() => {
      encerramento = 'liberado';
      app.quit();
    });
  });
  const abrirNovaJanela = () => abrirJanela(false);
  menuDeAtalhos(janelas, abrirNovaJanela);
  abrirJanela(true);
  return abrirNovaJanela;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('window-all-closed', () => app.quit());
  const inicializacao = app.whenReady().then(iniciar).catch((erro: unknown) => {
    registrar('erro', 'Falha ao iniciar o app', erro);
    app.exit(1);
  });
  app.on('second-instance', () => {
    void inicializacao.then((abrirNovaJanela) => abrirNovaJanela?.());
  });
}
