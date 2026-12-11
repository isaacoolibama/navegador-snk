import type { BaseParaTela } from '../main/dados/modelo.ts';
import { NOME_DO_APP } from '../compartilhado/marca.ts';
import { mostrarAviso } from './faixa.ts';
import { TEXTOS } from './textos.ts';
import { assinaturaAgitCode, el, enderecoCurto, pedirConfiguracao, textoDoIcone } from './utilidades.ts';

const T = TEXTOS.inicio;

export function logoDaBase(base: Pick<BaseParaTela, 'logoUrl' | 'cor' | 'nome' | 'sigla'>, classe: string): HTMLElement {
  if (base.logoUrl) {
    const img = el('img', `${classe} ${classe}--imagem`);
    img.src = base.logoUrl;
    img.alt = '';
    return img;
  }
  const span = el('span', classe, textoDoIcone(base.nome, base.sigla));
  span.style.background = base.cor;
  return span;
}

function cartao(base: BaseParaTela): HTMLElement {
  const c = el('article', `cartao${base.borda ? ' cartao--borda' : ''}`);
  c.dataset.baseId = base.id;
  c.style.setProperty('--cor-da-base', base.cor);

  const topo = el('div', 'cartao__topo');
  const textos = el('div', 'cartao__textos');
  const nome = el('h3', 'cartao__nome', base.nome);
  const endereco = el('span', 'cartao__endereco', enderecoCurto(base.url));
  nome.title = base.nome;
  endereco.title = base.url;
  textos.append(nome, endereco);
  const editar = el('button', 'cartao__editar');
  editar.type = 'button';
  editar.setAttribute('aria-label', T.editar(base.nome));
  editar.title = T.editar(base.nome);
  editar.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13l.6-2.6L10.8 3.2a1.2 1.2 0 0 1 1.7 0l.3.3a1.2 1.2 0 0 1 0 1.7L5.6 12.4z M9.6 4.4l2 2" /></svg>';
  editar.addEventListener('click', () => pedirConfiguracao({ baseId: base.id }));
  const acoes = el('div', 'cartao__acoes');
  acoes.append(editar);
  topo.append(logoDaBase(base, 'logo'), textos, acoes);

  const usuarios = el('div', 'cartao__usuarios');
  if (base.usuarios.length === 0) {
    const abrir = el('button', 'usuario', T.abrirBase);
    abrir.type = 'button';
    abrir.setAttribute('aria-label', T.abrir(base.nome));
    abrir.addEventListener('click', () => abrirSemLogin(base));
    usuarios.append(abrir);
  }
  for (const u of base.usuarios) {
    const b = el('button', 'usuario', u.nome);
    b.type = 'button';
    b.title = T.entrarComo(u.nome, base.nome);
    b.addEventListener('click', () => void window.navegador.abrirPerfil(base.id, u.id));
    usuarios.append(b);
  }
  c.append(topo, usuarios);
  if (base.usuarios.length) c.append(botaoSemLogin(base));
  return c;
}

function abrirSemLogin(base: BaseParaTela): void {
  window.navegador.abrirBase(base.id).catch((erro: unknown) => {
    console.error(erro);
    mostrarAviso({ tipo: 'erro', texto: T.falhaAoAbrir });
  });
}

/** Rodapé do cartão: abre a base numa guia nova, sem login automático, para entrar com outro usuário. */
function botaoSemLogin(base: BaseParaTela): HTMLButtonElement {
  const b = el('button', 'cartao__outro');
  b.type = 'button';
  b.title = T.abrirSemLogin(base.nome);
  b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 2.5h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-3 M6 11l3-3-3-3 M9 8H2.5" /></svg>';
  b.append(document.createTextNode(T.outroUsuario));
  b.addEventListener('click', () => abrirSemLogin(base));
  return b;
}

type ModoDoInicio = 'cartoes' | 'lista';
const CHAVE_DO_MODO = 'navegador.modoDoInicio';

