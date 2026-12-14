import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { abrirApp, pastaDeDados } from './apoio.ts';

// A rotina do Electron novo sobe a versão sozinha: o teste acompanha o package.json.
const VERSAO: string = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

test('painel Atualização mostra a versão e diz que em desenvolvimento não atualiza', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.getByRole('button', { name: 'Configuração' }).click();
    const m = janela.getByRole('dialog', { name: 'Configuração' });
    await m.getByRole('button', { name: 'Atualização' }).click();
    await expect(m.getByText(VERSAO, { exact: true })).toBeVisible();
    await expect(m.getByText('A atualização automática funciona apenas na versão instalada.')).toBeVisible();
    await expect(m.getByRole('button', { name: 'Buscar atualizações' })).toBeDisabled();
  } finally {
    await app.close();
  }
});

test('download em andamento aparece na barra e, pronto, pergunta se reinicia', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  const enviar = (situacao: unknown) =>
    app.evaluate(({ BrowserWindow }, s) => BrowserWindow.getAllWindows()[0]!.webContents.send('navegador:evento:atualizacao', s), situacao);
  try {
    const versao = janela.locator('#versao-app');
    await expect(versao).toHaveText(`Versão ${VERSAO}`);

    await enviar({ estado: 'baixando', progresso: 45, versaoNova: '0.2.0' });
    await expect(versao).toHaveAttribute('data-estado', 'baixando');
    await expect(versao).toHaveAttribute('title', 'Baixando a versão 0.2.0… 45%');
    await expect(janela.getByRole('alertdialog')).toHaveCount(0);

    const notas = '- Nova janela com Ctrl+N\n- A aba mantém o nome do usuário.\n<img alt="teste">';
    await enviar({ estado: 'pronta', versaoNova: '0.2.0', notas });
    const pergunta = janela.getByRole('alertdialog', { name: 'Reiniciar para atualizar?' });
    await expect(pergunta).toBeVisible();
    await expect(pergunta.getByRole('heading', { name: 'O que mudou' })).toBeVisible();
    await expect(pergunta.getByText('Nova janela com Ctrl+N', { exact: false })).toBeVisible();
    await expect(pergunta.getByText('<img alt="teste">', { exact: false })).toBeVisible();
    await expect(pergunta.locator('.notas-de-versao img')).toHaveCount(0);
    await expect(pergunta.getByRole('button', { name: 'Reiniciar agora' })).toBeVisible();
    // A pergunta surge sem a pessoa pedir: o foco fica em Depois para um Enter digitado na base não reiniciar o app.
    await expect(pergunta.getByRole('button', { name: 'Depois' })).toBeFocused();
    await pergunta.getByRole('button', { name: 'Depois' }).click();
    await expect(pergunta).toBeHidden();

    // Depois de adiar, a versão segue à vista e o clique abre a caixa da versão para reiniciar.
    await expect(versao).toHaveAttribute('data-estado', 'pronta');
    await versao.click();
    const caixa = janela.getByRole('dialog', { name: 'Versão do Navegador SNK' });
    await expect(caixa).toBeVisible();
    await expect(caixa.getByRole('button', { name: 'Reiniciar agora' })).toBeVisible();
    await expect(caixa.getByText('A aba mantém o nome do usuário.', { exact: false })).toBeVisible();
  } finally {
    await app.close();
  }
});

test('o botão da versão abre a caixa da versão, e Esc fecha', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.locator('#versao-app').click();
    const caixa = janela.getByRole('dialog', { name: 'Versão do Navegador SNK' });
    await expect(caixa).toBeVisible();
    await expect(caixa.getByText('Navegador SNK', { exact: true })).toBeVisible();
    await expect(caixa.getByText(`Versão ${VERSAO}`, { exact: true })).toBeVisible();
    // Em desenvolvimento não há atualização automática: a caixa diz isso em vez de procurar.
    await expect(caixa.getByText('A atualização automática funciona apenas na versão instalada.')).toBeVisible();
    await janela.keyboard.press('Escape');
    await expect(caixa).toBeHidden();
    await expect(janela.getByRole('dialog', { name: 'Configuração' })).toHaveCount(0);
  } finally {
    await app.close();
  }
});
