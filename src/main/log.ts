import { appendFileSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

export type NivelDeLog = 'info' | 'aviso' | 'erro';

const LIMITE_EM_BYTES = 5 * 1024 * 1024;
let arquivo: string | null = null;

/** Define a pasta do log (no app, `app.getPath('logs')`). Antes disso, o log vai para o stderr. */
export function configurarLog(pasta: string): void {
  mkdirSync(pasta, { recursive: true });
  arquivo = join(pasta, 'navegador-snk.log');
}

/** Tira do detalhe qualquer campo cujo nome comece por "senha", em qualquer nível. */
export function semSenhas(valor: unknown): unknown {
  if (valor instanceof Error) return { nome: valor.name, mensagem: valor.message, pilha: valor.stack };
  if (Array.isArray(valor)) return valor.map(semSenhas);
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(
      Object.entries(valor).filter(([chave]) => !/^senha/i.test(chave)).map(([chave, v]) => [chave, semSenhas(v)]),
    );
  }
  return valor;
}

function girarSeGrande(caminho: string): void {
  try {
    if (statSync(caminho).size > LIMITE_EM_BYTES) renameSync(caminho, `${caminho}.1`);
  } catch {
    // Arquivo ainda não existe: nada a girar.
  }
}

export function registrar(nivel: NivelDeLog, mensagem: string, detalhe?: unknown): void {
  const linha = `${new Date().toISOString()} [${nivel}] ${mensagem}${detalhe === undefined ? '' : ` ${JSON.stringify(semSenhas(detalhe))}`}\n`;
  if (!arquivo) {
    process.stderr.write(linha);
    return;
  }
  try {
    girarSeGrande(arquivo);
    appendFileSync(arquivo, linha, { encoding: 'utf8', mode: 0o600 });
  } catch (erro) {
    process.stderr.write(`${linha}(falha ao gravar o log: ${String(erro)})\n`);
  }
}
