import type { BaseParaTela, EntradaDeBase } from '../../main/dados/modelo.ts';
import { MENSAGEM_ENDERECO_INVALIDO } from '../../main/dados/modelo.ts';
import { logoDaBase } from '../inicio.ts';
import { TEXTOS } from '../textos.ts';
import { botao, el, iniciais, novoId } from '../utilidades.ts';
import { icone } from '../icones.ts';
import { LogoInvalidoError, processarLogo } from './logo.ts';
import { interruptor, linhasDeUsuarios, type RascunhoDeUsuario } from './usuarios.ts';

const T = TEXTOS.configuracao;

export const CORES = ['#E11D48', '#F59E0B', '#22C55E', '#0A84FF', '#BF5AF2', '#636366'] as const;

/** Cópia editável de uma base. Só vira gravação ao clicar em Salvar. */
export interface Rascunho {
  id?: string;
  nome: string;
  url: string;
  cor: string;
  borda: boolean;
  logoUrl: string | null;
  /** Ausente: mantém o logo; null: remove; bytes: logo novo. */
  logoPng?: Uint8Array | null;
  /** Sigla do ícone como digitada; vazia usa as iniciais do nome. */
  sigla: string;
  usuarios: RascunhoDeUsuario[];
}

export interface ErrosPorCampo {
  nome?: string;
  url?: string;
  outros: string[];
}

export function rascunhoDe(base?: BaseParaTela): Rascunho {
  if (!base) return { nome: '', url: '', cor: '#0A84FF', borda: false, logoUrl: null, sigla: '', usuarios: [] };
  return {
    id: base.id,
    nome: base.nome,
    url: base.url,
    cor: base.cor,
    borda: base.borda,
    logoUrl: base.logoUrl,
    sigla: base.sigla ?? '',
    usuarios: base.usuarios.map((u) => ({
      chave: novoId('usuario'), id: u.id, nome: u.nome, temSenha: u.temSenha, senhaNova: '', salvarSenha: true, removerSenha: false, editandoSenha: false,
    })),
  };
}

/** O que conta como alteração: campos que seriam gravados. */
export function assinatura(r: Rascunho): string {
  return JSON.stringify({
    nome: r.nome, url: r.url, cor: r.cor, borda: r.borda, sigla: r.sigla.trim().toUpperCase(), logo: r.logoPng === undefined ? 'mantem' : r.logoPng === null ? 'remove' : r.logoPng.length,
    usuarios: r.usuarios.map((u) => [u.id ?? null, u.nome, u.salvarSenha ? u.senhaNova : '', u.removerSenha]),
  });
}

export function paraEntrada(r: Rascunho): EntradaDeBase {
  const entrada: EntradaDeBase = {
    nome: r.nome,
    url: r.url,
    cor: r.cor,
    borda: r.borda,
    sigla: r.sigla.trim() ? r.sigla : null,
    usuarios: r.usuarios.map((u) => ({
      ...(u.id ? { id: u.id } : {}),
      nome: u.nome,
      ...(u.salvarSenha && u.senhaNova ? { senhaNova: u.senhaNova } : {}),
      ...(u.removerSenha ? { removerSenha: true } : {}),
    })),
  };
  if (r.id) entrada.id = r.id;
  if (r.logoPng !== undefined) entrada.logoPng = r.logoPng;
  return entrada;
}

export function errosPorCampo(mensagens: string[]): ErrosPorCampo {
  const erros: ErrosPorCampo = { outros: [] };
  for (const m of mensagens) {
    if (m === 'Informe o nome da base.') erros.nome = m;
    else if (m === MENSAGEM_ENDERECO_INVALIDO) erros.url = m;
    else erros.outros.push(m);
  }
  return erros;
}

