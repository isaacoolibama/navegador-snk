import { test, expect } from '@playwright/test';
import { abrirApp, pastaDeDados } from './apoio.ts';

test('o menu abre a caixa do Web Connection sem passar pela Configuração', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    await janela.getByRole('button', { name: 'Menu', exact: true }).click();
    const menu = janela.getByRole('dialog', { name: 'Menu' });
    await expect(menu.getByRole('button', { name: 'Web Connection', exact: true })).toBeVisible();
    await menu.getByRole('button', { name: 'Web Connection', exact: true }).click();
    const m = janela.getByRole('dialog', { name: 'Sankhya Web Connection' });
    await expect(janela.getByRole('dialog', { name: 'Configuração' })).toHaveCount(0);
    await expect(m.getByRole('heading', { name: 'Sankhya Web Connection' })).toBeVisible();
    await expect(m.locator('.selo')).toHaveText('Parado');
    await expect(m.getByRole('button', { name: 'Iniciar' })).toBeVisible();
    await expect(m.getByRole('button', { name: 'Escolher pasta…' })).toBeVisible();
    await expect(m.getByText('Central de downloads da Sankhya')).toBeVisible();
    await expect(m.getByRole('button', { name: 'Abrir' })).toBeVisible();
    // Sem Web Connection de outro programa no ar, Reinstalar fica à mão (as mensagens de erro mandam usá-lo).
    await expect(m.getByRole('button', { name: 'Reinstalar' })).toBeVisible();
    await janela.keyboard.press('Escape');
    await expect(m).toBeHidden();
  } finally {
    await app.close();
  }
});
