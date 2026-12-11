import type { PedidoDeConfiguracao } from '../compartilhado/api.ts';

/** Até três letras para o logo sem imagem: iniciais das palavras do nome. */
export function iniciais(nome: string): string {
  const palavras = nome.split(/[\s·]+/).filter(Boolean);
  const letras = palavras.length > 1 ? palavras.map((p) => p[0]).join('') : (palavras[0] ?? '?').slice(0, 3);
  return letras.slice(0, 3).toUpperCase();
}

/** Texto do ícone sem imagem: a sigla escolhida ou, sem ela, as iniciais do nome. */
export function textoDoIcone(nome: string, sigla: string | null): string {
  return sigla || iniciais(nome);
}

/** Endereço sem esquema nem /mge/, para leitura. */
export function enderecoCurto(url: string): string {
  return url.replace(/^https?:\/\//, '').replace(/\/mge\/?$/, '');
}

/** Cria um elemento com classe e, opcionalmente, texto. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe = '', texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

export function botao(texto: string, classe: string, aoClicar: () => void): HTMLButtonElement {
  const b = el('button', classe, texto);
  b.type = 'button';
  b.addEventListener('click', aoClicar);
  return b;
}

function imagemAgitCode(fundo: 'claro' | 'escuro'): HTMLImageElement {
  const imagem = el('img', 'marca__logo');
  imagem.src = `imagens/agitcode-fundo-${fundo}.svg`;
  imagem.alt = 'AgitCode';
  return imagem;
}

export function assinaturaAgitCode(): HTMLElement {
  const assinatura = el('span', 'assinatura-do-app');
  // O fundo do banner e do cabeçalho Sobre é escuro nos dois temas.
  assinatura.append(el('span', '', 'By'), imagemAgitCode('escuro'));
  return assinatura;
}

let contador = 0;
export function novoId(prefixo: string): string {
  contador += 1;
  return `${prefixo}-${contador}`;
}
export function pedirConfiguracao(detalhe: PedidoDeConfiguracao = {}): void {
  document.dispatchEvent(new CustomEvent('navegador:abrir-configuracao', { detail: detalhe }));
}
