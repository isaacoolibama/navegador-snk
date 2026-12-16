import { test, expect } from '@playwright/test';
import { abrirApp, guias, pastaDeDados, servidorDeBase, type BaseDeTeste } from './apoio.ts';

test('sem bases, a tela convida a cadastrar a primeira', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await expect(janela.getByText('Nenhuma base cadastrada')).toBeAttached();
    await expect(janela.getByRole('button', { name: 'Cadastrar base' })).toBeAttached();
  } finally {
    await app.close();
  }
});

test('com três bases, mostra um cartão por base e abre o perfil clicado', async () => {
  const base = await servidorDeBase();
  const bases: BaseDeTeste[] = [
    { id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }, { id: 'u2', nome: 'SUP' }] },
    { id: 'b2', nome: 'Teste', url: 'https://teste.exemplo.com.br/mge/', cor: '#F59E0B', usuarios: [{ id: 'u3', nome: 'SUP' }] },
    { id: 'b3', nome: 'Local', url: 'http://10.0.0.5:8080/mge/', cor: '#0A84FF', usuarios: [{ id: 'u4', nome: 'MARIA' }] },
  ];
  const { app, janela } = await abrirApp(await pastaDeDados(bases));
  try {
    const cartoes = janela.locator('[data-base-id]');
    await expect(cartoes).toHaveCount(3);
    await expect(janela.getByRole('button', { name: 'Nova base' })).toBeAttached();
    const prod = janela.locator('[data-base-id="b1"]');
    await expect(prod).toContainText('Produção');
    await expect(prod).toContainText(base.url.replace(/^https?:\/\//, '').replace(/\/mge\/$/, ''));
    await expect(prod).not.toContainText('http');
    await expect(prod).not.toContainText('/mge');
    await expect(prod.locator('.cartao__usuarios').getByRole('button')).toHaveText(['MARIA', 'SUP']);

    await prod.getByRole('button', { name: 'MARIA' }).click();
    await expect.poll(async () => (await guias(janela)).titulos).toEqual(['Produção · MARIA']);
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('abrir sem login automático abre uma guia nova a cada vez, para entrar com outro usuário', async () => {
  const base = await servidorDeBase();
  const { app, janela } = await abrirApp(await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }] },
  ]));
  try {
    const semLogin = janela.locator('.cartao[data-base-id="b1"]').getByRole('button', { name: 'Entrar com outro usuário' });
    await semLogin.click();
    await expect.poll(async () => (await guias(janela)).titulos.length).toBe(1);
    await janela.getByRole('button', { name: 'Início', exact: true }).click();
    await semLogin.click();
    await expect.poll(async () => (await guias(janela)).titulos.length).toBe(2);
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('em 1280×720 nada estoura e em 900 a grade cai para duas colunas', async () => {
  const bases: BaseDeTeste[] = Array.from({ length: 5 }, (_, i) => ({
    id: `b${i}`, nome: `Base com nome bem comprido número ${i}`, url: `https://servidor-de-exemplo-${i}.exemplo.com.br/mge/`, cor: '#0A84FF',
    usuarios: [{ id: `u${i}`, nome: 'USUARIO_COM_NOME_LONGO' }, { id: `v${i}`, nome: 'SUP' }],
  }));
  const { app, janela } = await abrirApp(await pastaDeDados(bases));
  try {
    const medir = () => janela.evaluate(() => {
      const raiz = document.getElementById('inicio')!;
      const grade = raiz.querySelector<HTMLElement>('.grade')!;
      return { estouro: raiz.scrollWidth > raiz.clientWidth, colunas: getComputedStyle(grade).gridTemplateColumns.split(' ').length };
    });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1280, 720));
    await expect.poll(medir).toMatchObject({ estouro: false });
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(900, 720));
    await expect.poll(medir).toEqual({ estouro: false, colunas: 2 });
  } finally {
    await app.close();
  }
});

test('trocar o tema muda as cores e fica salvo', async () => {
  const pasta = await pastaDeDados();
  const corDoFundo = (j: import('@playwright/test').Page) => j.evaluate(() => getComputedStyle(document.body).backgroundColor);
  let { app, janela } = await abrirApp(pasta);
  try {
    await janela.evaluate(() => window.navegador.definirTema('escuro'));
    await expect.poll(() => corDoFundo(janela)).toBe('rgb(16, 25, 34)');
    await janela.evaluate(() => window.navegador.definirTema('claro'));
    await expect.poll(() => corDoFundo(janela)).toBe('rgb(238, 243, 246)');
  } finally {
    await app.close();
  }
  ({ app, janela } = await abrirApp(pasta));
  try {
    await expect.poll(() => corDoFundo(janela)).toBe('rgb(238, 243, 246)');
    expect(await janela.evaluate(() => window.navegador.temaAtual())).toBe('claro');
  } finally {
    await app.close();
  }
});

test('no Linux a barra desenha os botões da janela; nas outras plataformas fica o sistema', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await expect(janela.getByRole('button', { name: 'Menu', exact: true })).toBeVisible();
    if (process.platform === 'linux') {
      await expect(janela.locator('#controles-janela')).toBeVisible();
      await expect(janela.getByRole('button', { name: 'Fechar', exact: true })).toBeVisible();
    } else {
      await expect(janela.getByRole('button', { name: /^(Fechar|Minimizar|Maximizar)$/ })).toHaveCount(0);
    }
  } finally {
    await app.close();
  }
});

test('modo lista: uma base por linha, sem estourar em 1280, e a escolha continua depois de redesenhar', async () => {
  const bases: BaseDeTeste[] = Array.from({ length: 3 }, (_, i) => ({
    id: `b${i}`, nome: `Base com nome bem comprido número ${i}`, url: `https://servidor-de-exemplo-${i}.exemplo.com.br/mge/`, cor: '#0A84FF',
    usuarios: [{ id: `u${i}`, nome: 'USUARIO_COM_NOME_LONGO' }, { id: `v${i}`, nome: 'SUP' }],
  }));
  const { app, janela } = await abrirApp(await pastaDeDados(bases));
  try {
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setContentSize(1280, 720));
    const lista = janela.getByRole('button', { name: 'Lista', exact: true });
    await expect(janela.getByRole('button', { name: 'Cartões', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await lista.click();
    await expect(lista).toHaveAttribute('aria-pressed', 'true');
    const medir = () => janela.evaluate(() => {
      const raiz = document.getElementById('inicio')!;
      const grade = raiz.querySelector<HTMLElement>('.grade')!;
      const topos = [...grade.querySelectorAll<HTMLElement>('.cartao[data-base-id]')].map((c) => c.getBoundingClientRect().top);
      return { lista: grade.classList.contains('grade--lista'), colunas: getComputedStyle(grade).gridTemplateColumns.split(' ').length, linhasDistintas: new Set(topos).size, estouro: raiz.scrollWidth > raiz.clientWidth };
    });
    expect(await medir()).toEqual({ lista: true, colunas: 1, linhasDistintas: 3, estouro: false });
    await janela.reload();
    await expect(janela.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await app.close();
  }
});