export interface ContextoDoFormulario {
  cofre: boolean;
  erros: ErrosPorCampo;
  /** Campo de texto mudou: só o rodapé precisa saber. */
  aoMudar: () => void;
  /** Mudança de estrutura (usuário, logo, cor): o formulário é redesenhado. */
  /** Termina quando a tela nova está montada: só então dá para focar algo nela. */
  redesenhar: () => Promise<void>;
}

function campo(rotulo: string, valor: string, erro: string | undefined, aoDigitar: (v: string) => void, extra: Partial<HTMLInputElement> = {}): HTMLElement {
  const linha = el('div', 'linha linha--campo');
  const id = novoId('campo');
  const label = el('label', 'linha__rotulo', rotulo);
  label.htmlFor = id;
  const input = el('input', 'linha__entrada');
  Object.assign(input, extra);
  input.id = id;
  input.value = valor;
  input.spellcheck = false;
  input.addEventListener('input', () => aoDigitar(input.value));
  linha.append(label, input);
  if (erro) {
    const idErro = novoId('erro');
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', idErro);
    const p = el('p', 'linha__erro', erro);
    p.id = idErro;
    linha.append(p);
  }
  return linha;
}

/** Qualquer cor da paleta do sistema, além das seis prontas. */
function corLivre(r: Rascunho, ctx: ContextoDoFormulario): HTMLElement {
  const livre = !CORES.some((c) => c.toLowerCase() === r.cor.toLowerCase());
  const rotulo = el('label', 'cor cor--livre');
  rotulo.setAttribute('role', 'radio');
  rotulo.setAttribute('aria-label', T.outraCor);
  rotulo.setAttribute('aria-checked', String(livre));
  rotulo.title = T.outraCor;
  rotulo.tabIndex = 0;
  if (livre) rotulo.style.background = r.cor;
  const entrada = el('input', 'cor__entrada');
  entrada.type = 'color';
  entrada.tabIndex = -1;
  entrada.value = r.cor.toLowerCase();
  entrada.addEventListener('change', () => {
    r.cor = entrada.value.toUpperCase();
    void ctx.redesenhar();
  });
  rotulo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      entrada.click();
    }
  });
  rotulo.append(entrada);
  return rotulo;
}

function linhaDoLogo(r: Rascunho, ctx: ContextoDoFormulario): HTMLElement {
  const linha = el('div', 'linha linha--logo');
  linha.append(el('span', 'linha__rotulo', T.logo));
  const acoes = el('div', 'linha__acoes');
  const arquivo = el('input');
  arquivo.type = 'file';
  arquivo.accept = 'image/png,image/jpeg,image/svg+xml,image/webp';
  arquivo.hidden = true;
  const erro = el('p', 'linha__erro');
  erro.hidden = true;
  arquivo.addEventListener('change', async () => {
    const f = arquivo.files?.[0];
    if (!f) return;
    try {
      r.logoPng = await processarLogo(f);
      r.logoUrl = URL.createObjectURL(new Blob([r.logoPng as BlobPart], { type: 'image/png' }));
      void ctx.redesenhar();
    } catch (e) {
      erro.textContent = e instanceof LogoInvalidoError ? e.message : TEXTOS.logo.ilegivel;
      erro.hidden = false;
      if (!(e instanceof LogoInvalidoError)) console.error(e);
    }
  });
  acoes.append(botao(T.escolherImagem, 'botao botao--pequeno', () => arquivo.click()));
  // Sem imagem, o ícone mostra a sigla: escolhida aqui ou, vazia, as iniciais do nome.
  if (!r.logoUrl) acoes.append(campoDaSigla(r, ctx));
  if (r.logoUrl) {
    acoes.append(botao(T.removerImagem, 'botao botao--pequeno', () => {
      r.logoPng = null;
      r.logoUrl = null;
      void ctx.redesenhar();
    }));
  }
  const cores = el('div', 'cores');
  cores.setAttribute('role', 'radiogroup');
  cores.setAttribute('aria-label', T.cor);
  for (const cor of CORES) {
    const b = botao('', 'cor', () => {
      r.cor = cor;
      void ctx.redesenhar();
    });
    b.style.background = cor;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(r.cor.toLowerCase() === cor.toLowerCase()));
    b.setAttribute('aria-label', cor);
    cores.append(b);
  }
  cores.append(corLivre(r, ctx));
  acoes.append(cores);
  linha.append(acoes, arquivo, erro);
  return linha;
}

