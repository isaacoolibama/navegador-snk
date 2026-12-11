import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GerenciadorDoWebConnection, type DependenciasDoWc, type Processo } from '../src/main/webconnection/gerenciador.ts';

const LISTAGEM_URL = 'https://grfetvhg7pdl.compat.objectstorage.sa-saopaulo-1.oraclecloud.com/downloads-sankhya-webconn2/';

interface Falso {
  deps: DependenciasDoWc;
  execucoes: { comando: string; args: string[]; cwd: string; visivel?: boolean }[];
  encerrados: number;
  logs: string[];
  ligar: () => void;
}

async function falso(
  opcoes: { infoLigado?: boolean; rede?: 'falha' | 'ok'; arquivo?: Uint8Array; tamanhoNaListagem?: number; outroSubindoMs?: number; checagemFalha?: boolean; pastaDoOutro?: string; pastaEscolhida?: string; plataforma?: 'linux' | 'win32' } = {},
): Promise<Falso> {
  const raiz = await mkdtemp(join(tmpdir(), 'nsnk-wc-'));
  let ligado = opcoes.infoLigado ?? false;
  const f: Falso = { execucoes: [], encerrados: 0, logs: [], ligar: () => (ligado = true), deps: undefined as never };
  const arquivo = (opcoes.arquivo ?? new Uint8Array([1, 2, 3])) as Uint8Array<ArrayBuffer>;
  const chave = opcoes.plataforma === 'win32' ? 'SankhyaWebConnection_windowsx64_2_0b725.exe' : 'SankhyaWebConnection_linuxx64_2_0b725.run';
  const listagem = `<ListBucketResult><Contents><Key>${chave}</Key><ETag>"x"</ETag><Size>${opcoes.tamanhoNaListagem ?? arquivo.length}</Size></Contents></ListBucketResult>`;
  const buscar = (async (url: string) => {
    if (url.endsWith('/.info')) {
      if (!ligado) throw new TypeError('fetch failed');
      return new Response('versao: 2.0b725 uptime: 0:01');
    }
    if (opcoes.rede === 'falha') throw new TypeError('fetch failed');
    if (url === LISTAGEM_URL) return new Response(listagem);
    return new Response(arquivo as Uint8Array<ArrayBuffer>);
  }) as unknown as typeof fetch;
  f.deps = {
    pastaDeDados: join(raiz, 'dados'),
    home: join(raiz, 'home'),
    plataforma: opcoes.plataforma ?? 'linux',
    buscar,
    executar: (comando, args, o) => {
      f.execucoes.push({ comando, args, cwd: o.cwd, ...(o.visivel ? { visivel: true } : {}) });
      ligado = true;
      const fim: ((c: number | null) => void)[] = [];
      const p: Processo = { encerrar: () => (f.encerrados += 1), aoTerminar: (cb) => void fim.push(cb) };
      // Extração do .run termina na hora.
      if (comando === 'sh') queueMicrotask(() => fim.forEach((cb) => cb(0)));
      return p;
    },
    // Outro Web Connection (ex.: o autostart da sessão) já em execução, respondendo depois de outroSubindoMs.
    procurarEmExecucao: async () => {
      if (opcoes.checagemFalha) throw new Error('consulta de processos falhou');
      if (ligado && opcoes.pastaDoOutro) return { pasta: opcoes.pastaDoOutro };
      if (opcoes.outroSubindoMs === undefined) return null;
      setTimeout(() => (ligado = true), opcoes.outroSubindoMs);
      return { pasta: opcoes.pastaDoOutro ?? null };
    },
    pastaEscolhida: () => opcoes.pastaEscolhida ?? null,
    registrar: (_n, m, d) => { f.logs.push(m); if (process.env.SONDA) console.error(m, d); },
    esperarMs: 500,
    intervaloMs: 20,
  };
  return f;
}

test('com o Web Connection já no ar, só usa: não executa nada e não encerra ao sair', async () => {
  const f = await falso({ infoLigado: true });
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.deepEqual(g.situacao(), { estado: 'ligado', versao: '2.0b725', nossa: false });
  assert.equal(f.execucoes.length, 0);
  g.encerrarSeNosso();
  assert.equal(f.encerrados, 0);
});

test('com outro Web Connection ainda subindo (autostart da sessão), espera por ele e não inicia um segundo', async () => {
  const f = await falso({ outroSubindoMs: 100 });
  const pasta = join(f.deps.home, 'webconnection', 'contents');
  await mkdir(pasta, { recursive: true });
  await writeFile(join(pasta, 'snklocalapp.jar'), '');
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.deepEqual(g.situacao(), { estado: 'ligado', versao: '2.0b725', nossa: false });
  assert.equal(f.execucoes.length, 0);
});

