import { TEXTOS } from '../textos.ts';

const TIPOS = new Set(['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']);
const LIMITE = 1024 * 1024;
const LADO = 128;

export class LogoInvalidoError extends Error {}

function carregar(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => falha(new LogoInvalidoError(TEXTOS.logo.ilegivel));
    img.src = url;
  });
}

/** Recorta o centro em quadrado e reduz para PNG 128×128. */
export async function processarLogo(arquivo: File): Promise<Uint8Array> {
  if (!TIPOS.has(arquivo.type) || arquivo.size > LIMITE) throw new LogoInvalidoError(TEXTOS.logo.invalida);
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await carregar(url);
    const largura = img.naturalWidth || LADO;
    const altura = img.naturalHeight || LADO;
    const lado = Math.min(largura, altura);
    const canvas = document.createElement('canvas');
    canvas.width = LADO;
    canvas.height = LADO;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D indisponível.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (largura - lado) / 2, (altura - lado) / 2, lado, lado, 0, 0, LADO, LADO);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'));
    if (!blob) throw new LogoInvalidoError(TEXTOS.logo.ilegivel);
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
