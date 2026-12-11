import { TEXTOS } from '../textos.ts';
import { botao, el, novoId } from '../utilidades.ts';
import { icone } from '../icones.ts';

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
  /** Termina quando a tela nova está montada: só então dá para focar algo nela. */
  redesenhar: () => Promise<void>;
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

function celula(classe: string, ...filhos: (Node | string)[]): HTMLElement {
  const c = el('div', `usuarios__celula ${classe}`.trim());
  c.setAttribute('role', 'cell');
  c.append(...filhos);
  return c;
}

/** Login automático = senha salva. Marcar pede a senha; desmarcar apaga a salva ao gravar. */
function marcaDeLogin(u: RascunhoDeUsuario, ctx: Contexto, aoMarcar: () => void): HTMLInputElement {
  const marca = el('input', 'marca');
  marca.type = 'checkbox';
  marca.setAttribute('aria-label', u.nome ? T.loginAutomaticoDe(u.nome) : T.colunaAutomatico);
  marca.disabled = !ctx.cofre;
  marca.checked = ctx.cofre && (u.id ? (u.temSenha && !u.removerSenha) || u.editandoSenha : u.salvarSenha);
  marca.addEventListener('change', () => {
    if (!u.id) {
      u.salvarSenha = marca.checked;
    } else if (marca.checked) {
      if (u.removerSenha) u.removerSenha = false;
      else u.editandoSenha = true;
    } else if (u.editandoSenha) {
      u.editandoSenha = false;
      u.senhaNova = '';
    } else {
      u.removerSenha = true;
    }
    ctx.aoMudar();
    aoMarcar();
  });
  return marca;
}

function celulaDaSenha(u: RascunhoDeUsuario, ctx: Contexto): HTMLElement {
  if (!ctx.cofre) return celula('', el('span', 'usuarios__mudo', T.semSenha));
  if (u.removerSenha) return celula('', el('span', 'usuarios__mudo', T.senhaSeraApagada));
  if (u.editandoSenha) {
    const i = entrada(T.senhaDe(u.nome), 'password', u.senhaNova, (v) => {
      u.senhaNova = v;
      ctx.aoMudar();
    });
    i.placeholder = T.senha;
    return celula('', i);
  }
  if (!u.temSenha) return celula('', el('span', 'usuarios__mudo', T.semSenha));
  const alterar = botao(T.alterarSenha, 'botao botao--pequeno', () => {
    u.editandoSenha = true;
    void ctx.redesenhar().then(() => focarSenha(u));
  });
  alterar.setAttribute('aria-label', T.alterarSenhaDe(u.nome));
  return celula('usuarios__celula--senha', el('span', 'usuarios__pontos', '••••••••'), alterar);
}

function focarSenha(u: RascunhoDeUsuario): void {
  document.querySelector<HTMLInputElement>(`[data-usuario="${u.chave}"] input[type="password"]`)?.focus();
}

function inicial(nome: string): string {
  return (nome.trim()[0] ?? '').toUpperCase();
}

function avatar(nome: string): HTMLElement {
  const a = el('span', 'usuarios__avatar', inicial(nome));
  a.setAttribute('aria-hidden', 'true');
  return a;
}

function linha(u: RascunhoDeUsuario, lista: RascunhoDeUsuario[], ctx: Contexto): HTMLElement {
  const l = el('div', 'usuarios__linha');
  l.setAttribute('role', 'row');
  l.dataset.usuario = u.chave;
  const remover = botao('', 'botao-icone', () => {
    lista.splice(lista.indexOf(u), 1);
    void ctx.redesenhar();
  });
  remover.append(icone('lixeira'));
  remover.setAttribute('aria-label', T.removerUsuario(u.nome));
  remover.title = T.removerUsuario(u.nome);

  if (!u.id) {
    const foto = avatar(u.nome);
    const nome = entrada(T.usuario, 'text', u.nome, (v) => {
      u.nome = v;
      foto.textContent = inicial(v);
      ctx.aoMudar();
    });
    nome.classList.add('linha__entrada--maiusculas');
    const senha = entrada(T.senha, 'password', u.senhaNova, (v) => {
      u.senhaNova = v;
      ctx.aoMudar();
    });
    senha.disabled = !u.salvarSenha;
    const marca = marcaDeLogin(u, ctx, () => {
      senha.disabled = !u.salvarSenha;
    });
    l.append(
      celula('usuarios__celula--nome', foto, nome),
      ctx.cofre ? celula('', senha) : celula('', el('span', 'usuarios__mudo', T.semSenha)),
      celula('usuarios__celula--centro', marca),
      celula('usuarios__celula--centro', remover),
    );
    return l;
  }

  l.append(
    celula('usuarios__celula--nome', avatar(u.nome), el('span', 'usuarios__nome', u.nome)),
    celulaDaSenha(u, ctx),
    celula('usuarios__celula--centro', marcaDeLogin(u, ctx, () => {
      void ctx.redesenhar().then(() => {
        if (u.editandoSenha) focarSenha(u);
      });
    })),
    celula('usuarios__celula--centro', remover),
  );
  return l;
}

function cabecalho(): HTMLElement {
  const c = el('div', 'usuarios__linha usuarios__linha--cabecalho');
  c.setAttribute('role', 'row');
  for (const [texto, classe] of [[T.usuario, ''], [T.senha, ''], [T.colunaAutomatico, 'usuarios__celula--centro'], [T.colunaExcluir, 'usuarios__celula--centro']]) {
    const h = el('div', `usuarios__celula ${classe}`.trim(), texto);
    h.setAttribute('role', 'columnheader');
    c.append(h);
  }
  return c;
}

export function linhasDeUsuarios(lista: RascunhoDeUsuario[], ctx: Contexto): HTMLElement {
  const grupo = el('div', 'lista usuarios');
  grupo.setAttribute('role', 'table');
  grupo.setAttribute('aria-label', T.grupoUsuarios);
  if (lista.length) {
    grupo.append(cabecalho());
    for (const u of lista) grupo.append(linha(u, lista, ctx));
  } else {
    grupo.append(el('p', 'usuarios__vazio', T.nenhumUsuario));
  }
  const rodape = el('div', 'lista__rodape');
  const mais = botao(T.adicionarUsuario, 'botao-adicionar', () => {
    lista.push({ chave: novoId('usuario'), nome: '', temSenha: false, senhaNova: '', salvarSenha: true, removerSenha: false, editandoSenha: false });
    const chave = lista.at(-1)!.chave;
    void ctx.redesenhar().then(() => document.querySelector<HTMLInputElement>(`[data-usuario="${chave}"] input`)?.focus());
  });
  mais.prepend(icone('mais'));
  rodape.append(mais);
  if (!ctx.cofre) rodape.append(el('span', 'lista__aviso', T.semCofre));
  grupo.append(rodape);
  return grupo;
}
