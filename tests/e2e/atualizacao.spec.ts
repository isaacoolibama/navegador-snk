import { test, expect } from '@playwright/test';
import { abrirApp, pastaDeDados } from './apoio.ts';

test('painel Atualização mostra a versão e diz que em desenvolvimento não atualiza', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.getByRole('button', { name: 'Configuração' }).click();
    const m = janela.getByRole('dialog', { name: 'Configuração' });
    await m.getByRole('button', { name: 'Atualização' }).click();
    await expect(m.getByText('0.1.0', { exact: true })).toBeVisible();
    await expect(m.getByText('A atualização automática só funciona no app instalado.')).toBeVisible();
    await expect(m.getByRole('button', { name: 'Procurar agora' })).toBeDisabled();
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
    await expect(versao).toHaveText('Versão 0.1.0');

    await enviar({ estado: 'baixando', progresso: 45, versaoNova: '0.2.0' });
    await expect(versao).toHaveAttribute('data-estado', 'baixando');
    await expect(versao).toHaveAttribute('title', 'Baixando a versão 0.2.0… 45%');
    await expect(janela.getByRole('alertdialog')).toHaveCount(0);

    await enviar({ estado: 'pronta', versaoNova: '0.2.0' });
    const pergunta = janela.getByRole('alertdialog', { name: 'Reiniciar para atualizar?' });
    await expect(pergunta).toBeVisible();
    await expect(pergunta.getByRole('button', { name: 'Reiniciar agora' })).toBeVisible();
    await pergunta.getByRole('button', { name: 'Depois' }).click();
    await expect(pergunta).toBeHidden();

    // Depois de adiar, a versão segue à vista e o clique pergunta de novo.
    await expect(versao).toHaveAttribute('data-estado', 'pronta');
    await versao.click();
    await expect(pergunta).toBeVisible();
  } finally {
    await app.close();
  }
});
