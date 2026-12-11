import { el } from './utilidades.ts';

/**
 * A guia da base é uma view acima do HTML: para um modal aparecer, ela sai de cena e uma foto
 * dela fica no lugar. A ordem evita o piscar da tela inicial que está por baixo: primeiro a foto
 * entra na página e é pintada, só depois a guia sai; ao fechar, a guia volta antes de a foto sair.
 */

/** Resolve depois que o quadro atual foi para a tela (o segundo requestAnimationFrame só roda após a pintura do primeiro). */
export function quadroPintado(): Promise<void> {
  return new Promise((resolver) => requestAnimationFrame(() => requestAnimationFrame(() => resolver())));
}

/** Foto da guia ativa, já decodificada; null sem guia à vista ou se a imagem não abrir. */
export async function fotoDaGuia(classe: string): Promise<HTMLImageElement | null> {
  const dados = await window.navegador.capturarGuia();
  if (!dados) return null;
  const foto = el('img', classe);
  foto.alt = '';
  foto.src = dados;
  try {
    await foto.decode();
  } catch (erro) {
    console.error('A foto da guia não pôde ser exibida atrás do modal', erro);
    return null;
  }
  return foto;
}
