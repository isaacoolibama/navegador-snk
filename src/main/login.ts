import { randomUUID } from 'node:crypto';
import { type BrowserWindow, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import type { Cofre } from './cofre.ts';
import { normalizarUsuario, type Usuario } from './dados/modelo.ts';
import type { RepositorioDeBases } from './dados/repositorio.ts';
import type { GerenciadorDeGuias } from './guias.ts';
import { enviar, tratar } from './ipc.ts';
import { registrar } from './log.ts';
import { podePreencherLogin } from './regrasDaSessao.ts';

export interface DependenciasDoLogin {
  janela: BrowserWindow;
  repo: RepositorioDeBases;
  guias: GerenciadorDeGuias;
  cofre: Cofre;
  recusados: Map<string, string>;
  avisarBases: () => void;
}

function origem(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function ehPaginaDoSistema(url: string, base: string): boolean {
  return podePreencherLogin(url, base) && new URL(url).pathname === '/mge/system.jsp';
}

interface Tentativa {
  id: string;
  baseId: string;
  url: string;
  conta: { id: string; nome: string } | { nome: string };
  senhaCifrada: string | null;
  confirmada: boolean;
  limite: NodeJS.Timeout;
}

/**
 * Login automático das guias. A senha só sai daqui para o preload da guia do próprio perfil,
 * e só quando a página que pede é da origem da base. Nunca vai para a interface do app.
 */
export function registrarLogin({ janela, repo, guias, cofre, recusados, avisarBases }: DependenciasDoLogin): () => Promise<void> {
  const automaticos = new Map<string, { usuarioId: string; cifrada: string }>();
  const acessoInicialUsado = new Set<string>();
  const autenticados = new Map<string, string | null>();
  const pendentes = new Map<string, Tentativa>();
  /** Guia em entrada automática com um usuário salvo: só nela "Usuário expirou." apaga o usuário. */
  const entradasAutomaticas = new Map<string, string>();
  const chave = (baseId: string, usuarioId: string) => `${baseId}/${usuarioId}`;
  const descartar = (guiaId: string) => {
    const tentativa = pendentes.get(guiaId);
    if (tentativa) clearTimeout(tentativa.limite);
    pendentes.delete(guiaId);
  };
  const avisarFalha = () => enviar(janela, 'avisar', { tipo: 'erro', texto: 'Não foi possível salvar a senha. Salve-a novamente em Configuração.' });

  /** Acha o perfil da guia que mandou o pedido, conferindo a origem do quadro. */
  function perfilDe(e: IpcMainInvokeEvent | IpcMainEvent) {
    const guia = guias.porWebContents(e.sender);
    if (!guia) return null;
    const base = repo.obter(guia.baseId);
    if (!base) return null;
    const usuarioId = guia.usuarioSalvoId ?? guia.usuarioId;
    const usuario = base.usuarios.find((u) => u.id === usuarioId);
    const url = e.senderFrame?.url ?? '';
    if (e.senderFrame !== e.sender.mainFrame || !podePreencherLogin(url, base.url)) {
      registrar('aviso', 'Pedido de login de origem diferente da base', { base: base.url, origem: origem(url) });
      return null;
    }
    return { guia, base, usuario, url };
  }

  function senhaAutomatica(guiaId: string, baseId: string, usuario: Usuario | undefined): string | null {
    if (!usuario?.senhaCifrada || !cofre.disponivel() || recusados.get(chave(baseId, usuario.id)) === usuario.senhaCifrada) return null;
    try {
      const senha = repo.senhaDe(baseId, usuario.id);
      if (senha) automaticos.set(guiaId, { usuarioId: usuario.id, cifrada: usuario.senhaCifrada });
      return senha;
    } catch {
      // Uma cifra copiada de outro computador pode não ser aberta pelo cofre local.
      registrar('aviso', 'O cofre local não conseguiu abrir a senha da base', { baseId });
      return null;
    }
  }

  guias.aoCriarView((wc) => {
    wc.ipc.handle('navegador:base:perfil', (e) => {
      const p = perfilDe(e);
      if (!p) return null;
      if (!acessoInicialUsado.has(p.guia.id)) return p.usuario?.nome ?? null;
      if (!ehPaginaDoSistema(p.url, p.base.url)) return null;
      return p.guia.nomeAutenticado ?? null;
    });

    wc.ipc.handle('navegador:base:preencher', (e) => {
      const p = perfilDe(e);
      if (!p) return null;
      automaticos.delete(p.guia.id);
      descartar(p.guia.id);
      const manual = acessoInicialUsado.has(p.guia.id);
      autenticados.delete(p.guia.id);
      if (manual && p.guia.nomeAutenticado !== null) {
        p.guia.nomeAutenticado = null;
        guias.avisar();
      }
      if (manual && guias.mudarParaSessaoTemporaria(p.guia, p.url)) return null;
      // Depois da entrada inicial, a pessoa escolhe o usuário na própria página.
      acessoInicialUsado.add(p.guia.id);
      const usuario = manual ? undefined : p.usuario;
      if (usuario) entradasAutomaticas.set(p.guia.id, usuario.id);
      else entradasAutomaticas.delete(p.guia.id);
      const senha = senhaAutomatica(p.guia.id, p.base.id, usuario);
      return { usuario: usuario?.nome ?? null, senha, capturarSenha: !senha && cofre.disponivel(), manual };
    });

    wc.ipc.handle('navegador:base:senhaDoUsuarioDigitado', (e, nome: unknown) => {
      const p = perfilDe(e);
      if (!p || !p.usuario || !acessoInicialUsado.has(p.guia.id) || autenticados.has(p.guia.id)) return null;
      if (p.guia.usuarioId !== null && !p.guia.sessaoDoPerfil) return null;
      if (typeof nome !== 'string' || normalizarUsuario(nome) !== p.usuario.nome) return null;
      return senhaAutomatica(p.guia.id, p.base.id, p.usuario);
    });

    wc.ipc.on('navegador:base:digitado', (e, nome: unknown, senha: unknown) => {
      const p = perfilDe(e);
      if (!p || typeof nome !== 'string' || (senha !== null && typeof senha !== 'string')) return;
      const usuario = normalizarUsuario(nome);
      if (!usuario) return;
      const existente = p.base.usuarios.find((u) => u.nome === usuario);
      const guiaId = p.guia.id;
      automaticos.delete(guiaId);
      descartar(guiaId);
      let senhaCifrada: string | null = null;
      if (senha && cofre.disponivel()) {
        try {
          senhaCifrada = cofre.cifrar(senha);
        } catch {
          registrar('erro', 'O cofre local não conseguiu cifrar a senha digitada', { baseId: p.base.id });
          avisarFalha();
        }
      }
      const limite = setTimeout(() => descartar(guiaId), 120_000);
      limite.unref();
      pendentes.set(guiaId, {
        id: randomUUID(), baseId: p.base.id, url: p.base.url,
        conta: existente ? { id: existente.id, nome: usuario } : { nome: usuario },
        senhaCifrada, confirmada: false, limite,
      });
    });

    wc.ipc.on('navegador:base:resultado', (e, resultado: unknown) => {
      const p = perfilDe(e);
      if (!p || resultado !== 'recusado') return;
      descartar(p.guia.id);
      const automatico = automaticos.get(p.guia.id);
      automaticos.delete(p.guia.id);
      if (!p.usuario || !automatico || p.usuario.id !== automatico.usuarioId) return;
      recusados.set(chave(p.base.id, p.usuario.id), automatico.cifrada);
      registrar('aviso', 'Senha salva recusada', { base: p.base.url, usuario: p.usuario.nome });
      enviar(janela, 'avisar', {
        tipo: 'aviso',
        texto: `Senha de ${p.usuario.nome} recusada pela base. Atualize-a em Configuração.`,
        acao: { rotulo: 'Abrir configuração', pedido: { baseId: p.base.id } },
      });
    });

    /**
     * Acesso expirado (colaborador bloqueado no Sankhya): apaga o usuário salvo e a sessão da guia
     * e reabre a base no login vazio, para a próxima pessoa entrar com o próprio usuário.
     */
    wc.ipc.on('navegador:base:expirado', (e) => {
      const p = perfilDe(e);
      if (!p?.usuario || entradasAutomaticas.get(p.guia.id) !== p.usuario.id) return;
      const { guia, base, usuario } = p;
      entradasAutomaticas.delete(guia.id);
      descartar(guia.id);
      automaticos.delete(guia.id);
      recusados.delete(chave(base.id, usuario.id));
      void (async () => {
        await repo.removerUsuario(base.id, usuario.id);
        registrar('aviso', 'Acesso expirado: usuário salvo apagado', { base: base.url, usuario: usuario.nome });
        guias.fecharDosPerfis(base.id, [usuario.id], guia.id);
        avisarBases();
        await guias.limparEReabrir(guia, () => {
          autenticados.delete(guia.id);
          guia.nomeAutenticado = null;
          acessoInicialUsado.add(guia.id);
        });
        enviar(janela, 'avisar', { tipo: 'aviso', texto: `Acesso de ${usuario.nome} expirado em ${base.nome}. Usuário, senha e sessão apagados deste computador.` });
      })().catch((erro: unknown) => {
        registrar('erro', 'Falha ao apagar o usuário expirado', erro);
        enviar(janela, 'avisar', { tipo: 'erro', texto: `Acesso de ${usuario.nome} expirado em ${base.nome}. A sessão não foi apagada: use Limpar dados e recarregar base, na barra superior.` });
      });
    });

    wc.ipc.on('navegador:base:falha', (e) => {
      const p = perfilDe(e);
      if (p) registrar('erro', 'Falha no preenchimento do login', { baseId: p.base.id });
    });
  });

  guias.aoNavegar((guiaId, wc) => {
    const guia = guias.porWebContents(wc);
    const base = guia && repo.obter(guia.baseId);
    const url = wc.getURL();
    if (!guia || !base || !podePreencherLogin(url, base.url)) {
      automaticos.delete(guiaId);
      descartar(guiaId);
      return;
    }
    // Uma etapa intermediária da própria base pode existir entre o envio e a entrada no Om.
    if (!ehPaginaDoSistema(url, base.url)) return;
    const automatico = automaticos.get(guiaId);
    automaticos.delete(guiaId);
    const pendente = pendentes.get(guiaId);
    if (pendente && (base.id !== pendente.baseId || base.url !== pendente.url)) {
      descartar(guiaId);
      return;
    }
    if (pendente?.confirmada) return;
    if (pendente || !autenticados.has(guiaId)) {
      const perfil = guia.usuarioSalvoId ?? guia.usuarioId;
      const usuarioId = automatico?.usuarioId ?? (acessoInicialUsado.has(guiaId) ? null : perfil);
      const usuario = base.usuarios.find((u) => u.id === usuarioId);
      autenticados.set(guiaId, usuario?.id ?? null);
      guia.nomeAutenticado = pendente?.conta.nome ?? usuario?.nome ?? null;
      guias.avisar();
    }
    acessoInicialUsado.add(guiaId);
    if (!pendente?.senhaCifrada) {
      descartar(guiaId);
      return;
    }
    pendente.confirmada = true;
    enviar(janela, 'perguntarSenha', {
      id: pendente.id,
      texto: `Use a senha de ${pendente.conta.nome} em ${base.nome} para entrar automaticamente neste computador.`,
    });
  });
  guias.aoFechar((guiaId) => {
    acessoInicialUsado.delete(guiaId);
    autenticados.delete(guiaId);
    automaticos.delete(guiaId);
    entradasAutomaticas.delete(guiaId);
    descartar(guiaId);
  });

  async function limparERecarregarBase(): Promise<void> {
    const guia = guias.guiaAtiva();
    const base = guia && repo.obter(guia.baseId);
    if (!guia || !base) return;
    const usuarioId = autenticados.get(guia.id);
    const temSenha = base.usuarios.some((u) => u.id === usuarioId && u.senhaCifrada);
    const reentrar = temSenha && ehPaginaDoSistema(guia.view.webContents.getURL(), base.url);
    await guias.limparEReabrir(guia, () => {
      autenticados.delete(guia.id);
      if (reentrar) acessoInicialUsado.delete(guia.id);
      else {
        guia.nomeAutenticado = null;
        acessoInicialUsado.add(guia.id);
      }
    });
  }
  tratar(janela, 'limparERecarregarBase', limparERecarregarBase);

  /** A guia sai de cena (a view fica acima do HTML) enquanto a pergunta está aberta; a foto dela fica no lugar. */
  tratar(janela, 'confirmacaoAberta', (aberto) => {
    if (typeof aberto !== 'boolean') throw new Error('Estado do modal inválido.');
    guias.esconderAtiva(aberto, 'confirmacao');
  });

  tratar(janela, 'responderSenha', async (id, salvar) => {
    if (typeof id !== 'string' || typeof salvar !== 'boolean') throw new Error('Resposta de senha inválida.');
    const entrada = [...pendentes].find(([, p]) => p.id === id && p.confirmada);
    if (!entrada) {
      if (salvar) avisarFalha();
      return;
    }
    const [guiaId, pendente] = entrada;
    descartar(guiaId);
    if (!salvar || !pendente.senhaCifrada) return;
    try {
      const senha = cofre.decifrar(pendente.senhaCifrada);
      const usuarioId = await repo.gravarSenhaDoLogin(pendente.baseId, pendente.url, pendente.conta, senha);
      if (!usuarioId) {
        avisarFalha();
        return;
      }
      recusados.delete(chave(pendente.baseId, usuarioId));
      const guia = guias.guia(guiaId);
      if (guia?.nomeAutenticado === pendente.conta.nome && autenticados.has(guiaId)) {
        autenticados.set(guiaId, usuarioId);
        guias.vincularUsuarioSalvo(guiaId, usuarioId);
      }
      avisarBases();
    } catch {
      registrar('erro', 'Falha ao gravar a senha confirmada', { baseId: pendente.baseId });
      avisarFalha();
    }
  });
  return limparERecarregarBase;
}
