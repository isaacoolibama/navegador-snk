import { test, expect } from '@playwright/test';
import { abrirApp, pastaDeDados, servidorDeBase } from './apoio.ts';

const PAGINA_DA_AJUDA = `<!doctype html>
<title>Base</title>
<button id="ajuda" onclick="window.__login = window.open('about:blank', 'login-ajuda', 'width=480,height=640') ? 'aberto' : 'bloqueado'">Entrar na Central de Ajuda</button>`;

test('a Central de Ajuda abre a janela de login e o Om não vê pop-up bloqueado', async () => {
  const base = await servidorDeBase(PAGINA_DA_AJUDA);
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }] }]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect
      .poll(() =>
        app.evaluate(async ({ webContents }, url) => {
          const guia = webContents.getAllWebContents().find((w) => w.getURL().startsWith(url));
          if (!guia) return false;
          return guia.executeJavaScript(`!!document.getElementById('ajuda')`) as Promise<boolean>;
        }, base.url),
      )
      .toBe(true);

    const estado = await app.evaluate(async ({ webContents }, url) => {
      const guia = webContents.getAllWebContents().find((w) => w.getURL().startsWith(url));
      if (!guia) throw new Error('Guia da base não abriu.');
      await guia.executeJavaScript(`document.getElementById('ajuda').click()`);
      return guia.executeJavaScript('window.__login') as Promise<string>;
    }, base.url);
    expect(estado).toBe('aberto');

    await expect
      .poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().some((j) => j.webContents.getURL() === 'about:blank')))
      .toBe(true);
  } finally {
    await app.evaluate(({ BrowserWindow }) => {
      for (const janelaFilha of BrowserWindow.getAllWindows()) {
        if (janelaFilha.webContents.getURL() === 'about:blank') janelaFilha.close();
      }
    }).catch(() => undefined);
    await app.close();
    await base.fechar();
  }
});
