import { test, expect } from '@playwright/test';
import { abrirApp, guias, pastaDeDados, servidorDeBase } from './apoio.ts';

test('dois usuários da mesma base têm sessões separadas e o perfil aberto não duplica', async () => {
  const base = await servidorDeBase();
  const pasta = await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }, { id: 'u2', nome: 'SUP' }] },
  ]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u2'));
    await expect.poll(async () => (await guias(janela)).titulos).toEqual(['Produção · MARIA', 'Produção · SUP']);

    // A guia só tem o endereço da base depois que a navegação começa: espera as duas.
    await expect
      .poll(() => app.evaluate(({ webContents }, url) => webContents.getAllWebContents().filter((w) => w.getURL().startsWith(url)).length, base.url))
      .toBe(2);

    // Cookie gravado numa guia não aparece na outra.
    const cookies = await app.evaluate(async ({ webContents }, url) => {
      const daBase = webContents.getAllWebContents().filter((w) => w.getURL().startsWith(url));
      await Promise.all(daBase.map((w) => new Promise<void>((ok) => (w.isLoading() ? w.once('did-finish-load', () => ok()) : ok()))));
      await daBase[0]!.executeJavaScript(`document.cookie = 'marca=1; path=/'`);
      return Promise.all(daBase.map((w) => w.executeJavaScript('document.cookie') as Promise<string>));
    }, base.url);
    expect(cookies.filter((c) => c.includes('marca=1'))).toHaveLength(1);

    // Abrir de novo um perfil aberto só foca a guia.
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(async () => guias(janela)).toEqual({ titulos: ['Produção · MARIA', 'Produção · SUP'], ativa: 'Produção · MARIA' });

    // Fechar a ativa ativa a vizinha.
    await janela.evaluate(async () => {
      const id = document.querySelector<HTMLElement>('[data-guia-id][aria-selected="true"]')!.dataset.guiaId!;
      await window.navegador.fecharGuia(id);
    });
    await expect.poll(async () => guias(janela)).toEqual({ titulos: ['Produção · SUP'], ativa: 'Produção · SUP' });
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('o user agent das guias não denuncia o Electron', async () => {
  const base = await servidorDeBase();
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Teste', url: base.url, cor: '#0A84FF', usuarios: [{ id: 'u1', nome: 'SUP' }] }]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    const ua = await app.evaluate(async ({ webContents }, url) => {
      const w = await new Promise<Electron.WebContents>((ok) => {
        const achar = () => webContents.getAllWebContents().find((x) => x.getURL().startsWith(url));
        const t = setInterval(() => { const x = achar(); if (x) { clearInterval(t); ok(x); } }, 50);
      });
      return w.executeJavaScript('navigator.userAgent') as Promise<string>;
    }, base.url);
    expect(ua).toMatch(/Chrome\/\d+/);
    expect(ua).not.toMatch(/Electron|agit|navegador/i);
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('nova janela tem suas próprias guias e compartilha o cadastro e a limpeza de credenciais', async () => {
  const base = await servidorDeBase();
  const pasta = await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }, { id: 'u2', nome: 'SUP' }] },
  ]);
  const { app, janela } = await abrirApp(pasta);
  try {
    // O Playwright também emite "window" para a página de uma guia. Abre a janela antes das bases.
    const [segunda] = await Promise.all([
      app.waitForEvent('window'),
      (async () => {
        await janela.getByRole('button', { name: 'Menu', exact: true }).click();
        await janela.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Nova janela' }).click();
      })(),
    ]);
    await expect(segunda.getByRole('button', { name: 'MARIA' })).toBeVisible();
    expect(await guias(segunda)).toEqual({ titulos: [], ativa: null });
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await segunda.evaluate(() => window.navegador.abrirPerfil('b1', 'u2'));
    await expect.poll(() => guias(segunda)).toEqual({ titulos: ['Produção · SUP'], ativa: 'Produção · SUP' });
    await expect.poll(() => guias(janela)).toEqual({ titulos: ['Produção · MARIA'], ativa: 'Produção · MARIA' });

    await segunda.evaluate(() => window.navegador.limparCredenciais('b1'));
    await expect.poll(() => guias(janela)).toEqual({ titulos: [], ativa: null });
    await expect.poll(() => guias(segunda)).toEqual({ titulos: [], ativa: null });

    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await segunda.evaluate(() => window.navegador.abrirPerfil('b1', 'u2'));
    await expect.poll(() => guias(segunda)).toEqual({ titulos: ['Produção · SUP'], ativa: 'Produção · SUP' });
    const guiasDaBase = () => app.evaluate(({ webContents }, url) =>
      webContents.getAllWebContents().filter((wc) => wc.getURL().startsWith(url)).length, base.url);
    await expect.poll(guiasDaBase).toBe(2);
    const primeira = await app.browserWindow(janela);
    await Promise.all([janela.waitForEvent('close'), primeira.evaluate((j) => j.close())]);
    await expect.poll(guiasDaBase).toBe(1);
    await expect.poll(() => guias(segunda)).toEqual({ titulos: ['Produção · SUP'], ativa: 'Produção · SUP' });
  } finally {
    await app.close();
    await base.fechar();
  }
});
