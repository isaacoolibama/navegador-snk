import { execFile, spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { readFile, readdir, readlink } from 'node:fs/promises';
import { dirname, isAbsolute, resolve, win32 } from 'node:path';

export interface Processo {
  encerrar(): void;
  aoTerminar(cb: (codigo: number | null) => void): void;
}

export interface OpcoesDeExecucao {
  cwd: string;
  /** Arquivo que recebe stdout e stderr; sem ele, a saída é descartada. */
  saida?: string;
  /** Programa com janela que a pessoa usa (instalador). Sem isso, a janela é ocultada no Windows. */
  visivel?: boolean;
}

export type Executar = (comando: string, args: string[], opcoes: OpcoesDeExecucao) => Processo;

/** Executa sem shell (argumentos nunca são interpretados) e com a saída num arquivo. */
export const executarDeVerdade: Executar = (comando, args, { cwd, saida, visivel }) => {
  let fd: number | 'ignore' = 'ignore';
  if (saida) {
    mkdirSync(dirname(saida), { recursive: true });
    fd = openSync(saida, 'a');
  }
  const filho = spawn(comando, args, { cwd, stdio: ['ignore', fd, fd], windowsHide: !visivel });
  const fim: ((c: number | null) => void)[] = [];
  let codigo: number | null | undefined;
  filho.on('exit', (c) => {
    codigo = c;
    fim.forEach((cb) => cb(c));
  });
  filho.on('error', () => {
    codigo = -1;
    fim.forEach((cb) => cb(-1));
  });
  return {
    encerrar: () => {
      if (codigo === undefined) filho.kill();
    },
    aoTerminar: (cb) => (codigo === undefined ? fim.push(cb) : cb(codigo)),
  };
};

/** Roda um comando sem shell e devolve o stdout. */
export type Consultar = (comando: string, args: string[]) => Promise<string>;

const consultarDeVerdade: Consultar = (comando, args) =>
  new Promise((ok, falha) => {
    execFile(comando, args, { timeout: 10_000, windowsHide: true }, (erro, stdout) => (erro ? falha(erro) : ok(stdout)));
  });

/** Um processo do sistema: linha de comando e pasta de trabalho (null quando não legível). */
export interface ProcessoDoSistema {
  argumentos: string[];
  pasta: string | null;
}

/** Linux: lê `/proc`. Processo que some durante a leitura é ignorado. */
async function lerProcessosDoLinux(): Promise<ProcessoDoSistema[]> {
  const pids = (await readdir('/proc')).filter((nome) => /^\d+$/.test(nome));
  const processos: ProcessoDoSistema[] = [];
  for (const pid of pids) {
    let argumentos: string[];
    try {
      argumentos = (await readFile(`/proc/${pid}/cmdline`, 'utf8')).split('\0').filter(Boolean);
    } catch {
      continue; // Terminou durante a varredura.
    }
    if (!argumentos.some((a) => a.endsWith('snklocalapp.jar'))) continue;
    let pasta: string | null = null;
    try {
      pasta = await readlink(`/proc/${pid}/cwd`);
    } catch {
      // Sem permissão para a pasta de trabalho: o processo conta, a pasta fica desconhecida.
    }
    processos.push({ argumentos, pasta });
  }
  return processos;
}

/**
 * No pacote Windows (conferido no instalador 2.0b725), `iniciar_web_connection.exe` chama o
 * `web_connection.exe` (Launch4j), que roda o `javaw.exe` do JRE do pacote com
 * `build\snklocalapp.jar` no classpath. $PID tira a própria consulta, que também cita o jar.
 */
const SCRIPT_DO_WINDOWS =
  "ConvertTo-Json -Compress -InputObject @(Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and " +
  "($_.Name -in 'web_connection.exe','iniciar_web_connection.exe' -or $_.CommandLine -like '*snklocalapp.jar*') } | " +
  'Select-Object Name, ExecutablePath)';

const INICIADORES_DO_WINDOWS = ['web_connection.exe', 'iniciar_web_connection.exe'];

/** Pasta `executar` do pacote: a do iniciador, ou a vizinha do `jre` de onde roda o javaw. */
function pastaNoWindows(processos: { Name?: string; ExecutablePath?: string | null }[]): string | null {
  const iniciador = processos.find((p) => INICIADORES_DO_WINDOWS.includes((p.Name ?? '').toLowerCase()) && p.ExecutablePath);
  if (iniciador?.ExecutablePath) return win32.dirname(iniciador.ExecutablePath);
  const java = processos.find((p) => p.ExecutablePath && /\\jre\\bin\\javaw?\.exe$/i.test(p.ExecutablePath));
  return java?.ExecutablePath ? win32.join(win32.dirname(win32.dirname(win32.dirname(java.ExecutablePath))), 'executar') : null;
}

export interface FontesDeProcessos {
  consultar?: Consultar;
  lerProcessos?: () => Promise<ProcessoDoSistema[]>;
}

/**
 * Procura um Web Connection já em execução, mesmo que ainda não responda na porta, e a pasta
 * dele. Linux: `/proc` (mesmo critério de `pgrep -f snklocalapp.jar`). Windows: consulta CIM
 * pelo PowerShell. Falha na consulta sobe como erro.
 */
export async function procurarWebConnection(
  plataforma: 'win32' | 'linux',
  { consultar = consultarDeVerdade, lerProcessos = lerProcessosDoLinux }: FontesDeProcessos = {},
): Promise<{ pasta: string | null } | null> {
  if (plataforma === 'win32') {
    const saida = (await consultar('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SCRIPT_DO_WINDOWS])).trim();
    const processos = JSON.parse(saida || '[]') as { Name?: string; ExecutablePath?: string | null }[];
    return processos.length ? { pasta: pastaNoWindows(processos) } : null;
  }
  const processo = (await lerProcessos()).find((p) => p.argumentos.some((a) => a.endsWith('snklocalapp.jar')));
  if (!processo) return null;
  const jar = processo.argumentos.find((a) => a.endsWith('snklocalapp.jar'))!;
  if (isAbsolute(jar)) return { pasta: dirname(jar) };
  return { pasta: processo.pasta ? resolve(processo.pasta, dirname(jar)) : null };
}
