import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** O nome do arquivo vem do id da base: só UUID, para nunca sair da pasta de logos. */
function nomeDoLogo(baseId: string): string {
  if (!UUID.test(baseId)) throw new Error(`Id de base inválido para logo: ${baseId}`);
  return `${baseId}.png`;
}

/** O PNG já chega recortado e reduzido pela interface; aqui só se grava. */
export async function gravarLogo(pasta: string, baseId: string, png: Uint8Array): Promise<string> {
  const nome = nomeDoLogo(baseId);
  await mkdir(join(pasta, 'logos'), { recursive: true });
  await writeFile(join(pasta, 'logos', nome), png);
  return nome;
}

export async function apagarLogo(pasta: string, baseId: string): Promise<void> {
  await rm(join(pasta, 'logos', nomeDoLogo(baseId)), { force: true });
}

export function caminhoDoLogo(pasta: string, arquivo: string): string {
  return join(pasta, 'logos', arquivo);
}
