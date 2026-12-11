/** Listagem pública do armazenamento oficial do Web Connection (formato S3, conferido em 10/12/2026). */
export const URL_DA_LISTAGEM = 'https://grfetvhg7pdl.compat.objectstorage.sa-saopaulo-1.oraclecloud.com/downloads-sankhya-webconn2/';

export interface ArquivoDaListagem {
  chave: string;
  tamanho: number;
  etag: string;
}

function tag(bloco: string, nome: string): string {
  return bloco.match(new RegExp(`<${nome}>([\\s\\S]*?)</${nome}>`))?.[1]?.trim() ?? '';
}

export function interpretarListagem(xml: string): ArquivoDaListagem[] {
  return [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map(([, bloco]) => ({
    chave: tag(bloco!, 'Key'),
    tamanho: Number(tag(bloco!, 'Size')),
    etag: tag(bloco!, 'ETag').replace(/&quot;|"/g, ''),
  })).filter((a) => a.chave && Number.isFinite(a.tamanho));
}

const PADRAO: Record<'win32' | 'linux', RegExp> = {
  win32: /^SankhyaWebConnection_windowsx64_(\d+)_(\d+)b(\d+)\.exe$/,
  linux: /^SankhyaWebConnection_linuxx64_(\d+)_(\d+)b(\d+)\.run$/,
};

/** Versão no formato do Web Connection: `2.0b725` (maior, menor, build). */
function partes(versao: string): number[] {
  const m = versao.match(/^(\d+)\.(\d+)b(\d+)$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
}

export function compararVersoes(a: string, b: string): number {
  const [x, y] = [partes(a), partes(b)];
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i]! - y[i]!;
  return 0;
}

export function escolherInstalador(arquivos: ArquivoDaListagem[], plataforma: 'win32' | 'linux'): { arquivo: ArquivoDaListagem; versao: string } | null {
  let melhor: { arquivo: ArquivoDaListagem; versao: string } | null = null;
  for (const arquivo of arquivos) {
    const m = arquivo.chave.match(PADRAO[plataforma]);
    if (!m) continue;
    const versao = `${m[1]}.${m[2]}b${m[3]}`;
    if (!melhor || compararVersoes(versao, melhor.versao) > 0) melhor = { arquivo, versao };
  }
  return melhor;
}