function campoDaSigla(r: Rascunho, ctx: ContextoDoFormulario): HTMLElement {
  const rotulo = el('label', 'sigla', T.sigla);
  const entrada = el('input', 'linha__entrada sigla__entrada');
  entrada.dataset.sigla = '';
  entrada.maxLength = 3;
  entrada.spellcheck = false;
  entrada.autocomplete = 'off';
  entrada.value = r.sigla;
  entrada.placeholder = r.nome.trim() ? iniciais(r.nome) : '';
  entrada.title = T.siglaDica;
  entrada.setAttribute('aria-label', T.siglaRotulo);
  entrada.addEventListener('input', () => {
    r.sigla = entrada.value;
    ctx.aoMudar();
  });
  rotulo.append(entrada);
  return rotulo;
}

function linhaDaBorda(r: Rascunho, ctx: ContextoDoFormulario): HTMLElement {
  const linha = el('div', 'linha');
  linha.append(el('span', 'linha__rotulo', T.destaque), interruptor(T.bordaNaCor, r.borda, (v) => {
    r.borda = v;
    ctx.aoMudar();
  }));
  return linha;
}

export function cabecalhoDaBase(r: Rascunho): HTMLElement {
  const cab = el('div', 'cabecalho__base');
  const textos = el('div', 'cabecalho__textos');
  const titulo = el('h2', 'cabecalho__titulo', r.nome || T.novaBaseTitulo);
  titulo.dataset.tituloDaBase = '';
  textos.append(titulo, el('small', 'cabecalho__dica', T.usuariosSalvos(r.usuarios.filter((u) => u.id).length)));
  // Sem nome nem imagem, o quadro tracejado com + (o mesmo de Nova base) em vez de um "?".
  let marca: HTMLElement;
  const sigla = r.sigla.trim().toUpperCase() || null;
  if (r.nome.trim() || r.logoUrl || sigla) {
    marca = logoDaBase({ logoUrl: r.logoUrl, cor: r.cor, nome: r.nome, sigla }, 'logo');
  } else {
    marca = el('span', 'logo logo--mais');
    marca.append(icone('mais'));
  }
  cab.append(marca, textos);
  return cab;
}

export function formularioDaBase(r: Rascunho, ctx: ContextoDoFormulario): HTMLElement {
  const form = el('div', 'formulario');
  const grupoBase = el('div', 'lista');
  grupoBase.append(
    campo(T.nome, r.nome, ctx.erros.nome, (v) => {
      r.nome = v;
      const titulo = document.querySelector('[data-titulo-da-base]');
      if (titulo) titulo.textContent = v || T.novaBaseTitulo;
      // A dica da sigla mostra as iniciais que valem enquanto ela está vazia.
      const sigla = document.querySelector<HTMLInputElement>('[data-sigla]');
      if (sigla) sigla.placeholder = v.trim() ? iniciais(v) : '';
      ctx.aoMudar();
    }),
    campo(T.endereco, r.url, ctx.erros.url, (v) => {
      r.url = v;
      ctx.aoMudar();
    }, { placeholder: T.enderecoExemplo, inputMode: 'url' }),
    linhaDoLogo(r, ctx),
    linhaDaBorda(r, ctx),
  );
  form.append(el('h3', 'grupo', T.grupoBase), grupoBase, el('h3', 'grupo', T.grupoUsuarios), linhasDeUsuarios(r.usuarios, ctx));
  for (const m of ctx.erros.outros) form.append(el('p', 'linha__erro', m));
  return form;
}
