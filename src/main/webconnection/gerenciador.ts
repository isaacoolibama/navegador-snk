import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { SituacaoDoWc } from '../dados/modelo.ts';
import type { NivelDeLog } from '../log.ts';
import { DownloadInvalidoError, acharJar, baixar, iniciadorDoWindows, iniciadorDoWindowsExiste, validarPastaDoWebConnection } from './instalacao.ts';
import { URL_DA_LISTAGEM, compararVersoes, escolherInstalador, interpretarListagem } from './listagem.ts';
import type { Executar, Processo } from './processo.ts';
import { consultarSituacao } from './situacao.ts';

export type { Processo } from './processo.ts';

export interface DependenciasDoWc {
  pastaDeDados: string;
  home: string;
  plataforma: 'win32' | 'linux';
  buscar: typeof fetch;
  executar: Executar;
  /** Web Connection já em execução (ex.: o autostart da sessão), mesmo sem responder, e a pasta dele. */
  procurarEmExecucao: () => Promise<{ pasta: string | null } | null>;
  /** Pasta indicada pela pessoa na configuração; tem prioridade sobre as conhecidas. */
  pastaEscolhida: () => string | null;
  registrar: (nivel: NivelDeLog, mensagem: string, detalhe?: unknown) => void;
  /** Quanto esperar o `.info` responder depois de iniciar. */
  esperarMs?: number;
  intervaloMs?: number;
}

export interface DetalhesDoWc {
  situacao: SituacaoDoWc;
  /** Pasta do Web Connection que o app iniciou ou instalou. */
  pasta: string | null;
  /** Versão maior disponível na listagem, quando houver. */
  versaoNova: string | null;
  /** A pasta em uso é a instalação do próprio app (pode reinstalar e atualizar). */
  propria: boolean;
}

const MENSAGEM_NAO_RESPONDEU = 'O Web Connection foi iniciado, mas não respondeu. Clique em Iniciar para tentar novamente.';
const MENSAGEM_SEM_INSTALADOR = 'Não há instalador do Web Connection para este sistema.';
const MENSAGEM_INSTALACAO = 'A instalação do Web Connection não terminou. Clique em Reinstalar.';

/**
 * Mantém um Web Connection no ar: usa o que já estiver rodando, senão inicia uma instalação
 * conhecida, senão baixa e instala. Só encerra o processo que ele mesmo iniciou.
 */
export class GerenciadorDoWebConnection {
  private estado: SituacaoDoWc = { estado: 'parado' };
  private processo: Processo | null = null;
  private pasta: string | null = null;
  private versaoNova: string | null = null;
  private ouvintes: ((s: SituacaoDoWc) => void)[] = [];
  private emAndamento: Promise<void> | null = null;
  private readonly d: Required<DependenciasDoWc>;

  constructor(deps: DependenciasDoWc) {
    this.d = { esperarMs: 30_000, intervaloMs: 500, ...deps };
  }

  private get pastaPropria(): string {
    return join(this.d.pastaDeDados, 'webconnection');
  }

  situacao(): SituacaoDoWc {
    return this.estado;
  }

  detalhes(): DetalhesDoWc {
    return { situacao: this.estado, pasta: this.pasta, versaoNova: this.versaoNova, propria: !!this.pasta?.startsWith(this.pastaPropria) };
  }

  aoMudar(cb: (s: SituacaoDoWc) => void): void {
    this.ouvintes.push(cb);
  }

  private mudar(s: SituacaoDoWc): void {
    this.estado = s;
    for (const cb of this.ouvintes) cb(s);
  }

  /** Uma operação por vez: chamadas durante outra esperam a mesma. */
  private exclusivo(fn: () => Promise<void>): Promise<void> {
    if (!this.emAndamento) {
      this.emAndamento = fn()
        .catch((erro: unknown) => {
          this.d.registrar('erro', 'Falha no Web Connection', erro);
          this.mudar({ estado: 'erro', mensagem: erro instanceof DownloadInvalidoError ? erro.message : MENSAGEM_INSTALACAO });
        })
        .finally(() => (this.emAndamento = null));
    }
    return this.emAndamento;
  }

