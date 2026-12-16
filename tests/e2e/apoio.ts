/** Apoio dos testes de tela: dados temporários, servidor de base falso e abertura do app. */
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';
import { createServer, type Server } from 'node:http';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';

export interface BaseDeTeste {
  id: string;
  nome: string;
  url: string;
  cor: string;
  borda?: boolean;
  usuarios: { id: string; nome: string; senha?: string }[];
}

/** Servidor HTTP que finge ser uma base: devolve uma página simples em qualquer caminho. */
export async function servidorDeBase(html = '<!doctype html><title>Base de teste</title><p>ok</p>'): Promise<{ url: string; fechar: () => Promise<void>; servidor: Server }> {
  const servidor = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const { port } = servidor.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/mge/`, servidor, fechar: () => new Promise((ok) => servidor.close(() => ok())) };
}

/** Mesmo formato do cofre de teste do app (NSNK_TESTE_COFRE). */
export function cifraDeTeste(senha: string): string {
  return Buffer.from(`teste:${senha}`).toString('base64');
}

/** Base falsa com a tela de login imitada em /mge/ e a página de entrada em /mge/system.jsp. */
export async function servidorDeLogin(): Promise<{ url: string; fechar: () => Promise<void> }> {
  const login = await readFile(new URL('../fixtures/login-sankhya.html', import.meta.url), 'utf8');
  const servidor = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(req.url?.startsWith('/mge/system.jsp') ? '<!doctype html><title>Sistema</title><p>Entrou</p><a href="/mge/" id="sair">Sair</a>' : login);
  });
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const { port } = servidor.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/mge/`, fechar: () => new Promise((ok) => servidor.close(() => ok())) };
}

export async function pastaDeDados(bases: BaseDeTeste[] = []): Promise<string> {
  const pasta = await mkdtemp(join(tmpdir(), 'nsnk-e2e-'));
  const arquivo = { versao: 1, bases: bases.map((b) => ({ ...b, logo: null, usuarios: b.usuarios.map(({ senha, ...u }) => ({ ...u, senhaCifrada: senha ? cifraDeTeste(senha) : null })) })) };
  await writeFile(join(pasta, 'bases.json'), JSON.stringify(arquivo));
  return pasta;
}

export async function abrirApp(pasta: string, cofreDeTeste = true): Promise<{ app: ElectronApplication; janela: Page }> {
  const app = await electron.launch({
    args: ['.', ...(process.env.NSNK_E2E_VISIVEL ? [] : ['--ozone-platform=headless'])],
    env: { ...process.env, NSNK_DADOS: pasta, NSNK_SEM_WC: '1', NSNK_SEM_ATUALIZACAO: '1', NSNK_TESTE_COFRE: cofreDeTeste ? '1' : '0' },
  });
  const janela = await app.firstWindow();
  await janela.waitForSelector('#barra', { state: 'attached' });
  return { app, janela };
}

/** Lista as guias pela API da interface. */
export async function guias(janela: Page): Promise<{ titulos: string[]; ativa: string | null }> {
  return janela.evaluate(() => {
    const itens = [...document.querySelectorAll<HTMLElement>('[data-guia-id]')];
    const ativa = document.querySelector<HTMLElement>('[data-guia-id][aria-selected="true"]');
    return { titulos: itens.map((i) => i.dataset.titulo ?? ''), ativa: ativa?.dataset.titulo ?? null };
  });
}

/** Abre o menu da barra e devolve o diálogo. */
export async function abrirMenuDaBarra(janela: Page): Promise<ReturnType<Page['getByRole']>> {
  await janela.getByRole('button', { name: 'Menu', exact: true }).click();
  return janela.getByRole('dialog', { name: 'Menu' });
}

/** Abre a Configuração pelo menu da barra. */
export async function abrirConfiguracaoPeloMenu(janela: Page): Promise<void> {
  const menu = await abrirMenuDaBarra(janela);
  await menu.getByRole('button', { name: 'Configurações', exact: true }).click();
}

/** Clica numa ação do menu da barra (fecha o menu ao acionar). */
export async function acaoDoMenu(janela: Page, nome: string | RegExp): Promise<void> {
  const menu = await abrirMenuDaBarra(janela);
  await menu.getByRole('button', { name: nome }).click();
}
