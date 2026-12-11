export const URL_DO_INFO = 'http://127.0.0.1:9096/.info';

export type Info = { ligado: false } | { ligado: true; versao: string };

/** O `.info` responde algo como `dados do sistema:  versao: 2.0b725 uptime: 5:45:42`. */
export function interpretarInfo(texto: string): Info {
  const versao = texto.match(/versao:\s*(\S+)/)?.[1];
  return versao ? { ligado: true, versao } : { ligado: false };
}

/** Desligado também quando a porta não responde em 2 s: é o caso normal de "não está no ar". */
export async function consultarSituacao(buscar: typeof fetch = fetch): Promise<Info> {
  try {
    const r = await buscar(URL_DO_INFO, { signal: AbortSignal.timeout(2000) });
    return r.ok ? interpretarInfo(await r.text()) : { ligado: false };
  } catch {
    return { ligado: false };
  }
}