  iniciar(): Promise<void> {
    return this.exclusivo(() => this.garantirNoAr());
  }

  religar(): Promise<void> {
    return this.exclusivo(async () => {
      this.encerrarSeNosso();
      await this.garantirNoAr();
    });
  }

  /** Apaga só a instalação do próprio app e instala de novo. */
  reinstalar(): Promise<void> {
    return this.exclusivo(async () => {
      this.encerrarSeNosso();
      await rm(this.pastaPropria, { recursive: true, force: true });
      await this.baixarEInstalar();
    });
  }

  encerrarSeNosso(): void {
    if (!this.processo) return;
    this.processo.encerrar();
    this.processo = null;
    this.mudar({ estado: 'parado' });
  }

  private async garantirNoAr(): Promise<void> {
    const info = await consultarSituacao(this.d.buscar);
    if (info.ligado) {
      this.pasta = (await this.emExecucao())?.pasta ?? this.pasta;
      this.mudar({ estado: 'ligado', versao: info.versao, nossa: false });
      void this.procurarVersaoNova(info.versao);
      return;
    }
    // Um segundo processo na porta 9096 abre o aviso "Porta em uso" da Sankhya: espera o que está subindo.
    const outro = await this.emExecucao();
    if (outro) {
      this.pasta = outro.pasta;
      this.mudar({ estado: 'iniciando' });
      await this.esperarResposta();
      return;
    }
    if (await this.iniciarInstalada()) return;
    await this.baixarEInstalar();
  }

  /** Sem conseguir checar, segue como antes (inicia o instalado) e deixa registrado. */
  private async emExecucao(): Promise<{ pasta: string | null } | null> {
    try {
      return await this.d.procurarEmExecucao();
    } catch (erro) {
      this.d.registrar('aviso', 'Não foi possível consultar os processos do Web Connection', erro);
      return null;
    }
  }

  /** Pasta escolhida pela pessoa, depois a instalação do app, depois a conhecida do sistema. */
  private async iniciarInstalada(): Promise<boolean> {
    const escolhida = this.d.pastaEscolhida();
    const valida = escolhida ? await validarPastaDoWebConnection(this.d.plataforma, escolhida) : null;
    if (escolhida && !valida) this.d.registrar('aviso', 'A pasta escolhida para o Web Connection não tem mais a instalação', { pasta: escolhida });
    if (this.d.plataforma === 'linux') {
      const pasta = valida ?? (await acharJar(this.pastaPropria)) ?? (await acharJar(join(this.d.home, 'webconnection', 'contents'), 0));
      if (!pasta) return false;
      await this.iniciarJar(pasta);
      return true;
    }
    const exe = valida ? join(valida, 'iniciar_web_connection.exe') : (await iniciadorDoWindowsExiste(this.d.home)) ? iniciadorDoWindows(this.d.home) : null;
    if (!exe) return false;
    this.mudar({ estado: 'iniciando' });
    this.pasta = join(exe, '..');
    this.processo = this.d.executar(exe, [], { cwd: this.pasta });
    await this.esperarResposta();
    return true;
  }

  /** Instalador oficial mais recente para este sistema, para baixar pelo navegador. */
  async instaladorOficial(): Promise<{ versao: string; url: string } | null> {
    const escolhido = await this.listar();
    if (!escolhido || escolhido === 'sem-conexao') return null;
    return { versao: escolhido.versao, url: `${URL_DA_LISTAGEM}${escolhido.arquivo.chave}` };
  }

  /** Roda o java do próprio pacote direto, sem o executar.sh (que pode se recusar a subir por causa de um .pid antigo). */
  private async iniciarJar(pasta: string): Promise<void> {
    this.mudar({ estado: 'iniciando' });
    this.pasta = pasta;
    this.processo = this.d.executar(join(pasta, 'jre', 'bin', 'java'), ['-Xms256m', '-Xmx256m', '-jar', 'snklocalapp.jar'], {
      cwd: pasta,
      saida: join(pasta, 'log', 'navegador-snk.log'),
    });
    this.processo.aoTerminar((codigo) => {
      if (this.processo && this.estado.estado === 'ligado') {
        this.d.registrar('aviso', 'Web Connection parou', { codigo });
        this.processo = null;
        this.mudar({ estado: 'parado' });
      }
    });
    await this.esperarResposta();
  }

