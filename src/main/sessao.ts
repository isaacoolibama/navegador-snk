import { session, type Session } from 'electron';
import { registrar } from './log.ts';
import { permissaoConcedida, userAgentDoChrome } from './regrasDaSessao.ts';

/**
 * Sessão persistente e isolada de um perfil (base + usuário): cookies de um usuário nunca
 * aparecem para outro. A verificação de certificado do Chromium não é alterada.
 */
export function prepararSessaoDoPerfil(perfilId: string, origensPermitidas: () => string[]): Session {
  return prepararSessao(`persist:perfil-${perfilId}`, origensPermitidas);
}

export function prepararSessaoTemporaria(guiaId: string, origensPermitidas: () => string[]): Session {
  return prepararSessao(`entrada-${guiaId}`, origensPermitidas);
}

function prepararSessao(particao: string, origensPermitidas: () => string[]): Session {
  const s = session.fromPartition(particao);
  s.setUserAgent(userAgentDoChrome(process.platform, process.versions.chrome ?? '0'));
  s.setPermissionRequestHandler((_wc, permissao, responder, detalhes) => {
    const concedida = permissaoConcedida(permissao, detalhes.requestingUrl, origensPermitidas());
    registrar('info', 'Pedido de permissão', { permissao, origem: detalhes.requestingUrl, concedida });
    responder(concedida);
  });
  s.setPermissionCheckHandler((_wc, permissao, origem) => permissaoConcedida(permissao, origem, origensPermitidas()));
  return s;
}
