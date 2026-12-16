import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { abrirApp, abrirConfiguracaoPeloMenu, guias, pastaDeDados, servidorDeBase } from './apoio.ts';

const modal = (j: Page) => j.getByRole('dialog', { name: 'Configuração' });

for (const largura of [1280, 1440, 1920]) {
  test(`cadastrar base nova com senha em ${largura}×720`, async () => {
    const pasta = await pastaDeDados();
    const { app, janela } = await abrirApp(pasta);
    try {
      await app.evaluate(({ BrowserWindow }, l) => BrowserWindow.getAllWindows()[0]!.setContentSize(l, 720), largura);
      await janela.getByRole('button', { name: 'Cadastrar base' }).click();
      const m = modal(janela);
      await expect(m).toBeVisible();
      const salvar = m.getByRole('button', { name: 'Salvar', exact: true });
      await expect(salvar).toBeDisabled();

      await m.getByLabel('Nome').fill('Teste');
      await m.getByLabel('Endereço').fill('teste.exemplo.com.br');
      await m.getByRole('button', { name: 'Adicionar usuário' }).click();
      await m.getByLabel('Usuário', { exact: true }).fill('sup');
      await m.getByLabel('Senha', { exact: true }).fill('segredo');
      await expect(salvar).toBeEnabled();

      // Nada estoura em largura nem em altura.
      const caixa = await m.boundingBox();
      expect(caixa!.width).toBeLessThanOrEqual(largura);
      expect(caixa!.y).toBeGreaterThanOrEqual(0);
      expect(caixa!.y + caixa!.height).toBeLessThanOrEqual(720);

      await salvar.click();
      await expect(m.getByRole('checkbox', { name: 'Login automático de SUP' })).toBeChecked();
      await expect(salvar).toBeDisabled();
      await m.getByRole('button', { name: 'Fechar' }).click();
      await expect(m).toBeHidden();

      const cartao = janela.locator('[data-base-id]');
      await expect(cartao).toContainText('teste.exemplo.com.br');
      await expect(cartao.locator('.cartao__usuarios').getByRole('button')).toHaveText(['SUP']);
      const gravado = await readFile(join(pasta, 'bases.json'), 'utf8');
      expect(gravado).not.toContain('segredo');
    } finally {
      await app.close();
    }
  });
}