function modoSalvo(): ModoDoInicio {
  return localStorage.getItem(CHAVE_DO_MODO) === 'lista' ? 'lista' : 'cartoes';
}

/** Alterna entre cartões e lista; a escolha fica guardada neste computador. */
function seletorDeModo(grade: HTMLElement): HTMLElement {
  const grupo = el('div', 'modo');
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', T.modo);
  const opcoes: [ModoDoInicio, string, string][] = [
    ['cartoes', T.modoCartoes, '<path d="M2.5 2.5h4.5v4.5H2.5z M9 2.5h4.5v4.5H9z M2.5 9h4.5v4.5H2.5z M9 9h4.5v4.5H9z" />'],
    ['lista', T.modoLista, '<path d="M2.5 3.5h11 M2.5 8h11 M2.5 12.5h11" />'],
  ];
  const aplicar = (modo: ModoDoInicio) => {
    grade.classList.toggle('grade--lista', modo === 'lista');
    for (const b of grupo.querySelectorAll<HTMLButtonElement>('button')) b.setAttribute('aria-pressed', String(b.dataset.modo === modo));
  };
  for (const [modo, rotulo, desenho] of opcoes) {
    const b = el('button', 'modo__opcao');
    b.type = 'button';
    b.dataset.modo = modo;
    b.title = rotulo;
    b.setAttribute('aria-label', rotulo);
    b.innerHTML = `<svg viewBox="0 0 16 16" aria-hidden="true">${desenho}</svg>`;
    b.addEventListener('click', () => {
      localStorage.setItem(CHAVE_DO_MODO, modo);
      aplicar(modo);
    });
    grupo.append(b);
  }
  aplicar(modoSalvo());
  return grupo;
}

function apresentacao(semBases: boolean): HTMLElement {
  const cabecalho = el('header', 'apresentacao');
  const textos = el('div', 'apresentacao__textos');
  textos.append(el('h1', 'apresentacao__titulo', NOME_DO_APP));
  if (semBases) {
    const cadastrar = el('button', 'botao botao--principal apresentacao__acao', T.cadastrar);
    cadastrar.type = 'button';
    cadastrar.addEventListener('click', () => pedirConfiguracao({ nova: true }));
    textos.append(el('p', 'apresentacao__estado', T.vazioTitulo), el('p', 'apresentacao__descricao', T.vazioTexto), cadastrar);
  }

  const imagem = el('div', 'apresentacao__ilustracao');
  const icone = el('img', 'apresentacao__icone');
  icone.src = 'imagens/icone.png';
  icone.alt = '';
  imagem.append(icone);
  const assinatura = assinaturaAgitCode();
  assinatura.classList.add('apresentacao__assinatura');
  cabecalho.append(textos, imagem, assinatura);
  return cabecalho;
}

function secaoDeBases(bases: BaseParaTela[]): HTMLElement {
  const nova = el('button', 'cartao cartao--nova');
  nova.type = 'button';
  const mais = el('span', 'cartao__mais', '+');
  mais.setAttribute('aria-hidden', 'true');
  nova.append(mais, document.createTextNode(T.novaBase));
  nova.addEventListener('click', () => pedirConfiguracao({ nova: true }));

  const grade = el('div', 'grade');
  grade.append(...bases.map(cartao), nova);
  const secao = el('section', 'inicio__bases');
  const cabecalho = el('div', 'inicio__cabecalho');
  cabecalho.append(el('h2', 'inicio__titulo', T.titulo), seletorDeModo(grade));
  secao.append(cabecalho, el('p', 'inicio__dica', T.dica), grade);
  return secao;
}

function renderizarInicio(raiz: HTMLElement, bases: BaseParaTela[]): void {
  const pagina = el('div', 'inicio__pagina');
  pagina.append(apresentacao(bases.length === 0));
  if (bases.length) pagina.append(secaoDeBases(bases));
  raiz.replaceChildren(pagina);
}

export async function atualizarInicio(): Promise<void> {
  renderizarInicio(document.getElementById('inicio')!, await window.navegador.listarBases());
}
