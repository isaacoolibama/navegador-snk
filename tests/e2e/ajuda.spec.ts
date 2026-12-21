import { test, expect } from '@playwright/test';
import { abrirApp, pastaDeDados, servidorDeBase } from './apoio.ts';

const PAGINA_DA_AJUDA = `<!doctype html>
<title>Base</title>
<button id="ajuda" onclick="window.__login = window.open('about:blank', 'login-ajuda', 'width=480,height=640') ? 'aberto' : 'bloqueado'">Entrar na Central de Ajuda</button>
<button id="fora" onclick="window.__fora = window.open('https://exemplo.invalido/doc', 'doc') ? 'aberto' : 'bloqueado'">Documento externo</button>`;

test('a Central de Ajuda abre a janela de login e o Om não vê pop-up bloqueado', async () => {
  const base = await servidorDeBase(PAGINA_DA_AJUDA);
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }] }]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect
      .poll(() => app.evaluate(({ webContents }, url) => webContents.getAllWebContents().some((w) => w.getURL().startsWith(url)), base.url))
      .toBe(true);

    const login = await app.evaluate(async ({ webContents, BrowserWindow }, url) => {
      const guia = webContents.getAllWebContents().find((w) => w.getURL().startsWith(url));
      if (!guia) throw new Error('Guia da base não abriu.');
      await guia.executeJavaScript(`document.getElementById('ajuda').click()`);
      const estado = await guia.executeJavaScript('window.__login') as string;
      const filhas = BrowserWindow.getAllWindows().filter((j) => j.webContents.getURL() === 'about:blank' || j.getParentWindow());
      return { estado, filhas: filhas.length };
    }, base.url);
    expect(login.estado).toBe('aberto');
    expect(login.filhas).toBeGreaterThan(0);

    const externo = await app.evaluate(async ({ webContents, BrowserWindow }, url) => {
      const guia = webContents.getAllWebContents().find((w) => w.getURL().startsWith(url));
      if (!guia) throw new Error('Guia da base não abriu.');
      await guia.executeJavaScript(`document.getElementById('fora').click()`);
      const estado = await guia.executeJavaScript('window.__fora') as string;
      const urls = BrowserWindow.getAllWindows().map((j) => j.webContents.getURL());
      return { estado, urls };
    }, base.url);
    expect(externo.estado).toBe('bloqueado');
    expect(externo.urls.some((u) => u.startsWith('https://exemplo.invalido'))).toBe(false);
  } finally {
    await app.close();
    await base.fechar();
  }
});