test('endereço inválido mostra o erro sob o campo e não salva', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.getByRole('button', { name: 'Cadastrar base' }).click();
    const m = modal(janela);
    await m.getByLabel('Nome').fill('X');
    await m.getByLabel('Endereço').fill('ftp://x');
    await m.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(m.getByText('Informe um endereço http ou https, como https://empresa.com.br/mge.')).toBeVisible();
    await expect(janela.locator('[data-base-id]')).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('fechar com alteração pergunta antes de descartar', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados([{ id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA' }] }]));
  try {
    await abrirConfiguracaoPeloMenu(janela);
    const m = modal(janela);
    // O cartão Nova base do Início fica fora do alcance: só o da lateral existe.
    await expect(janela.getByRole('button', { name: 'Nova base', exact: true })).toHaveCount(1);
    await m.getByLabel('Nome').fill('Produção nova');
    await m.getByRole('button', { name: 'Fechar' }).click();
    const pergunta = janela.getByRole('alertdialog', { name: 'Descartar alterações?' });
    await expect(pergunta).toBeVisible();
    await pergunta.getByRole('button', { name: 'Voltar' }).click();
    await expect(m.getByLabel('Nome')).toHaveValue('Produção nova');
    await m.getByRole('button', { name: 'Fechar' }).click();
    await pergunta.getByRole('button', { name: 'Descartar' }).click();
    await expect(m).toBeHidden();
    await expect(janela.locator('[data-base-id="b1"]')).toContainText('Produção');
    await expect(janela.locator('[data-base-id="b1"]')).not.toContainText('nova');
  } finally {
    await app.close();
  }
});

test('excluir base confirma, apaga o cartão e fecha as guias dela', async () => {
  const base = await servidorDeBase();
  const { app, janela } = await abrirApp(await pastaDeDados([{ id: 'b1', nome: 'Teste', url: base.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP' }] }]));
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(async () => (await guias(janela)).titulos).toEqual(['Teste · SUP']);
    await abrirConfiguracaoPeloMenu(janela);
    const m = modal(janela);
    await m.getByRole('button', { name: 'Excluir base' }).click();
    const pergunta = janela.getByRole('alertdialog', { name: 'Excluir base Teste?' });
    await expect(pergunta).toContainText('Os usuários e as senhas salvas desta base serão apagados.');
    await pergunta.getByRole('button', { name: 'Excluir' }).click();
    await m.getByRole('button', { name: 'Fechar' }).click();
    await expect(janela.locator('[data-base-id]')).toHaveCount(0);
    await expect.poll(async () => (await guias(janela)).titulos).toEqual([]);
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('o modal esconde a guia ativa e mostra a captura dela ao fundo', async () => {
  const base = await servidorDeBase();
  const { app, janela } = await abrirApp(await pastaDeDados([{ id: 'b1', nome: 'Teste', url: base.url, cor: '#F59E0B', usuarios: [{ id: 'u1', nome: 'SUP' }] }]));
  try {
    await janela.evaluate(() => window.navegador.abrirPerfil('b1', 'u1'));
    await expect.poll(async () => (await guias(janela)).ativa).toBe('Teste · SUP');
    await abrirConfiguracaoPeloMenu(janela);
    const visiveis = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.contentView.children.filter((v) => v.getVisible()).length);
    await expect.poll(visiveis).toBe(0);
    await expect(janela.locator('#fundo-captura')).toHaveAttribute('src', /^data:image\/png/);
    await modal(janela).getByRole('button', { name: 'Fechar' }).click();
    await expect.poll(visiveis).toBe(1);
  } finally {
    await app.close();
    await base.fechar();
  }
});

test('Aparência troca o tema e a escolha vale após reiniciar', async () => {
  const pasta = await pastaDeDados();
  let { app, janela } = await abrirApp(pasta);
  try {
    await abrirConfiguracaoPeloMenu(janela);
    const m = modal(janela);
    await m.getByRole('button', { name: 'Aparência' }).click();
    await m.getByRole('radio', { name: 'Claro' }).check();
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset.tema)).toBe('claro');
  } finally {
    await app.close();
  }
  ({ app, janela } = await abrirApp(pasta));
  try {
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset.tema)).toBe('claro');
  } finally {
    await app.close();
  }
});

test('Aparência troca a marcação da guia ativa e a escolha vale após reiniciar', async () => {
  const pasta = await pastaDeDados();
  let { app, janela } = await abrirApp(pasta);
  try {
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset.estiloGuia)).toBe('ponto');
    await abrirConfiguracaoPeloMenu(janela);
    const m = modal(janela);
    await m.getByRole('button', { name: 'Aparência' }).click();
    await m.getByRole('radio', { name: 'Faixa à esquerda' }).check();
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset.estiloGuia)).toBe('faixa');
  } finally {
    await app.close();
  }
  ({ app, janela } = await abrirApp(pasta));
  try {
    await expect.poll(() => janela.evaluate(() => document.documentElement.dataset.estiloGuia)).toBe('faixa');
  } finally {
    await app.close();
  }
});

