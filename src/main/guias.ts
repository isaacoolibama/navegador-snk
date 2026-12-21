import { app, session, shell, WebContentsView, type BrowserWindow, type Session } from 'electron';
import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { RepositorioDeBases } from './dados/repositorio.ts';
import type { GuiaParaTela } from './dados/modelo.ts';
import {
  ehPaginaDeErroDeCarga,
  paginaDeErroDeCarga,
  tipoDeFalhaDeRede,
  tipoDeFalhaHttp,
  type TipoDeFalhaDeCarga,
} from './erroDeCarga.ts';
import { registrar } from './log.ts';
import { ALTURA_DA_MOLDURA } from './moldura.ts';
import { podeAbrirJanelaFilha } from './regrasDaSessao.ts';
import { particaoDoPerfil, prepararSessaoDoPerfil, prepararSessaoTemporaria } from './sessao.ts';

/** Alinhada a `--altura-barra` / overlay da moldura. */
export const ALTURA_DA_BARRA = ALTURA_DA_MOLDURA;

interface Guia {
  id: string;
  baseId: string;
  usuarioId: string | null;
  usuarioSalvoId?: string;
  nomeAutenticado?: string | null;
  sessaoDoPerfil?: Session;
  view: WebContentsView;
  carregando: boolean;
}

export interface OpcoesDasGuias {
  gerenciadores: () => Iterable<GerenciadorDeGuias>;
  preloadDaBase: string;
  logoUrl: (baseId: string) => string | null;
  tema: () => 'claro' | 'escuro';
}

type Ouvinte = (guias: GuiaParaTela[], ativaId: string | null) => void;
type OuvinteDeGuia = (guiaId: string, wc: Electron.WebContents) => void;

