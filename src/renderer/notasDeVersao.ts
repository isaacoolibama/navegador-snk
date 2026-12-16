import { el } from './utilidades.ts';
import {
  novidadesPorVersao,
  type IconeDaNovidade,
  type ItemDeNovidade,
  type VersaoComNovidades,
} from './dados/novidades.ts';

export type { IconeDaNovidade, ItemDeNovidade, VersaoComNovidades };

function marca(icone: IconeDaNovidade): HTMLElement {
  const i = el('span', `icone icone--nota icone--nota-${icone}`);
  i.setAttribute('aria-hidden', 'true');
  return i;
}

function definirIndice(elemento: HTMLElement, indice: number): void {
  elemento.style.setProperty('--i', String(indice));
}

function itemDaLista(item: ItemDeNovidade, indice: number): HTMLLIElement {
  const corpo = el('div', 'notas-de-versao__corpo');
  corpo.append(
    el('strong', 'notas-de-versao__rotulo', item.titulo),
    el('span', 'notas-de-versao__texto', item.texto),
  );
  const li = el('li', 'notas-de-versao__item');
  li.append(marca(item.icone), corpo);
  definirIndice(li, indice);
  return li;
}

/** Monta o HTML rico a partir do conteúdo estruturado da versão. */
export function htmlDasNovidades(entrada: VersaoComNovidades): HTMLElement {
  const raiz = el('div', 'notas-de-versao');
  raiz.tabIndex = 0;
  let ordem = 0;
  if (entrada.resumo) {
    const resumo = el('p', 'notas-de-versao__paragrafo', entrada.resumo);
    definirIndice(resumo, ordem++);
    raiz.append(resumo);
  }
  for (const secao of entrada.secoes) {
    raiz.append(el('h4', 'notas-de-versao__secao', secao.titulo));
    const lista = el('ul', 'notas-de-versao__lista');
    for (const item of secao.itens) lista.append(itemDaLista(item, ordem++));
    raiz.append(lista);
  }
  return raiz;
}

/** Preferência: conteúdo estruturado da versão; senão, fallback em markdown (release remota). */
export function notasDaVersao(versaoOuNotas: string, notasMarkdown?: string): HTMLElement {
  const estruturado = novidadesPorVersao(versaoOuNotas);
  if (estruturado) return htmlDasNovidades(estruturado);
  if (notasMarkdown !== undefined) return notasDeMarkdown(notasMarkdown);
  // Chamada antiga só com markdown (caixa de atualização remota).
  return notasDeMarkdown(versaoOuNotas);
}

/** Fallback seguro para notas que ainda vêm em markdown (GitHub / release). */
function notasDeMarkdown(notas: string): HTMLElement {
  const raiz = el('div', 'notas-de-versao');
  raiz.tabIndex = 0;
  let ordem = 0;
  for (const bruto of notas.trim().split(/\n{2,}/)) {
    const bloco = bruto.trim();
    if (!bloco) continue;
    if (bloco.startsWith('### ')) {
      raiz.append(el('h4', 'notas-de-versao__secao', bloco.slice(4).split('\n')[0]!.trim()));
      continue;
    }
    if (/^[-*] /.test(bloco)) {
      const lista = el('ul', 'notas-de-versao__lista');
      for (const brutoItem of bloco.slice(2).split(/\n[-*] /)) {
        const texto = brutoItem.replace(/\n +(?!- )/g, ' ').trim();
        if (!texto) continue;
        const li = el('li', 'notas-de-versao__item');
        definirIndice(li, ordem++);
        const corpo = el('div', 'notas-de-versao__corpo');
        corpo.append(el('span', 'notas-de-versao__texto', texto));
        li.append(marca('padrao'), corpo);
        lista.append(li);
      }
      raiz.append(lista);
      continue;
    }
    const p = el('p', 'notas-de-versao__paragrafo', bloco.replace(/\n/g, ' '));
    definirIndice(p, ordem++);
    raiz.append(p);
  }
  return raiz;
}
