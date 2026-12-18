import { spawn } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const TENTATIVAS = 3;

/** Corpo inválido ou rede. Pacote sem assinatura não entra aqui. */
export function respostaTransitoriaDoRegistro(saida) {
  return /(?:^|\s)(?:FETCH_ERROR|ECONNRESET|ETIMEDOUT|EAI_AGAIN|ENOTFOUND)(?:\s|$)|is not valid JSON|socket hang up/.test(
    saida,
  );
}

/**
 * Roda a checagem de novo só quando o registro não devolveu JSON.
 * Assinatura ausente ou inválida falha na primeira vez.
 */
export async function conferirAssinaturas(executar, esperar, tentativas = TENTATIVAS) {
  let ultimo = { codigo: 1, saida: '' };
  for (let tentativa = 1; tentativa <= tentativas; tentativa++) {
    const resultado = await executar();
    if (resultado.codigo === 0) return resultado;
    ultimo = resultado;
    if (!respostaTransitoriaDoRegistro(resultado.saida) || tentativa === tentativas) return resultado;
    await esperar(tentativa);
  }
  return ultimo;
}

function executarNpm() {
  return new Promise((resolve) => {
    const filho = spawn('npm', ['audit', 'signatures'], { stdio: ['ignore', 'pipe', 'pipe'] });
    let saida = '';
    const registrar = (pedaco) => {
      const texto = pedaco.toString();
      saida += texto;
      process.stderr.write(texto);
    };
    filho.stdout.on('data', registrar);
    filho.stderr.on('data', registrar);
    filho.on('close', (codigo) => resolve({ codigo: codigo ?? 1, saida }));
  });
}

function rodandoComoPrograma() {
  const argumento = process.argv[1];
  if (!argumento) return false;
  return import.meta.url === pathToFileURL(realpathSync(argumento)).href;
}

if (rodandoComoPrograma()) {
  const resultado = await conferirAssinaturas(executarNpm, async (tentativa) => {
    const segundos = tentativa * 10;
    console.error(`Registro do npm respondeu mal; nova tentativa em ${segundos}s`);
    await new Promise((resolver) => setTimeout(resolver, segundos * 1000));
  });
  process.exit(resultado.codigo);
}
