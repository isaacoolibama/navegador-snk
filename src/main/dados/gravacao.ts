import { readFile, rename, writeFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

/** O arquivo existe, mas não é JSON válido. Quem chama decide como preservar o original. */
export class ArquivoCorrompidoError extends Error {
  readonly caminho: string;

  constructor(caminho: string, causa: unknown) {
    super(`Arquivo corrompido: ${caminho}`, { cause: causa });
    this.caminho = caminho;
    this.name = 'ArquivoCorrompidoError';
  }
}

/** Lê um JSON; null quando o arquivo não existe. */
export async function lerJson<T>(caminho: string): Promise<T | null> {
  let texto: string;
  try {
    texto = await readFile(caminho, 'utf8');
  } catch (erro) {
    if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw erro;
  }
  try {
    return JSON.parse(texto) as T;
  } catch (erro) {
    throw new ArquivoCorrompidoError(caminho, erro);
  }
}

/** Grava num temporário e troca de nome: uma queda no meio não deixa o arquivo pela metade. */
export async function gravarJsonAtomico(caminho: string, dado: unknown): Promise<void> {
  await mkdir(dirname(caminho), { recursive: true });
  const temporario = `${caminho}.tmp`;
  await writeFile(temporario, `${JSON.stringify(dado, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await rename(temporario, caminho);
}
