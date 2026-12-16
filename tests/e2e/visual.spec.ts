import { test, expect } from '@playwright/test';
import { abrirApp, abrirConfiguracaoPeloMenu, pastaDeDados, servidorDeBase } from './apoio.ts';

const VERMELHO = 'rgb(225, 29, 72)';
/** #E11D48 a 70% sobre transparente: a borda da guia ativa de base marcada. */
const COR_DA_BASE_SUAVE = 'color(srgb 0.882353 0.113725 0.282353 / 0.7)';

test('cartão: lápis abre a configuração da base e a borda segue a cor quando ligada', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', borda: true, usuarios: [{ id: 'u1', nome: 'MARIA' }] },
    { id: 'b2', nome: 'Teste', url: 'https://teste.exemplo.com.br/mge/', cor: '#E11D48', usuarios: [] },
  ]));
  try {
    const comBorda = janela.locator('[data-base-id="b1"]');
    const semBorda = janela.locator('[data-base-id="b2"]');
    await expect(comBorda).toHaveCSS('border-top-color', VERMELHO);
    await expect(semBorda).not.toHaveCSS('border-top-color', VERMELHO);

    await comBorda.getByRole('button', { name: 'Editar Produção' }).click();
    const m = janela.getByRole('dialog', { name: 'Configuração' });
    await expect(m.getByRole('textbox', { name: 'Nome' })).toHaveValue('Produção');
    await expect(m.getByRole('switch', { name: 'Borda na cor da base' })).toBeChecked();
  } finally {
    await app.close();
  }
});

test('barra: Início fora das guias e guia com o nome e a borda na cor da base', async () => {
  const base = await servidorDeBase();
  const { app, janela } = await abrirApp(await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: base.url, cor: '#E11D48', borda: true, usuarios: [{ id: 'u1', nome: 'MARIA' }] },
  ]));
  try {
    const barra = janela.locator('#barra');
    await expect(barra.getByRole('button', { name: 'Início', exact: true }).locator('svg.casa')).toHaveCount(1);
    await expect(barra.getByRole('button', { name: 'Voltar ao Início' })).toHaveCount(0);
    await expect(barra.getByRole('tablist').getByText('Início', { exact: true })).toHaveCount(0);

    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    const guia = barra.getByRole('tab');
    await expect(guia).toHaveCount(1);
    await expect(guia.locator('.guia__corpo .guia__titulo')).toHaveText('Produção');
    await expect(guia.locator('.guia__corpo .guia__usuario')).toHaveText('MARIA');
    await expect(guia).toHaveAttribute('title', 'Produção · MARIA');
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset.estiloGuia)).toBe('ponto');
    // Borda fina (1 px) na cor da base, suavizada; sem a sombra interna que dobrava a espessura.
    for (const lado of ['top', 'right', 'bottom', 'left']) {
      await expect(guia).toHaveCSS(`border-${lado}-color`, COR_DA_BASE_SUAVE);
      await expect(guia).toHaveCSS(`border-${lado}-width`, '1px');
    }
    await expect(guia).not.toHaveCSS('box-shadow', /inset/);

    // Ícones da barra num tamanho que se enxerga: 18 px nos de traço.
    await expect(barra.locator('#botao-inicio svg')).toHaveCSS('width', '18px');
    await expect(barra.locator('#botao-menu-barra svg')).toHaveCSS('width', '18px');
    await expect(guia.locator('.guia__logo')).toHaveCSS('width', '24px');
    if (process.platform === 'linux') {
      await expect(barra.locator('#controles-janela')).toBeVisible();
      await expect(barra.locator('#botao-fechar')).toBeVisible();
      await expect(barra.locator('#botao-maximizar .controle-janela__max')).toBeVisible();
      await expect(barra.locator('#botao-maximizar .controle-janela__rest')).toBeHidden();
    }
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('Início apresenta o app com a assinatura da AgitCode no banner e a versão fica na barra', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', usuarios: [] },
  ]));
  try {
    const inicio = janela.getByRole('main');
    await expect(janela).toHaveTitle('Navegador SNK');
    await expect(inicio.getByRole('heading', { level: 1 })).toHaveText('Navegador SNK');
    const assinatura = inicio.locator('.apresentacao > .assinatura-do-app');
    await expect(assinatura.getByRole('img', { name: 'AgitCode' })).toBeVisible();
    // A versão fica no menu da barra; o Início não repete.
    await janela.getByRole('button', { name: 'Menu', exact: true }).click();
    const menu = janela.getByRole('dialog', { name: 'Menu' });
    await expect(menu.getByText(/^Versão \d+\.\d+\.\d+$/)).toBeVisible();
    await expect(menu.getByRole('button', { name: 'Buscar atualizações', exact: true })).toBeVisible();
    await expect(inicio.locator('footer')).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('Sobre exibe nome, versão e assinatura abaixo do nome', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await abrirConfiguracaoPeloMenu(janela);
    const modal = janela.getByRole('dialog', { name: 'Configuração' });
    await modal.getByRole('button', { name: 'Sobre', exact: true }).click();
    await expect(modal.getByText(/^Versão \d+\.\d+\.\d+/)).toBeVisible();
    await expect(modal.getByText('Navegador SNK', { exact: true })).toBeVisible();
    const assinatura = modal.locator('.sobre__nome + .assinatura-do-app');
    await expect(assinatura.getByRole('img', { name: 'AgitCode' })).toBeVisible();
    await expect(modal.getByText('GPL-3.0 ou posterior', { exact: true })).toBeVisible();
  } finally {
    await app.close();
  }
});

test('Web Connection: no menu, ícone oficial e detalhe parado quando não está no ar', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.getByRole('button', { name: 'Menu', exact: true }).click();
    const item = janela.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Web Connection' });
    await expect(item).toBeVisible();
    await expect(item.locator('.icone--webconnection')).toHaveCount(1);
    await expect(item.getByText('parado', { exact: true })).toBeVisible();
  } finally {
    await app.close();
  }
});

test('cor livre: além das seis prontas, escolhe qualquer cor da paleta', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados([
    { id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', usuarios: [] },
  ]));
  try {
    const cartao = janela.locator('[data-base-id="b1"]');
    const editar = cartao.getByRole('button', { name: 'Editar Produção' });
    await editar.click();
    const m = janela.getByRole('dialog', { name: 'Configuração' });
    const entrada = m.locator('input[type="color"]');
    const outraCor = m.getByRole('radio', { name: 'Outra cor' });
    await expect(outraCor).toHaveAttribute('aria-checked', 'false');
    await entrada.fill('#123456');
    await expect(outraCor).toHaveAttribute('aria-checked', 'true');
    await m.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(cartao.locator('.logo')).toHaveCSS('background-color', 'rgb(18, 52, 86)');
    await m.getByRole('button', { name: 'Fechar', exact: true }).click();
    await editar.click();
    await expect(entrada).toHaveValue('#123456');
    await expect(outraCor).toHaveAttribute('aria-checked', 'true');
  } finally {
    await app.close();
  }
});