  private async esperarResposta(): Promise<void> {
    const limite = Date.now() + this.d.esperarMs;
    while (Date.now() < limite) {
      const info = await consultarSituacao(this.d.buscar);
      if (info.ligado) {
        this.mudar({ estado: 'ligado', versao: info.versao, nossa: this.processo !== null });
        void this.procurarVersaoNova(info.versao);
        return;
      }
      await new Promise((r) => setTimeout(r, this.d.intervaloMs));
    }
    this.d.registrar('erro', 'Web Connection não respondeu depois de iniciar', { pasta: this.pasta });
    this.mudar({ estado: 'erro', mensagem: MENSAGEM_NAO_RESPONDEU });
  }

  private async listar(): Promise<ReturnType<typeof escolherInstalador> | 'sem-conexao'> {
    try {
      const r = await this.d.buscar(URL_DA_LISTAGEM, { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error(`Listagem respondeu ${r.status}`);
      return escolherInstalador(interpretarListagem(await r.text()), this.d.plataforma);
    } catch (erro) {
      this.d.registrar('aviso', 'Sem acesso à listagem do Web Connection', erro);
      return 'sem-conexao';
    }
  }

  private async procurarVersaoNova(instalada: string): Promise<void> {
    const escolhido = await this.listar();
    this.versaoNova = escolhido && escolhido !== 'sem-conexao' && compararVersoes(escolhido.versao, instalada) > 0 ? escolhido.versao : null;
  }

  private async baixarEInstalar(): Promise<void> {
    const escolhido = await this.listar();
    if (escolhido === 'sem-conexao') {
      this.mudar({ estado: 'sem-conexao' });
      return;
    }
    if (!escolhido) {
      this.mudar({ estado: 'erro', mensagem: MENSAGEM_SEM_INSTALADOR });
      return;
    }
    this.mudar({ estado: 'baixando', progresso: 0 });
    let ultimo = 0;
    const arquivo = await baixar(this.d.buscar, `${URL_DA_LISTAGEM}${escolhido.arquivo.chave}`, escolhido.arquivo, join(this.pastaPropria, 'baixados'), (f) => {
      if (f - ultimo >= 0.01 || f === 1) {
        ultimo = f;
        this.mudar({ estado: 'baixando', progresso: f });
      }
    });

    if (this.d.plataforma === 'linux') {
      this.mudar({ estado: 'instalando' });
      // O .run é Makeself: --noexec só extrai, sem rodar o script da Sankhya.
      const codigo = await this.esperarFim(this.d.executar('sh', [arquivo, '--noexec', '--target', this.pastaPropria], { cwd: this.pastaPropria }));
      const pasta = codigo === 0 ? await this.esperarJar() : null;
      if (!pasta) {
        this.d.registrar('erro', 'Extração do Web Connection falhou', { codigo });
        this.mudar({ estado: 'erro', mensagem: MENSAGEM_INSTALACAO });
        return;
      }
      await rm(arquivo, { force: true });
      await this.iniciarJar(pasta);
      return;
    }

    // Windows: o instalador oficial abre e a pessoa conclui; depois, o caminho conhecido.
    this.mudar({ estado: 'aguardando-instalador' });
    await this.esperarFim(this.d.executar(arquivo, [], { cwd: join(this.pastaPropria, 'baixados'), visivel: true }));
    if (!(await this.iniciarInstalada())) {
      this.d.registrar('erro', 'Instalador do Web Connection terminou sem instalar no caminho conhecido');
      this.mudar({ estado: 'erro', mensagem: MENSAGEM_INSTALACAO });
    }
  }

  private esperarFim(p: Processo): Promise<number | null> {
    return new Promise((ok) => p.aoTerminar(ok));
  }

  /** O jar pode aparecer um instante depois do fim da extração. */
  private async esperarJar(): Promise<string | null> {
    for (let i = 0; i < 20; i++) {
      const pasta = await acharJar(this.pastaPropria);
      if (pasta) return pasta;
      await new Promise((r) => setTimeout(r, 50));
    }
    return null;
  }
}
