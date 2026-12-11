import { randomUUID } from 'node:crypto';
import { rename } from 'node:fs/promises';
import { join } from 'node:path';
import type { Cofre } from '../cofre.ts';
import { apagarLogo, gravarLogo } from '../logos.ts';
import { ArquivoCorrompidoError, gravarJsonAtomico, lerJson } from './gravacao.ts';
import {
  normalizarEndereco,
  normalizarSigla,
  normalizarUsuario,
  validarEntradaDeBase,
  type ArquivoDeBases,
  type Base,
  type EntradaDeBase,
  type Usuario,
} from './modelo.ts';

export class EntradaInvalidaError extends Error {
  readonly mensagens: string[];

  constructor(mensagens: string[]) {
    super(mensagens.join(' '));
    this.mensagens = mensagens;
    this.name = 'EntradaInvalidaError';
  }
}

function carimbo(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function ehArquivoDeBases(v: unknown): v is ArquivoDeBases {
  const a = v as ArquivoDeBases;
  return !!a && a.versao === 1 && Array.isArray(a.bases);
}

/** Cadastro de bases em `bases.json`, com as senhas sempre cifradas pelo cofre. */
export class RepositorioDeBases {
  private bases: Base[] = [];
  private fila = Promise.resolve();
  private readonly caminho: string;
  private readonly pasta: string;
  private readonly cofre: Cofre;

  constructor(pasta: string, cofre: Cofre) {
    this.pasta = pasta;
    this.cofre = cofre;
    this.caminho = join(pasta, 'bases.json');
  }

  /**
   * Lê o cadastro. Arquivo ilegível ou de versão desconhecida nunca é sobrescrito: é guardado
   * com outro nome e o app começa vazio, avisando.
   */
  async carregar(): Promise<{ avisoDeCorrompido: boolean }> {
    let bruto: unknown;
    try {
      bruto = await lerJson<unknown>(this.caminho);
    } catch (erro) {
      if (!(erro instanceof ArquivoCorrompidoError)) throw erro;
      return this.guardarCorrompido();
    }
    if (bruto === null) {
      this.bases = [];
      return { avisoDeCorrompido: false };
    }
    if (!ehArquivoDeBases(bruto)) return this.guardarCorrompido();
    // Arquivo de antes da borda ou da sigla: o campo não existe e vale falso ou automático.
    this.bases = bruto.bases.map((b) => ({ ...b, borda: b.borda === true, sigla: typeof b.sigla === 'string' ? b.sigla : null }));
    return { avisoDeCorrompido: false };
  }

  private async guardarCorrompido(): Promise<{ avisoDeCorrompido: boolean }> {
    await rename(this.caminho, `${this.caminho}.corrompido-${carimbo()}`);
    this.bases = [];
    return { avisoDeCorrompido: true };
  }

  listar(): Base[] {
    return this.bases;
  }

  obter(id: string): Base | undefined {
    return this.bases.find((b) => b.id === id);
  }

  salvar(e: EntradaDeBase): Promise<Base> {
    return this.enfileirar(() => this.salvarBase(e));
  }

  private async salvarBase(e: EntradaDeBase): Promise<Base> {
    const mensagens = validarEntradaDeBase(e);
    if (mensagens.length) throw new EntradaInvalidaError(mensagens);
    const endereco = normalizarEndereco(e.url);
    if (!endereco.ok) throw new EntradaInvalidaError([endereco.mensagem]);

    const anterior = e.id ? this.obter(e.id) : undefined;
    const id = anterior?.id ?? randomUUID();
    const usuarios: Usuario[] = e.usuarios.map((u) => {
      const existente = u.id ? anterior?.usuarios.find((x) => x.id === u.id) : undefined;
      let senhaCifrada = existente?.senhaCifrada ?? null;
      if (u.removerSenha) senhaCifrada = null;
      if (u.senhaNova) senhaCifrada = this.cofre.disponivel() ? this.cofre.cifrar(u.senhaNova) : null;
      return { id: existente?.id ?? randomUUID(), nome: normalizarUsuario(u.nome), senhaCifrada };
    });

    let logo = anterior?.logo ?? null;
    if (e.logoPng === null) {
      if (anterior?.logo) await apagarLogo(this.pasta, id);
      logo = null;
    } else if (e.logoPng) {
      logo = await gravarLogo(this.pasta, id, e.logoPng);
    }

    const borda = e.borda ?? anterior?.borda ?? false;
    const sigla = e.sigla === undefined ? (anterior?.sigla ?? null) : e.sigla === null ? null : normalizarSigla(e.sigla);
    const base: Base = { id, nome: e.nome.trim(), url: endereco.url, cor: e.cor, borda, logo, sigla, usuarios };
    const bases = anterior ? this.bases.map((b) => (b.id === id ? base : b)) : [...this.bases, base];
    await this.gravar(bases);
    this.bases = bases;
    return base;
  }

  /** Só age sobre base cadastrada, e usa o id gravado, nunca o recebido. */
  excluir(id: string): Promise<void> {
    return this.enfileirar(() => this.excluirBase(id));
  }

  private async excluirBase(id: string): Promise<void> {
    const base = this.obter(id);
    if (!base) return;
    const bases = this.bases.filter((b) => b !== base);
    if (base.logo) await apagarLogo(this.pasta, base.id);
    await this.gravar(bases);
    this.bases = bases;
  }

  /** Tira o usuário (e a senha dele) da base; false quando ele já não estava lá. */
  removerUsuario(baseId: string, usuarioId: string): Promise<boolean> {
    return this.atualizarUsuarios(baseId, (usuarios) => usuarios.filter((u) => u.id !== usuarioId));
  }

  /** Apaga todas as senhas salvas da base, mantendo a base e os usuários. */
  apagarSenhas(baseId: string): Promise<boolean> {
    return this.atualizarUsuarios(baseId, (usuarios) => usuarios.map((u) => ({ ...u, senhaCifrada: null })));
  }

  private atualizarUsuarios(baseId: string, mudar: (usuarios: Usuario[]) => Usuario[]): Promise<boolean> {
    return this.enfileirar(async () => {
      const base = this.obter(baseId);
      if (!base) return false;
      const usuarios = mudar(base.usuarios);
      const mudou = usuarios.length !== base.usuarios.length || usuarios.some((u, i) => u.senhaCifrada !== base.usuarios[i]?.senhaCifrada);
      if (!mudou) return false;
      const bases = this.bases.map((b) => (b === base ? { ...base, usuarios } : b));
      await this.gravar(bases);
      this.bases = bases;
      return true;
    });
  }

  senhaDe(baseId: string, usuarioId: string): string | null {
    const cifrada = this.obter(baseId)?.usuarios.find((u) => u.id === usuarioId)?.senhaCifrada;
    return cifrada ? this.cofre.decifrar(cifrada) : null;
  }

  /** Grava a senha de um usuário já cadastrado; false quando não há cofre. */
  async gravarSenha(baseId: string, usuarioId: string, senha: string): Promise<boolean> {
    return !!(await this.guardarCredencial(baseId, { id: usuarioId }, senha));
  }

  gravarSenhaDoLogin(baseId: string, url: string, conta: { id: string; nome: string } | { nome: string }, senha: string): Promise<string | null> {
    return this.guardarCredencial(baseId, conta, senha, url);
  }

  private guardarCredencial(baseId: string, conta: { id: string; nome?: string } | { nome: string }, senha: string, url?: string): Promise<string | null> {
    return this.enfileirar(async () => {
      const base = this.obter(baseId);
      if (!base || (url !== undefined && base.url !== url) || !this.cofre.disponivel()) return null;
      const nome = conta.nome === undefined ? undefined : normalizarUsuario(conta.nome);
      const existente = 'id' in conta
        ? base.usuarios.find((u) => u.id === conta.id && (nome === undefined || u.nome === nome))
        : base.usuarios.find((u) => u.nome === nome);
      // Um perfil removido ou renomeado durante o login não deve receber aquela senha.
      const nomeDoUsuario = existente?.nome ?? nome;
      if (!nomeDoUsuario || ('id' in conta && !existente)) return null;
      const usuario: Usuario = { id: existente?.id ?? randomUUID(), nome: nomeDoUsuario, senhaCifrada: this.cofre.cifrar(senha) };
      const usuarios = existente ? base.usuarios.map((u) => u.id === usuario.id ? usuario : u) : [...base.usuarios, usuario];
      const atualizado = { ...base, usuarios };
      const bases = this.bases.map((b) => b === base ? atualizado : b);
      await this.gravar(bases);
      this.bases = bases;
      return usuario.id;
    });
  }

  private enfileirar<T>(acao: () => Promise<T>): Promise<T> {
    const operacao = this.fila.then(acao);
    this.fila = operacao.then(() => undefined, () => undefined);
    return operacao;
  }

  private async gravar(bases: Base[]): Promise<void> {
    const arquivo: ArquivoDeBases = { versao: 1, bases };
    await gravarJsonAtomico(this.caminho, arquivo);
  }
}