function origem(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/** Guias de perfil: uma WebContentsView por perfil, com sessão isolada, abaixo da barra. */
export class GerenciadorDeGuias {
  private guias: Guia[] = [];
  private ativa: string | null = null;
  private ocultacoes = new Set<'configuracao' | 'confirmacao'>();
  private ouvintes: Ouvinte[] = [];
  private aoCriarViewCbs: ((wc: Electron.WebContents) => void)[] = [];
  private aoNavegarCbs: OuvinteDeGuia[] = [];
  private aoFecharCbs: ((guiaId: string) => void)[] = [];
  private limpando = new Set<string>();
  /** Altura da faixa de aviso logo abaixo da barra; empurra a guia para baixo. */
  private faixa = 0;
  private readonly janela: BrowserWindow;
  private readonly repo: RepositorioDeBases;
  private readonly opcoes: OpcoesDasGuias;
  private readonly origensDasBases: () => string[];

  constructor(janela: BrowserWindow, repo: RepositorioDeBases, opcoes: OpcoesDasGuias) {
    this.janela = janela;
    this.repo = repo;
    this.opcoes = opcoes;
    this.origensDasBases = () => repo.listar().map((b) => b.url);
    janela.on('resize', () => this.posicionar());
    janela.on('closed', () => {
      for (const guia of this.guias.splice(0)) {
        for (const cb of this.aoFecharCbs) cb(guia.id);
        if (!guia.view.webContents.isDestroyed()) guia.view.webContents.close();
      }
    });
  }

  /**
   * Sem usuário, abre o login da base numa sessão temporária e sempre numa guia nova, para
   * entrar com outro usuário. Com usuário, reaproveita a guia do perfil se já estiver aberta.
   */
  abrir(baseId: string, usuarioId: string | null): string {
    const base = this.repo.obter(baseId);
    if (!base || (usuarioId !== null && !base.usuarios.some((u) => u.id === usuarioId))) throw new Error('Base ou perfil inexistente.');
    const existente = usuarioId === null ? undefined : this.guias.find((g) => g.baseId === baseId && (g.usuarioSalvoId ?? g.usuarioId) === usuarioId);
    if (existente) {
      this.ativar(existente.id);
      return existente.id;
    }
    const id = randomUUID();
    const sessao = usuarioId === null
      ? prepararSessaoTemporaria(id, this.origensDasBases)
      : prepararSessaoDoPerfil(baseId, usuarioId, this.origensDasBases);
    const view = this.criarView(sessao);
    const guia: Guia = { id, baseId, usuarioId, view, carregando: true };
    this.configurarNavegacao(guia, base.url);
    this.guias.push(guia);
    this.janela.contentView.addChildView(view);
    view.webContents.loadURL(base.url).catch((erro: unknown) => registrar('erro', 'Falha ao abrir a base', { base: base.url, erro }));
    this.ativar(guia.id);
    return guia.id;
  }

  vincularUsuarioSalvo(guiaId: string, usuarioId: string): void {
    const guia = this.guias.find((g) => g.id === guiaId);
    if (!guia) return;
    guia.usuarioSalvoId = usuarioId;
    this.avisar();
  }

  /** Depois de sair, outro usuário pode entrar sem herdar o armazenamento do perfil anterior. */
  mudarParaSessaoTemporaria(guia: Guia, url: string): boolean {
    if (guia.usuarioId === null || guia.sessaoDoPerfil) return false;
    guia.sessaoDoPerfil = guia.view.webContents.session;
    const sessao = prepararSessaoTemporaria(guia.id, this.origensDasBases);
    void this.trocarView(guia, sessao, url).catch((erro: unknown) => registrar('erro', 'Falha ao abrir o login manual', { erro }));
    return true;
  }

  async limparEReabrir(guia: Guia, antesDeAbrir: () => void): Promise<void> {
    const base = this.repo.obter(guia.baseId);
    if (!base || this.limpando.has(guia.id)) return;
    // A guia some durante a limpeza e só volta com a página nova carregada: sem isso, o Início
    // aparece por um instante entre a página em branco e a reabertura.
    this.limpando.add(guia.id);
    this.posicionar();
    this.avisar();
    const wc = guia.view.webContents;
    const sessao = wc.session;
    try {
      wc.stop();
      await wc.loadURL('about:blank');
      const sessoes = new Set([sessao]);
      // Uma guia que mudou de usuário pode ter deixado o perfil original disponível em outra guia.
      if (guia.sessaoDoPerfil && (guia.usuarioSalvoId ?? guia.usuarioId) === guia.usuarioId) {
        sessoes.add(guia.sessaoDoPerfil);
      }
      await Promise.all([...sessoes].map(async (atual) => {
        await atual.clearData();
        await atual.clearAuthCache();
      }));
      if (!this.guias.includes(guia) || this.repo.obter(guia.baseId)?.url !== base.url) return;
      antesDeAbrir();
      await this.trocarView(guia, sessao, base.url);
    } catch (erro) {
      if (this.guias.includes(guia)) throw erro;
    } finally {
      this.limpando.delete(guia.id);
      if (this.guias.includes(guia)) {
        this.posicionar();
        this.avisar();
        if (guia.id === this.ativa && !this.ocultacoes.size) guia.view.webContents.focus();
      }
    }
  }

  private criarView(sessao: Session): WebContentsView {
    const view = new WebContentsView({
      webPreferences: { session: sessao, preload: this.opcoes.preloadDaBase, sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    for (const cb of this.aoCriarViewCbs) cb(view.webContents);
    return view;
  }

  private trocarView(guia: Guia, sessao: Session, url: string): Promise<void> {
    const anterior = guia.view;
    guia.view = this.criarView(sessao);
    this.configurarNavegacao(guia, url);
    this.janela.contentView.removeChildView(anterior);
    anterior.webContents.close();
    this.janela.contentView.addChildView(guia.view);
    this.posicionar();
    if (guia.id === this.ativa && !this.ocultacoes.size) guia.view.webContents.focus();
    return guia.view.webContents.loadURL(url);
  }

  /**
   * Mesma origem da base fica na guia. Login da Central de Ajuda abre janela filha, com
   * abridor, para o Om concluir o Sankhya Pass ou o Sankhya ID. O resto (http/https) vai
   * ao navegador do sistema.
   */
  private configurarNavegacao(guia: Guia, urlDaBase: string): void {
    const wc = guia.view.webContents;
    const daBase = (url: string) => origem(url) === origem(urlDaBase);
    const abrirFora = (url: string) => {
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    };
    this.permitirJanelasDaGuia(wc, urlDaBase);
    wc.on('will-navigate', (evento, url) => {
      if (ehPaginaDeErroDeCarga(url) || daBase(url)) return;
      evento.preventDefault();
      abrirFora(url);
    });
    const mudouCarregamento = (carregando: boolean) => {
      if (guia.view.webContents !== wc) return;
      guia.carregando = carregando;
      this.avisar();
    };
    wc.on('did-start-loading', () => mudouCarregamento(true));
    wc.on('did-stop-loading', () => mudouCarregamento(false));
    const avisarNavegacao = () => {
      if (guia.view.webContents !== wc) return;
      for (const cb of this.aoNavegarCbs) cb(guia.id, wc);
    };
    wc.on('did-navigate', (_evento, url, codigoHttp) => {
      avisarNavegacao();
      if (guia.view.webContents !== wc) return;
      if (ehPaginaDeErroDeCarga(url) || !daBase(url)) return;
      if (tipoDeFalhaHttp(codigoHttp) === 'ignorada') return;
      this.mostrarErroDeCarga(guia, 'http', codigoHttp);
    });
    wc.on('did-navigate-in-page', (_evento, _url, principal) => {
      if (principal) avisarNavegacao();
    });
    wc.on('did-fail-load', (_e, codigo, descricao, url, principal) => {
      if (!principal) return;
      registrar('aviso', 'Base não carregou', { url, codigo, descricao });
      if (guia.view.webContents !== wc || ehPaginaDeErroDeCarga(url)) return;
      const tipo = tipoDeFalhaDeRede(codigo);
      if (tipo === 'ignorada') return;
      this.mostrarErroDeCarga(guia, tipo);
    });
  }

  /** Pop-up da guia ou de outra janela filha: login da ajuda fica no app; o resto abre fora. */
  private permitirJanelasDaGuia(wc: Electron.WebContents, urlDaBase: string): void {
    wc.setWindowOpenHandler(({ url }) => {
      if (podeAbrirJanelaFilha(url, urlDaBase)) {
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            parent: this.janela,
            autoHideMenuBar: true,
            webPreferences: {
              session: wc.session,
              sandbox: true,
              contextIsolation: true,
              nodeIntegration: false,
            },
          },
        };
      }
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });
    wc.on('did-create-window', (filha) => this.permitirJanelasDaGuia(filha.webContents, urlDaBase));
  }

  private mostrarErroDeCarga(guia: Guia, tipo: TipoDeFalhaDeCarga, statusHttp?: number): void {
    if (guia.view.webContents.isDestroyed()) return;
    const base = this.repo.obter(guia.baseId);
    if (!base) return;
    const pagina = paginaDeErroDeCarga({
      tema: this.opcoes.tema(),
      tipo,
      nomeDaBase: base.nome,
      urlDaBase: base.url,
      statusHttp,
    });
    void guia.view.webContents.loadURL(pagina).catch((erro: unknown) => {
      registrar('erro', 'Falha ao mostrar a página de erro da base', { base: base.url, erro });
    });
  }

  /** null ativa o Início (nenhuma view à mostra). */
  ativar(id: string | null): void {
    this.ativa = id && this.guias.some((g) => g.id === id) ? id : null;
    this.posicionar();
    const atual = this.guiaAtiva();
    if (atual && !this.ocultacoes.size) atual.view.webContents.focus();
    this.avisar();
  }

  fechar(id: string): void {
    const indice = this.guias.findIndex((g) => g.id === id);
    if (indice < 0) return;
    const [guia] = this.guias.splice(indice, 1);
    for (const cb of this.aoFecharCbs) cb(id);
    this.janela.contentView.removeChildView(guia!.view);
    guia!.view.webContents.close();
    if (this.ativa === id) {
      const vizinha = this.guias[indice] ?? this.guias[indice - 1] ?? null;
      this.ativar(vizinha?.id ?? null);
    } else {
      this.avisar();
    }
  }

  /** Fecha as guias de uma base excluída. */
  fecharDaBase(baseId: string): void {
    for (const g of this.guias.filter((x) => x.baseId === baseId)) this.fechar(g.id);
  }

  /**
   * Fecha as guias da base e apaga cookies, cache e armazenamento das sessões dos perfis dela,
   * inclusive de usuários que já saíram do cadastro: as partições no disco também contam.
   */
  async limparSessoesDaBase(baseId: string, usuarioIds: string[]): Promise<void> {
    for (const guias of this.opcoes.gerenciadores()) guias.fecharDaBase(baseId);
    const noDisco = await perfisNoDisco(baseId);
    await apagarSessoes(baseId, [...new Set([...usuarioIds, ...noDisco])]);
  }

  /** Usuários que saíram do cadastro: fecha as guias deles e apaga as sessões, sem mexer nos outros perfis. */
  async limparSessoesDosPerfis(baseId: string, usuarioIds: string[]): Promise<void> {
    this.fecharDosPerfis(baseId, usuarioIds);
    await apagarSessoes(baseId, usuarioIds);
  }

  fecharDosPerfis(baseId: string, usuarioIds: string[], excetoGuiaId?: string): void {
    for (const guias of this.opcoes.gerenciadores()) {
      const doPerfil = (g: Guia) => g.id !== excetoGuiaId && g.baseId === baseId &&
        [g.usuarioId, g.usuarioSalvoId].some((id) => id && usuarioIds.includes(id));
      for (const g of guias.guias.filter(doPerfil)) guias.fechar(g.id);
    }
  }

  proxima(passo: 1 | -1): void {
    const ids = [null, ...this.guias.map((g) => g.id)];
    const atual = ids.indexOf(this.ativa);
    this.ativar(ids[(atual + passo + ids.length) % ids.length] ?? null);
  }

  porWebContents(wc: Electron.WebContents): Guia | undefined {
    return this.guias.find((g) => g.view.webContents === wc);
  }

  aoCriarView(cb: (wc: Electron.WebContents) => void): void {
    this.aoCriarViewCbs.push(cb);
  }

  aoNavegar(cb: OuvinteDeGuia): void {
    this.aoNavegarCbs.push(cb);
  }

  aoFechar(cb: (guiaId: string) => void): void {
    this.aoFecharCbs.push(cb);
  }

  definirFaixa(altura: number): void {
    this.faixa = Math.max(0, Math.min(120, Math.round(altura)));
    this.posicionar();
  }

  guiaAtiva(): Guia | undefined {
    return this.guia(this.ativa);
  }

  guia(id: string | null): Guia | undefined {
    return this.guias.find((g) => g.id === id);
  }

  ativaId(): string | null {
    return this.ativa;
  }

  /** A WebContentsView fica acima do HTML e precisa sair de cena durante os modais. */
  /** Imagem (data URL) da guia ativa enquanto ela está à vista; null sem guia ou já escondida por outro modal. */
  async capturarAtivaVisivel(): Promise<string | null> {
    const guia = this.ocultacoes.size ? undefined : this.guiaAtiva();
    return guia ? (await guia.view.webContents.capturePage()).toDataURL() : null;
  }

  esconderAtiva(esconder: boolean, modal: 'configuracao' | 'confirmacao' = 'configuracao'): void {
    if (esconder) this.ocultacoes.add(modal);
    else this.ocultacoes.delete(modal);
    this.posicionar();
    if (!esconder && modal === 'confirmacao' && !this.ocultacoes.size) this.guiaAtiva()?.view.webContents.focus();
  }

  listar(): GuiaParaTela[] {
    return this.guias.map((g) => {
      const base = this.repo.obter(g.baseId);
      const usuario = base?.usuarios.find((u) => u.id === (g.usuarioSalvoId ?? g.usuarioId));
      const nome = base?.nome ?? '?';
      const nomeDoUsuario = g.nomeAutenticado === undefined ? usuario?.nome ?? null : g.nomeAutenticado;
      return {
        id: g.id,
        baseId: g.baseId,
        usuarioId: usuario?.id ?? null,
        titulo: nomeDoUsuario ? `${nome} · ${nomeDoUsuario}` : nome,
        nomeDaBase: nome,
        nomeDoUsuario,
        cor: base?.cor ?? '#636366',
        borda: base?.borda === true,
        sigla: base?.sigla ?? null,
        logoUrl: this.opcoes.logoUrl(g.baseId),
        carregando: g.carregando,
        limpando: this.limpando.has(g.id),
      };
    });
  }

  aoMudar(cb: Ouvinte): void {
    this.ouvintes.push(cb);
  }

  avisar(): void {
    const lista = this.listar();
    for (const cb of this.ouvintes) cb(lista, this.ativa);
  }

  private posicionar(): void {
    const [largura, altura] = this.janela.getContentSize() as [number, number];
    for (const g of this.guias) {
      const visivel = g.id === this.ativa && !this.ocultacoes.size && !this.limpando.has(g.id);
      g.view.setVisible(visivel);
      const topo = ALTURA_DA_BARRA + this.faixa;
      if (visivel) g.view.setBounds({ x: 0, y: topo, width: largura, height: Math.max(0, altura - topo) });
    }
  }
}

async function apagarSessoes(baseId: string, usuarioIds: string[]): Promise<void> {
  await Promise.all(usuarioIds.map(async (usuarioId) => {
    const sessao = session.fromPartition(particaoDoPerfil(baseId, usuarioId));
    await sessao.clearData();
    await sessao.clearAuthCache();
  }));
}

/** Perfis da base com partição gravada no disco (`Partitions/perfil-<base>-<usuário>`). */
async function perfisNoDisco(baseId: string): Promise<string[]> {
  const prefixo = particaoDoPerfil(baseId, '').replace(/^persist:/, '');
  try {
    const nomes = await readdir(join(app.getPath('userData'), 'Partitions'));
    return nomes.filter((n) => n.startsWith(prefixo) && n.length > prefixo.length).map((n) => n.slice(prefixo.length));
  } catch (erro) {
    // Sem nenhuma sessão gravada ainda, a pasta não existe.
    if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw erro;
  }
}
