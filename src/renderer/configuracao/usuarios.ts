import { TEXTOS } from '../textos.ts';
import { botao, el, novoId } from '../utilidades.ts';

const T = TEXTOS.configuracao;

export interface RascunhoDeUsuario {
  /** Identifica a linha na tela, inclusive antes de o usuário ter id. */
  chave: string;
  id?: string;
  nome: string;
  temSenha: boolean;
  senhaNova: string;
  salvarSenha: boolean;
  removerSenha: boolean;
  editandoSenha: boolean;
}

interface Contexto {
  cofre: boolean;
  aoMudar: () => void;
  redesenhar: () => void;
}

function entrada(rotulo: string, tipo: 'text' | 'password', valor: string, aoDigitar: (v: string) => void): HTMLInputElement {
  const i = el('input', 'linha__entrada linha__entrada--compacta');
  i.type = tipo;
  i.value = valor;
  i.placeholder = rotulo;
  i.setAttribute('aria-label', rotulo);
  i.spellcheck = false;
  i.autocomplete = tipo === 'password' ? 'new-password' : 'off';
  i.addEventListener('input', () => aoDigitar(i.value));
  return i;
}

export function interruptor(rotulo: string, ligado: boolean, aoMudar: (v: boolean) => void): HTMLElement {
  const label = el('label', 'interruptor');
  const input = el('input');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.checked = ligado;
  input.addEventListener('change', () => aoMudar(input.checked));
  label.append(input, el('span', 'interruptor__texto', rotulo));
  return label;
}

function situacao(u: RascunhoDeUsuario): string {
  if (u.removerSenha) return T.senhaSeraApagada;
  return u.temSenha ? T.senhaSalva : T.semSenha;
}

function linha(u: RascunhoDeUsuario, lista: RascunhoDeUsuario[], ctx: Contexto): HTMLElement {
  const l = el('div', 'linha linha--usuario');
  l.dataset.usuario = u.chave;
  const remover = botao('−', 'botao-icone', () => {
    lista.splice(lista.indexOf(u), 1);
    ctx.redesenhar();
  });
  remover.setAttribute('aria-label', T.removerUsuario(u.nome));

  if (!u.id) {
    const nome = entrada(T.usuario, 'text', u.nome, (v) => {
      u.nome = v;
      ctx.aoMudar();
    });
    nome.classList.add('linha__entrada--maiusculas');
    l.append(nome);
    if (ctx.cofre) {
      const senha = entrada(T.senha, 'password', u.senhaNova, (v) => {
        u.senhaNova = v;
        ctx.aoMudar();
      });
      senha.disabled = !u.salvarSenha;
      l.append(senha, interruptor(T.salvarSenha, u.salvarSenha, (v) => {
        u.salvarSenha = v;
        senha.disabled = !v;
        ctx.aoMudar();
      }));
    }
    l.append(remover);
    return l;
  }

  l.append(el('span', 'linha__rotulo linha__rotulo--usuario', u.nome));
  if (u.editandoSenha && ctx.cofre) {
    l.append(entrada(T.senha, 'password', u.senhaNova, (v) => {
      u.senhaNova = v;
      ctx.aoMudar();
    }));
  } else {
    l.append(el('span', `linha__situacao${u.temSenha && !u.removerSenha ? ' linha__situacao--ok' : ''}`, situacao(u)));
    if (ctx.cofre && !u.temSenha) {
      l.append(botao(T.definirSenha, 'botao botao--pequeno', () => {
        u.editandoSenha = true;
        ctx.redesenhar();
      }));
    }
    if (u.temSenha && !u.removerSenha) {
      l.append(botao(T.removerSenha, 'botao botao--pequeno', () => {
        u.removerSenha = true;
        ctx.redesenhar();
      }));
    }
  }
  l.append(remover);
  return l;
}

export function linhasDeUsuarios(lista: RascunhoDeUsuario[], ctx: Contexto): HTMLElement {
  const grupo = el('div', 'lista lista--usuarios');
  for (const u of lista) grupo.append(linha(u, lista, ctx));
  const rodape = el('div', 'lista__rodape');
  const mais = botao('+', 'botao-icone', () => {
    lista.push({ chave: novoId('usuario'), nome: '', temSenha: false, senhaNova: '', salvarSenha: true, removerSenha: false, editandoSenha: false });
    ctx.redesenhar();
    const nova = grupo.ownerDocument.querySelector<HTMLInputElement>(`[data-usuario="${lista.at(-1)!.chave}"] input`);
    nova?.focus();
  });
  mais.setAttribute('aria-label', T.adicionarUsuario);
  rodape.append(mais);
  if (!ctx.cofre) rodape.append(el('span', 'lista__aviso', T.semCofre));
  grupo.append(rodape);
  return grupo;
}
