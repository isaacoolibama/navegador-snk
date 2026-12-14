import type { UpdateInfo } from 'electron-updater';
import type { SituacaoDaAtualizacao } from './dados/modelo.ts';
import type { NivelDeLog } from './log.ts';

/** O pedaço do `autoUpdater` (electron-updater) que o app usa; facilita o teste. */
export interface AutoUpdaterMinimo {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on(evento: string, cb: (...args: never[]) => void): unknown;
  checkForUpdates(): Promise<unknown>;
  quitAndInstall(isSilent?: boolean, isForceRunAfter?: boolean): void;
}

export interface DependenciasDoAtualizador {
  autoUpdater: AutoUpdaterMinimo;
  registrar: (nivel: NivelDeLog, mensagem: string, detalhe?: unknown) => void;
  versaoAtual: string;
}

const SEIS_HORAS = 6 * 60 * 60 * 1000;
const SEM_REDE = /ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED|ERR_NETWORK_CHANGED|ERR_CONNECTION|ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EAI_AGAIN/;

function textoDasNotas(notas: UpdateInfo['releaseNotes']): string | undefined {
  if (typeof notas === 'string') return notas.trim() || undefined;
  if (!Array.isArray(notas)) return undefined;
  return notas.flatMap((nota) => {
    if (typeof nota?.version !== 'string' || typeof nota.note !== 'string' || !nota.note.trim()) return [];
    return [nota.version + '\n' + nota.note.trim()];
  }).join('\n\n') || undefined;
}

/**
 * Atualização pelo GitHub Releases: procura ao abrir e a cada 6 h, baixa em segundo plano e
 * instala ao reiniciar ou, se a pessoa preferir depois, ao fechar o app. A versão nova traz o
 * Chromium novo.
 */
export class Atualizador {
  private estado: SituacaoDaAtualizacao;
  private ouvintes: ((s: SituacaoDaAtualizacao) => void)[] = [];
  private relogio: NodeJS.Timeout | null = null;
  private versaoNova = '';
  private notasDaVersaoNova: string | undefined;
  private readonly d: DependenciasDoAtualizador;

  constructor(deps: DependenciasDoAtualizador) {
    this.d = deps;
    this.estado = { estado: 'atualizado', versao: deps.versaoAtual };
    const au = deps.autoUpdater;
    au.autoDownload = true;
    au.autoInstallOnAppQuit = true;
    au.on('checking-for-update', () => this.mudar({ estado: 'procurando' }));
    au.on('update-available', (info: UpdateInfo) => {
      this.versaoNova = info.version;
      this.notasDaVersaoNova = textoDasNotas(info.releaseNotes);
      this.mudar({ estado: 'baixando', progresso: 0, versaoNova: info.version });
    });
    au.on('update-not-available', () => this.mudar({ estado: 'atualizado', versao: deps.versaoAtual }));
    au.on('download-progress', (p: { percent: number }) => this.mudar({ estado: 'baixando', progresso: Math.round(p.percent), versaoNova: this.versaoNova }));
    au.on('update-downloaded', (info: UpdateInfo) => {
      const notas = textoDasNotas(info.releaseNotes) ?? (this.versaoNova === info.version ? this.notasDaVersaoNova : undefined);
      this.mudar({ estado: 'pronta', versaoNova: info.version, ...(notas ? { notas } : {}) });
    });
    au.on('error', (erro: Error) => this.falhou(erro));
  }

  situacao(): SituacaoDaAtualizacao {
    return this.estado;
  }

  aoMudar(cb: (s: SituacaoDaAtualizacao) => void): void {
    this.ouvintes.push(cb);
  }

  iniciar(): void {
    void this.procurarAgora();
    this.relogio = setInterval(() => void this.procurarAgora(), SEIS_HORAS);
    this.relogio.unref();
  }

  async procurarAgora(): Promise<void> {
    // Com uma versão já baixada, não procura de novo: a pronta continua valendo.
    if (this.estado.estado === 'pronta' || this.estado.estado === 'baixando') return;
    try {
      await this.d.autoUpdater.checkForUpdates();
    } catch (erro) {
      this.falhou(erro instanceof Error ? erro : new Error(String(erro)));
    }
  }

  /** Instala sem mostrar o instalador (no Windows) e abre o app de novo já atualizado. */
  reiniciar(): void {
    if (this.estado.estado === 'pronta') this.d.autoUpdater.quitAndInstall(true, true);
  }

  private falhou(erro: Error): void {
    const semRede = SEM_REDE.test(erro.message);
    this.d.registrar(semRede ? 'aviso' : 'erro', 'Falha ao procurar atualização', erro);
    this.mudar(semRede ? { estado: 'sem-conexao' } : { estado: 'erro', mensagem: 'Não foi possível consultar novas versões. Tente novamente mais tarde.' });
  }

  private mudar(s: SituacaoDaAtualizacao): void {
    this.estado = s;
    for (const cb of this.ouvintes) cb(s);
  }
}
