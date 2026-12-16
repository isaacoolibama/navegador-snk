/**
 * Modelo do cadastro: bases, usuários e o que a interface pode ver deles.
 * Regras puras, sem Electron, para poderem ser testadas com o runner do Node.
 */

export type Tema = 'sistema' | 'claro' | 'escuro';

/** Como a guia em uso se destaca na barra. */
export type EstiloDaGuiaAtiva = 'fundo' | 'linha' | 'faixa' | 'tingido' | 'ponto';

export const ESTILOS_DA_GUIA_ATIVA: readonly EstiloDaGuiaAtiva[] = ['fundo', 'linha', 'faixa', 'tingido', 'ponto'];

export function ehEstiloDaGuiaAtiva(valor: unknown): valor is EstiloDaGuiaAtiva {
  return typeof valor === 'string' && (ESTILOS_DA_GUIA_ATIVA as readonly string[]).includes(valor);
}

export interface Usuario {
  id: string;
  nome: string;
  /** Senha cifrada pelo cofre do sistema, em base64; null quando não há senha salva. */
  senhaCifrada: string | null;
}

export interface Base {
  id: string;
  nome: string;
  url: string;
  cor: string;
  /** Destaca o cartão e a guia com a cor da base (ex.: produção em vermelho). */
  borda: boolean;
  /** Nome do arquivo do logo na pasta de logos; null usa as iniciais sobre a cor. */
  logo: string | null;
  /** Texto do ícone sem logo, escolhido pela pessoa; null usa as iniciais do nome. Ausente em arquivos antigos. */
  sigla?: string | null;
  usuarios: Usuario[];
}

export interface ArquivoDeBases {
  versao: 1;
  bases: Base[];
}

/** O que a interface do app recebe: nunca a senha, nem cifrada. */
export interface UsuarioParaTela {
  id: string;
  nome: string;
  temSenha: boolean;
}

export interface BaseParaTela {
  id: string;
  nome: string;
  url: string;
  cor: string;
  borda: boolean;
  logoUrl: string | null;
  /** Sigla manual do ícone; null usa as iniciais do nome. */
  sigla: string | null;
  usuarios: UsuarioParaTela[];
}

export interface EntradaDeUsuario {
  id?: string;
  nome: string;
  senhaNova?: string;
  removerSenha?: boolean;
}

export interface EntradaDeBase {
  id?: string;
  nome: string;
  url: string;
  cor: string;
  /** Ausente mantém o que estava (falso numa base nova). */
  borda?: boolean;
  /** PNG novo do logo; null remove o logo; ausente mantém o atual. */
  logoPng?: Uint8Array | null;
  /** Sigla do ícone; null volta às iniciais do nome; ausente mantém a atual. */
  sigla?: string | null;
  usuarios: EntradaDeUsuario[];
}

export interface GuiaParaTela {
  id: string;
  baseId: string;
  usuarioId: string | null;
  /** Dica da guia, com o usuário quando há perfil vinculado. */
  titulo: string;
  /** O que a guia mostra: o nome da base e, quando conhecido, o usuário. */
  nomeDaBase: string;
  nomeDoUsuario: string | null;
  cor: string;
  borda: boolean;
  /** Sigla manual do ícone da base; null usa as iniciais. */
  sigla: string | null;
  logoUrl: string | null;
  carregando: boolean;
  /** Limpando os dados e reabrindo: a guia fica escondida e a interface mostra o andamento. */
  limpando: boolean;
}

export type SituacaoDoWc =
  | { estado: 'ligado'; versao: string; nossa: boolean }
  | { estado: 'parado' }
  | { estado: 'iniciando' }
  | { estado: 'baixando'; progresso: number }
  | { estado: 'instalando' }
  | { estado: 'aguardando-instalador' }
  | { estado: 'sem-conexao' }
  | { estado: 'erro'; mensagem: string };

export type SituacaoDaAtualizacao =
  | { estado: 'atualizado'; versao: string }
  | { estado: 'procurando' }
  | { estado: 'baixando'; progresso: number; versaoNova: string }
  | { estado: 'pronta'; versaoNova: string; notas?: string }
  | { estado: 'sem-conexao' }
  | { estado: 'erro'; mensagem: string };

export const MENSAGEM_ENDERECO_INVALIDO = 'Informe um endereço http ou https, como https://empresa.com.br/mge.';

/**
 * Leva qualquer forma digitada do endereço da base para `<origem>/mge/`, que é onde a
 * tela de login do Sankhya fica. Sem esquema, assume https.
 */
export function normalizarEndereco(texto: string): { ok: true; url: string } | { ok: false; mensagem: string } {
  const limpo = texto.trim();
  if (!limpo || /\s/.test(limpo)) {
    return { ok: false, mensagem: MENSAGEM_ENDERECO_INVALIDO };
  }
  const comEsquema = /^[a-z][a-z0-9+.-]*:\/\//i.test(limpo) ? limpo : `https://${limpo}`;
  let endereco: URL;
  try {
    endereco = new URL(comEsquema);
  } catch {
    return { ok: false, mensagem: MENSAGEM_ENDERECO_INVALIDO };
  }
  if ((endereco.protocol !== 'http:' && endereco.protocol !== 'https:') || !endereco.hostname) {
    return { ok: false, mensagem: MENSAGEM_ENDERECO_INVALIDO };
  }
  return { ok: true, url: `${endereco.origin}/mge/` };
}

/** Usuário do Sankhya é comparado e gravado em maiúsculas, sem espaços nas pontas. */
export function normalizarUsuario(nome: string): string {
  return nome.trim().toUpperCase();
}

const COR = /^#[0-9a-f]{6}$/i;
const SIGLA = /^[\p{L}\p{N}]{1,3}$/u;

/** Sigla do ícone em maiúsculas, sem espaços nas pontas; vazia vira null (iniciais automáticas). */
export function normalizarSigla(sigla: string): string | null {
  const s = sigla.trim().toUpperCase();
  return s || null;
}

export function validarEntradaDeBase(e: EntradaDeBase): string[] {
  const mensagens: string[] = [];
  if (!e.nome.trim()) mensagens.push('Informe o nome da base.');
  const endereco = normalizarEndereco(e.url);
  if (!endereco.ok) mensagens.push(endereco.mensagem);
  if (!COR.test(e.cor)) mensagens.push('Escolha uma cor da lista.');
  // A entrada vem da interface: qualquer coisa além de texto ou null é recusada.
  if (e.sigla !== undefined && e.sigla !== null) {
    const sigla = typeof e.sigla === 'string' ? normalizarSigla(e.sigla) : '';
    if (sigla !== null && !SIGLA.test(sigla)) mensagens.push('Use até 3 letras ou números na sigla.');
  }
  const vistos = new Set<string>();
  for (const u of e.usuarios) {
    const nome = normalizarUsuario(u.nome);
    if (!nome) {
      mensagens.push('Informe o nome de cada usuário.');
    } else if (vistos.has(nome)) {
      mensagens.push(`O usuário ${nome} aparece duas vezes.`);
    }
    vistos.add(nome);
  }
  return mensagens;
}

export function paraTela(b: Base, logoUrl: string | null): BaseParaTela {
  return {
    id: b.id,
    nome: b.nome,
    url: b.url,
    cor: b.cor,
    borda: b.borda === true,
    logoUrl,
    sigla: b.sigla ?? null,
    usuarios: b.usuarios.map((u) => ({ id: u.id, nome: u.nome, temSenha: u.senhaCifrada !== null })),
  };
}
