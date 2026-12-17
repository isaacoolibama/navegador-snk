import { test, expect, type ElectronApplication } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { acaoDoMenu, abrirApp, guias, pastaDeDados, servidorDeLogin } from './apoio.ts';

/** Executa no mundo da página da guia (onde estão as variáveis da fixture). */
async function naGuia<T>(app: ElectronApplication, prefixo: string, codigo: string): Promise<T> {
  return app.evaluate(async ({ webContents }, [p, c]) => {
    const wc = webContents.getAllWebContents().find((w) => w.getURL().startsWith(p));
    if (!wc) return null;
    return wc.executeJavaScript(c);
  }, [prefixo, codigo] as const) as Promise<T>;
}

const urlDaGuia = (app: ElectronApplication, prefixo: string) =>
  app.evaluate(({ webContents }, p) => webContents.getAllWebContents().find((w) => w.getURL().startsWith(p))?.getURL() ?? '', prefixo);

async function preencherEtapa(app: ElectronApplication, url: string, campo: '#user' | '#password', valor: string): Promise<void> {
  await expect.poll(() => naGuia<boolean>(app, url, `(() => {
    const raiz = document.querySelector('sankhya-login')?.shadowRoot;
    const campo = raiz?.querySelector(${JSON.stringify(campo)});
    return Boolean(campo?.getClientRects().length);
  })()`)).toBe(true);
  await naGuia(app, url, `(() => {
    const raiz = document.querySelector('sankhya-login').shadowRoot;
    const entrada = raiz.querySelector(${JSON.stringify(campo)});
    entrada.value = ${JSON.stringify(valor)};
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
    raiz.querySelector('button[type=submit]').click();
  })()`);
}

