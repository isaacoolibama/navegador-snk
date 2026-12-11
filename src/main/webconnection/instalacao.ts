import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { access, mkdir, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ArquivoDaListagem } from './listagem.ts';

export class DownloadInvalidoError extends Error {}

async function existe(caminho: string): Promise<boolean> {
  try {
    await access(caminho);
    return true;
  } catch {
    return false;
  }
}

/** Procura o `snklocalapp.jar` até a profundidade 3 (o `.run` extrai em `contents/`). */
export async function acharJar(pasta: string, profundidade = 3): Promise<string | null> {
  if (await existe(join(pasta, 'snklocalapp.jar'))) return pasta;
  if (profundidade === 0) return null;
  let itens: import('node:fs').Dirent[];
  try {
    itens = await readdir(pasta, { withFileTypes: true });
  } catch {
    return null;
  }
  for (const item of itens) {
    if (!item.isDirectory()) continue;
    const achado = await acharJar(join(pasta, item.name), profundidade - 1);
    if (achado) return achado;
  }
  return null;
}

const INICIADOR_DO_WINDOWS = 'iniciar_web_connection.exe';

/**
 * Confere uma pasta indicada pela pessoa e devolve a pasta de onde o Web Connection roda:
 * no Linux a do `snklocalapp.jar`; no Windows a `executar` do pacote, aceitando a própria,
 * a `Sankhya_web_connectionx64` ou a pasta que a contém. null quando não há instalação ali.
 */
export async function validarPastaDoWebConnection(plataforma: 'win32' | 'linux', pasta: string): Promise<string | null> {
  if (plataforma === 'linux') return acharJar(pasta, 2);
  for (const candidata of [pasta, join(pasta, 'executar'), join(pasta, 'Sankhya_web_connectionx64', 'executar')]) {
    if (await existe(join(candidata, INICIADOR_DO_WINDOWS))) return candidata;
  }
  return null;
}

/** Caminho do iniciador no Windows: o instalador oficial extrai em %USERPROFILE%\\Sankhya web (InstallPath da configuração dele). */
export function iniciadorDoWindows(home: string): string {
  return join(home, 'Sankhya web', 'Sankhya_web_connectionx64', 'executar', INICIADOR_DO_WINDOWS);
}

export async function iniciadorDoWindowsExiste(home: string): Promise<boolean> {
  return existe(iniciadorDoWindows(home));
}

/**
 * Baixa por HTTPS para `pasta`, conferindo tamanho e, quando a ETag é um MD5 simples, o MD5.
 * Arquivo que não confere é apagado.
 */
export async function baixar(
  buscar: typeof fetch,
  url: string,
  arquivo: ArquivoDaListagem,
  pasta: string,
  aoProgredir: (fracao: number) => void,
): Promise<string> {
  // O nome vem da listagem remota: só um nome simples, para nunca gravar fora de `pasta`.
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(arquivo.chave)) {
    throw new DownloadInvalidoError('O instalador oficial do Web Connection tem um nome inesperado. Baixe-o pela central de downloads da Sankhya.');
  }
  await mkdir(pasta, { recursive: true });
  const destino = join(pasta, arquivo.chave);
  const resposta = await buscar(url);
  if (!resposta.ok || !resposta.body) throw new Error(`Download do Web Connection respondeu ${resposta.status}.`);
  const md5 = createHash('md5');
  let recebido = 0;
  const contar = new TransformStream<Uint8Array, Uint8Array>({
    transform(pedaco, ctrl) {
      recebido += pedaco.byteLength;
      md5.update(pedaco);
      aoProgredir(Math.min(1, recebido / Math.max(1, arquivo.tamanho)));
      ctrl.enqueue(pedaco);
    },
  });
  try {
    await pipeline(Readable.fromWeb(resposta.body.pipeThrough(contar) as never), createWriteStream(destino));
    if (recebido !== arquivo.tamanho) throw new DownloadInvalidoError('O download do Web Connection ficou incompleto. Tente novamente.');
    if (/^[0-9a-f]{32}$/.test(arquivo.etag) && md5.digest('hex') !== arquivo.etag) {
      throw new DownloadInvalidoError('O download do Web Connection está corrompido. Tente novamente.');
    }
    return destino;
  } catch (erro) {
    await rm(destino, { force: true });
    throw erro;
  }
}