test('Esc fecha a configuração mesmo depois de trocar de painel pela lateral', async () => {
  const { app, janela: w } = await abrirApp(await pastaDeDados([]));
  try {
    await abrirConfiguracaoPeloMenu(w);
    await w.getByRole('button', { name: 'Aparência' }).click();
    await w.keyboard.press('Escape');
    await expect(w.getByRole('dialog', { name: 'Configuração' })).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('usuários em tabela: Login automático marca senha salva; desmarcar apaga a senha e marcar pede outra', async () => {
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', usuarios: [{ id: 'u1', nome: 'MARIA', senha: 'x' }, { id: 'u2', nome: 'SUP' }] }]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await abrirConfiguracaoPeloMenu(janela);
    const m = modal(janela);
    const tabela = m.getByRole('table', { name: 'Usuários' });
    await expect(tabela.getByRole('columnheader')).toHaveText(['Usuário', 'Senha', 'Login automático', 'Excluir']);
    const maria = m.getByRole('checkbox', { name: 'Login automático de MARIA' });
    const sup = m.getByRole('checkbox', { name: 'Login automático de SUP' });
    await expect(maria).toBeChecked();
    await expect(sup).not.toBeChecked();
    await expect(m.getByRole('button', { name: 'Remover MARIA' }).locator('svg')).toHaveCount(1);

    // Desmarcar apaga a senha ao salvar.
    await maria.uncheck();
    await expect(m.getByText('A senha será apagada')).toBeVisible();
    // Marcar sem senha abre o campo da senha.
    await sup.check();
    const senhaDoSup = m.getByLabel('Senha de SUP');
    await expect(senhaDoSup).toBeFocused();
    await senhaDoSup.fill('nova');
    await m.getByRole('button', { name: 'Salvar', exact: true }).click();
    await expect(m.getByRole('checkbox', { name: 'Login automático de MARIA' })).not.toBeChecked();
    await expect(m.getByRole('checkbox', { name: 'Login automático de SUP' })).toBeChecked();
    const gravado = JSON.parse(await readFile(join(pasta, 'bases.json'), 'utf8'));
    const senhas = Object.fromEntries(gravado.bases[0].usuarios.map((u: { nome: string; senhaCifrada: string | null }) => [u.nome, u.senhaCifrada !== null]));
    expect(senhas).toEqual({ MARIA: false, SUP: true });
  } finally {
    await app.close();
  }
});

test('os + de Nova base e de Adicionar usuário são ícones, e a base sem usuários diz isso', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.getByRole('button', { name: 'Cadastrar base' }).click();
    const m = modal(janela);
    await expect(m.locator('.lateral .logo--mais svg')).toHaveCount(1);
    await expect(m.locator('.cabecalho .logo--mais svg')).toHaveCount(1);
    await expect(m.getByText('Nenhum usuário cadastrado')).toBeVisible();
    const adicionar = m.getByRole('button', { name: 'Adicionar usuário' });
    await expect(adicionar).toHaveText('Adicionar usuário');
    await expect(adicionar.locator('svg')).toHaveCount(1);
  } finally {
    await app.close();
  }
});

test('sigla do ícone: vazia usa as iniciais; escrita aparece no cabeçalho e no cartão', async () => {
  const pasta = await pastaDeDados([{ id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', usuarios: [] }]);
  const { app, janela } = await abrirApp(pasta);
  try {
    await expect(janela.locator('[data-base-id="b1"] .logo')).toHaveText('PRO');
    await janela.locator('[data-base-id="b1"]').getByRole('button', { name: 'Editar Produção' }).click();
    const m = modal(janela);
    const sigla = m.getByLabel('Sigla do ícone');
    await expect(sigla).toHaveAttribute('placeholder', 'PRO');
    await sigla.fill('prd');
    await expect(m.locator('.cabecalho .logo')).toHaveText('PRD');
    await m.getByRole('button', { name: 'Salvar', exact: true }).click();
    await m.getByRole('button', { name: 'Fechar' }).click();
    await expect(janela.locator('[data-base-id="b1"] .logo')).toHaveText('PRD');
    const gravado = JSON.parse(await readFile(join(pasta, 'bases.json'), 'utf8'));
    expect(gravado.bases[0].sigla).toBe('PRD');
  } finally {
    await app.close();
  }
});

test('Versões mostra mudanças da versão instalada e permite consultar as anteriores', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await abrirConfiguracaoPeloMenu(janela);
    const modal = janela.getByRole('dialog', { name: 'Configuração' });
    await modal.getByRole('button', { name: 'Versões', exact: true }).click();
    await expect(modal.getByRole('heading', { name: 'Versões', exact: true })).toBeVisible();
    const versao = await janela.evaluate(() => window.navegador.versaoDoApp());
    const entradas = modal.locator('.historico-versoes details');
    await expect(entradas.first().locator('summary')).toContainText('Versão ' + versao);
    await expect(entradas.first().locator('summary')).toContainText('Em uso');
    await expect(entradas.first().locator('.historico-versoes__notas')).toBeVisible();

    const primeiraVersao = entradas.filter({ has: janela.getByText('Versão 0.1.0', { exact: true }) });
    await expect(primeiraVersao.getByText('Primeira versão pública do Navegador SNK.')).toBeHidden();
    await primeiraVersao.locator('summary').click();
    await expect(primeiraVersao.getByText('Primeira versão pública do Navegador SNK.')).toBeVisible();
    await expect(primeiraVersao.locator('time')).toHaveAttribute('datetime', '2026-12-11');
  } finally {
    await app.close();
  }
});