test('se a checagem de processos falha, registra no log e segue iniciando o instalado', async () => {
  const f = await falso({ checagemFalha: true });
  const pasta = join(f.deps.home, 'webconnection', 'contents');
  await mkdir(pasta, { recursive: true });
  await writeFile(join(pasta, 'snklocalapp.jar'), '');
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.deepEqual(g.situacao(), { estado: 'ligado', versao: '2.0b725', nossa: true });
  assert.ok(f.logs.some((l) => /processos/.test(l)));
});

test('com o Web Connection de outro programa no ar, mostra a pasta dele', async () => {
  const f = await falso({ infoLigado: true, pastaDoOutro: '/opt/wc' });
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.equal(g.detalhes().pasta, '/opt/wc');
  assert.equal(g.detalhes().propria, false);
});

test('a pasta escolhida pela pessoa tem prioridade sobre as conhecidas', async () => {
  const f = await falso();
  const escolhida = join(f.deps.home, 'outro-lugar', 'wc');
  const conhecida = join(f.deps.home, 'webconnection', 'contents');
  for (const pasta of [escolhida, conhecida]) {
    await mkdir(pasta, { recursive: true });
    await writeFile(join(pasta, 'snklocalapp.jar'), '');
  }
  f.deps.pastaEscolhida = () => join(f.deps.home, 'outro-lugar');
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.equal(f.execucoes[0]?.cwd, escolhida);
});

test('instalador oficial: devolve versão e endereço direto do armazenamento da Sankhya', async () => {
  const f = await falso();
  const g = new GerenciadorDoWebConnection(f.deps);
  assert.deepEqual(await g.instaladorOficial(), { versao: '2.0b725', url: `${LISTAGEM_URL}SankhyaWebConnection_linuxx64_2_0b725.run` });
});

test('instalador oficial sem internet devolve null', async () => {
  const f = await falso({ rede: 'falha' });
  assert.equal(await new GerenciadorDoWebConnection(f.deps).instaladorOficial(), null);
});

test('sem instalação e sem rede, fica sem conexão e registra no log', async () => {
  const f = await falso({ rede: 'falha' });
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.equal(g.situacao().estado, 'sem-conexao');
  assert.ok(f.logs.some((l) => /Web Connection/.test(l)));
});

test('com ~/webconnection/contents instalado, inicia o jar com o java de dentro', async () => {
  const f = await falso();
  const pasta = join(f.deps.home, 'webconnection', 'contents');
  await mkdir(pasta, { recursive: true });
  await writeFile(join(pasta, 'snklocalapp.jar'), '');
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.deepEqual(g.situacao(), { estado: 'ligado', versao: '2.0b725', nossa: true });
  assert.deepEqual(f.execucoes[0], { comando: join(pasta, 'jre', 'bin', 'java'), args: ['-Xms256m', '-Xmx256m', '-jar', 'snklocalapp.jar'], cwd: pasta });
  g.encerrarSeNosso();
  assert.equal(f.encerrados, 1);
});

test('sem instalação, baixa, extrai sem rodar o script da Sankhya e inicia', async () => {
  const f = await falso();
  // A extração "cria" o jar na pasta do app.
  const executarOriginal = f.deps.executar;
  f.deps.executar = (c, a, o) => {
    if (c === 'sh') {
      const alvo = a[a.indexOf('--target') + 1]!;
      void mkdir(join(alvo, 'contents'), { recursive: true }).then(() => writeFile(join(alvo, 'contents', 'snklocalapp.jar'), ''));
    }
    return executarOriginal(c, a, o);
  };
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  const extracao = f.execucoes.find((e) => e.comando === 'sh')!;
  assert.deepEqual(extracao.args.slice(1), ['--noexec', '--target', join(f.deps.pastaDeDados, 'webconnection')]);
  assert.match(extracao.args[0]!, /baixados[/\\]SankhyaWebConnection_linuxx64_2_0b725\.run$/);
  assert.equal(g.situacao().estado, 'ligado');
});

test('download com tamanho diferente da listagem é apagado e vira erro', async () => {
  const f = await falso({ arquivo: new Uint8Array([1, 2, 3]), tamanhoNaListagem: 99 });
  const g = new GerenciadorDoWebConnection(f.deps);
  await g.iniciar();
  assert.deepEqual(g.situacao(), { estado: 'erro', mensagem: 'O download do Web Connection ficou incompleto. Tente novamente.' });
  assert.deepEqual(await readdir(join(f.deps.pastaDeDados, 'webconnection', 'baixados')), []);
});

test('Windows sem instalação: baixa o instalador oficial e o abre com a janela visível', async () => {
  const f = await falso({ plataforma: 'win32' });
  const g = new GerenciadorDoWebConnection(f.deps);
  void g.iniciar();
  for (let i = 0; i < 100 && g.situacao().estado !== 'aguardando-instalador'; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(g.situacao().estado, 'aguardando-instalador');
  const instalador = f.execucoes.find((e) => e.comando.endsWith('SankhyaWebConnection_windowsx64_2_0b725.exe'));
  assert.ok(instalador, 'o instalador baixado foi aberto');
  assert.equal(instalador.visivel, true);
});