test('perfil com senha salva entra sozinho com um único envio', async () => {
  const s = await servidorDeLogin();
  const { app, janela } = await abrirApp(await pastaDeDados([{ id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP', senha: 'certa' }] }]));
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(() => urlDaGuia(app, s.url.replace('/mge/', '')), { timeout: 15_000 }).toContain('/mge/system.jsp');
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('limpar a base após sair preserva a escolha de usuário para a próxima entrada', async () => {
  const s = await servidorDeLogin();
  const pasta = await pastaDeDados([
    { id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP', senha: 'certa' }] },
  ]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(() => urlDaGuia(app, s.url)).toContain('/mge/system.jsp');
    await naGuia(app, s.url, `document.cookie = 'estado=anterior; Path=/'`);
    await naGuia(app, s.url, `document.querySelector('#sair').click()`);
    // A fixture demora 300 ms para renderizar o campo de usuário. Aguarda também a janela de preenchimento.
    const usuarioEmBranco = () => naGuia(app, s.url, `(() => {
      const usuario = document.querySelector('sankhya-login')?.shadowRoot?.querySelector('#user');
      return performance.now() > 1200 && usuario?.getClientRects().length > 0 ? usuario.value : null;
    })()`);
    await expect.poll(usuarioEmBranco).toBe('');
    expect(await naGuia(app, s.url, 'document.cookie')).toBe('');
    await acaoDoMenu(janela, 'Limpar dados e recarregar');
    await expect.poll(usuarioEmBranco).toBe('');
    const cookiesDoPerfilAnterior = await app.evaluate(({ session }) => session.fromPartition('persist:perfil-b1-u1').cookies.get({ name: 'estado' }));
    expect(cookiesDoPerfilAnterior).toEqual([]);

    await preencherEtapa(app, s.url, '#user', 'sup');
    await expect.poll(() => urlDaGuia(app, s.url)).toContain('/mge/system.jsp');
    await naGuia(app, s.url, `document.querySelector('#sair').click()`);
    await expect.poll(usuarioEmBranco).toBe('');
    await preencherEtapa(app, s.url, '#user', 'outro');
    await preencherEtapa(app, s.url, '#password', 'certa');
    const pergunta = janela.getByRole('alertdialog', { name: 'Salvar senha?' }).filter({ hasText: 'Use a senha de OUTRO em Teste para entrar automaticamente neste computador.' });
    await pergunta.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · OUTRO');
    await expect.poll(async () => {
      const { bases } = JSON.parse(await readFile(join(pasta, 'bases.json'), 'utf8'));
      return bases[0].usuarios.map((u: { nome: string }) => u.nome);
    }).toEqual(['SUP', 'OUTRO']);
    await acaoDoMenu(janela, 'Limpar dados e recarregar');
    await expect.poll(() => urlDaGuia(app, s.url)).toContain('/mge/system.jsp');
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · OUTRO');
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('recarregar limpa o armazenamento da guia ativa e reabre a base autenticada', async () => {
  const s = await servidorDeLogin();
  const { app, janela } = await abrirApp(await pastaDeDados([
    { id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP', senha: 'certa' }, { id: 'u2', nome: 'OUTRO', senha: 'certa' }] },
  ]));
  try {
    await janela.getByRole('button', { name: 'Menu', exact: true }).click();
    await expect(janela.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Limpar dados e recarregar' })).toBeDisabled();
    await janela.keyboard.press('Escape');
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(() => urlDaGuia(app, s.url)).toContain('/mge/system.jsp');
    await naGuia(app, s.url, `Promise.all([
      (async () => { const cache = await caches.open('teste'); await cache.put('/mge/arquivo', new Response('antigo')); })(),
      Promise.resolve(localStorage.setItem('teste', 'antigo')),
      Promise.resolve(sessionStorage.setItem('teste', 'antigo')),
      Promise.resolve(document.cookie = 'teste=antigo; Path=/'),
    ])`);
    await app.evaluate(async ({ session }, url) => {
      await session.fromPartition('persist:perfil-b1-u2').cookies.set({ url, name: 'teste', value: 'outro-perfil' });
    }, s.url);
    await acaoDoMenu(janela, 'Limpar dados e recarregar');
    // Limpeza troca o WebContents (passa por about:blank): URL antiga ainda pode parecer system.jsp.
    const armazenamentoLimpo = async () => {
      if (!(await urlDaGuia(app, s.url)).includes('/mge/system.jsp')) return null;
      try {
        return await naGuia(app, s.url, `caches.keys().then((nomes) => [nomes, localStorage.getItem('teste'), sessionStorage.getItem('teste'), document.cookie])`);
      } catch {
        return null;
      }
    };
    await expect.poll(armazenamentoLimpo).toEqual([[], null, null, '']);
    const cookiesDoOutroPerfil = await app.evaluate(({ session }) => session.fromPartition('persist:perfil-b1-u2').cookies.get({ name: 'teste' }));
    expect(cookiesDoOutroPerfil[0]?.value).toBe('outro-perfil');
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('senha recusada não repete o envio e avisa com atalho para a configuração', async () => {
  const s = await servidorDeLogin();
  const { app, janela } = await abrirApp(await pastaDeDados([{ id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP', senha: 'errada' }] }]));
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect(janela.getByText('Senha de SUP recusada pela base. Atualize-a em Configuração.')).toBeVisible({ timeout: 15_000 });
    expect(await naGuia<number>(app, s.url, 'window.__envios')).toBe(1);
    await janela.getByRole('button', { name: 'Abrir configuração' }).click();
    await expect(janela.getByRole('dialog', { name: 'Configuração' }).getByLabel('Nome')).toHaveValue('Teste');
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('sem senha salva, preenche só o usuário e oferece salvar a senha digitada', async () => {
  const s = await servidorDeLogin();
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP' }] }]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(() => naGuia<string>(app, s.url, 'window.__usuarioRecebido'), { timeout: 15_000 }).toBe('SUP');
    await expect.poll(() => naGuia<boolean>(app, s.url, `!!document.querySelector('sankhya-login').shadowRoot.querySelector('#password')`)).toBe(true);
    await new Promise((r) => setTimeout(r, 1500));
    expect(await naGuia<number>(app, s.url, 'window.__envios')).toBe(0);

    // A pessoa digita a senha na própria tela do Sankhya.
    await naGuia(app, s.url, `(() => {
      const r = document.querySelector('sankhya-login').shadowRoot;
      const i = r.querySelector('#password');
      i.value = 'certa';
      i.dispatchEvent(new Event('input', { bubbles: true }));
      r.querySelector('button[type=submit]').click();
    })()`);
    const pergunta = janela.getByRole('alertdialog', { name: 'Salvar senha?' }).filter({ hasText: 'Use a senha de SUP em Teste para entrar automaticamente neste computador.' });
    await expect(pergunta).toBeVisible({ timeout: 15_000 });
    await pergunta.getByRole('button', { name: 'Salvar' }).click();
    await expect(pergunta).toBeHidden();
    await expect.poll(async () => JSON.parse(await readFile(join(pasta, 'bases.json'), 'utf8')).bases[0].usuarios[0].senhaCifrada).not.toBeNull();

    // O próximo login é automático.
    const id = (await guias(janela)).ativa;
    expect(id).toBe('Teste · SUP');
    await janela.evaluate(async () => {
      const g = document.querySelector<HTMLElement>('[data-guia-id]')!.dataset.guiaId!;
      await window.navegador.fecharGuia(g);
      await window.navegador.abrirPerfil('b1', 'u1');
    });
    await expect.poll(() => urlDaGuia(app, s.url.replace('/mge/', '')), { timeout: 15_000 }).toContain('/mge/system.jsp');
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('restaura a última base e aprende o primeiro usuário só com consentimento', async () => {
  const s = await servidorDeLogin();
  const pasta = await pastaDeDados([
    { id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [] },
    { id: 'b2', nome: 'Outra base', url: 'https://erp.exemplo.com.br/mge/', cor: '#22C55E', usuarios: [] },
  ]);
  const dadosSalvos = async () => JSON.parse(await readFile(join(pasta, 'bases.json'), 'utf8')).bases[0].usuarios;
  let { app, janela } = await abrirApp(pasta);
  try {
    await janela.getByRole('button', { name: 'Abrir Teste', exact: true }).click();
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste');
  } finally {
    await app.close();
  }

  ({ app, janela } = await abrirApp(pasta));
  try {
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste');
    await preencherEtapa(app, s.url, '#user', 'sup');
    await preencherEtapa(app, s.url, '#password', 'errada');
    await expect.poll(() => naGuia<number>(app, s.url, 'window.__envios')).toBe(1);
    const pergunta = janela.getByRole('alertdialog', { name: 'Salvar senha?' }).filter({ hasText: 'Use a senha de SUP em Teste para entrar automaticamente neste computador.' });
    await expect(pergunta).toBeHidden();
    expect((await guias(janela)).ativa).toBe('Teste');
    expect(await dadosSalvos()).toEqual([]);
    await preencherEtapa(app, s.url, '#password', 'certa');
    await expect(pergunta).toBeVisible();
    expect((await guias(janela)).ativa).toBe('Teste · SUP');
    expect(await dadosSalvos()).toEqual([]);
    await pergunta.getByRole('button', { name: 'Agora não' }).click();
    await expect(pergunta).toBeHidden();
    expect((await guias(janela)).ativa).toBe('Teste · SUP');
    expect(await dadosSalvos()).toEqual([]);
  } finally {
    await app.close();
  }

  ({ app, janela } = await abrirApp(pasta));
  try {
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste');
    await preencherEtapa(app, s.url, '#user', 'sup');
    await preencherEtapa(app, s.url, '#password', 'certa');
    const pergunta = janela.getByRole('alertdialog', { name: 'Salvar senha?' }).filter({ hasText: 'Use a senha de SUP em Teste para entrar automaticamente neste computador.' });
    await pergunta.getByRole('button', { name: 'Salvar' }).click();
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · SUP');
    await expect.poll(dadosSalvos).toEqual([{ id: expect.any(String), nome: 'SUP', senhaCifrada: 'dGVzdGU6Y2VydGE=' }]);
  } finally {
    await app.close();
  }

  ({ app, janela } = await abrirApp(pasta));
  try {
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · SUP');
    await expect.poll(() => urlDaGuia(app, s.url)).toContain('/mge/system.jsp');
    await expect(janela.getByText('para login automático?', { exact: false })).toBeHidden();
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('acesso expirado apaga o usuário salvo e a sessão e reabre a base no login vazio', async () => {
  const s = await servidorDeLogin();
  const { app, janela } = await abrirApp(await pastaDeDados([{ id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [
    { id: 'u1', nome: 'SUP', senha: 'expirada' }, { id: 'u2', nome: 'MARIA', senha: 'certa' },
  ] }]));
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect(janela.getByText('Acesso de SUP expirado em Teste. Usuário, senha e sessão apagados deste computador.')).toBeVisible({ timeout: 15_000 });
    const nomes = await janela.evaluate(async () => (await window.navegador.listarBases())[0]?.usuarios.map((u) => u.nome));
    expect(nomes).toEqual(['MARIA']);
    await expect(janela.locator('#transicao')).toBeHidden();
    // Reaberta no login vazio: nenhum usuário é preenchido sozinho.
    await expect.poll(() => naGuia<boolean>(app, s.url, `Boolean(document.querySelector('sankhya-login')?.shadowRoot?.querySelector('#user')?.getClientRects().length)`), { timeout: 15_000 }).toBe(true);
    await new Promise((r) => setTimeout(r, 800));
    expect(await naGuia<string>(app, s.url, `document.querySelector('sankhya-login').shadowRoot.querySelector('#user').value`)).toBe('');
    expect(await naGuia<string>(app, s.url, 'window.__usuarioRecebido')).toBe('');
  } finally {
    await app.close();
    await s.fechar();
  }
});

test('sem cofre, mostra o usuário autenticado e atualiza a guia depois de sair', async () => {
  const s = await servidorDeLogin();
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Teste', url: s.url, cor: '#F59E0B', usuarios: [] }]);
  const { app, janela } = await abrirApp(pasta, false);
  try {
    await app.evaluate(({ safeStorage }) => { safeStorage.isEncryptionAvailable = () => false; });
    expect(await janela.evaluate(() => window.navegador.cofreDisponivel())).toBe(false);
    await janela.getByRole('button', { name: 'Abrir Teste', exact: true }).click();
    await preencherEtapa(app, s.url, '#user', 'maria');
    await preencherEtapa(app, s.url, '#password', 'certa');
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · MARIA');
    await expect(janela.getByRole('alertdialog', { name: 'Salvar senha?' })).toBeHidden();

    await naGuia(app, s.url, `document.querySelector('#sair').click()`);
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste');
    await preencherEtapa(app, s.url, '#user', 'outro');
    await preencherEtapa(app, s.url, '#password', 'certa');
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · OUTRO');
    const { bases } = JSON.parse(await readFile(join(pasta, 'bases.json'), 'utf8'));
    expect(bases[0].usuarios).toEqual([]);
  } finally {
    await app.close();
    await s.fechar();
  }
});
