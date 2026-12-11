/** Regras puras da sessão das guias de base: identificação do navegador e permissões. */

const SISTEMA: Record<string, string> = {
  win32: 'Windows NT 10.0; Win64; x64',
  darwin: 'Macintosh; Intel Mac OS X 10_15_7',
  linux: 'X11; Linux x86_64',
};

/**
 * A tela de login do Sankhya procura "Electron" no user agent e, achando, usa recursos que só
 * existem no app oficial da Sankhya. Por isso as guias se apresentam como o Chrome equivalente.
 */
export function userAgentDoChrome(plataforma: NodeJS.Platform, versaoChrome: string): string {
  const sistema = SISTEMA[plataforma] ?? SISTEMA.linux;
  return `Mozilla/5.0 (${sistema}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${versaoChrome} Safari/537.36`;
}

/** Rede local: o que o Om usa para falar com o Web Connection em localhost:9096. */
const SO_PARA_BASES = new Set(['local-network-access', 'local-network', 'loopback-network', 'clipboard-sanitized-write', 'fullscreen']);

function origemDe(texto: string): string | null {
  try {
    return new URL(texto).origin;
  } catch {
    return null;
  }
}

export function permissaoConcedida(permissao: string, origemQuePede: string, origensDasBases: string[]): boolean {
  if (!SO_PARA_BASES.has(permissao)) return false;
  const origem = origemDe(origemQuePede);
  return origem !== null && origensDasBases.some((o) => origemDe(o) === origem);
}

/**
 * A senha só vai para a página da base: mesma origem (esquema, host e porta) e caminho
 * dentro do caminho da base (`/mge/`). Redirecionamento para outro lugar não recebe senha.
 */
export function podePreencherLogin(urlDoQuadro: string, urlDaBase: string): boolean {
  let quadro: URL;
  let base: URL;
  try {
    quadro = new URL(urlDoQuadro);
    base = new URL(urlDaBase);
  } catch {
    return false;
  }
  const caminho = base.pathname.endsWith('/') ? base.pathname : `${base.pathname}/`;
  return quadro.origin === base.origin && (quadro.pathname === caminho.slice(0, -1) || quadro.pathname.startsWith(caminho));
}
