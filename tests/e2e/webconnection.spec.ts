import { test, expect } from '@playwright/test';
import { abrirApp, pastaDeDados } from './apoio.ts';

test('a luz do Web Connection mostra a situação e abre a caixa dele, sem passar pela Configuração', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    const luz = janela.getByRole('button', { name: /^Web Connection: / });
    await expect(luz).toHaveAccessibleName('Web Connection: parado');
    await luz.click();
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
    // Esc fecha a caixa; um novo clique na luz abre de novo, e outro clique fecha.
    await janela.keyboard.press('Escape');
    await expect(m).toBeHidden();
    await luz.click();
    await expect(m).toBeVisible();
    // Com a caixa aberta, o clique no lugar da luz cai na camada da caixa e a fecha.
    await luz.click({ force: true });
    await expect(m).toBeHidden();
  } finally {
    await app.close();
  }
});
