import { test, expect } from '@playwright/test';
import { abrirApp, pastaDeDados } from './apoio.ts';

test('a luz do Web Connection mostra a situação e abre o painel dele', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados());
  try {
    const luz = janela.getByRole('button', { name: /^Web Connection: / });
    await expect(luz).toHaveAccessibleName('Web Connection: parado');
    await luz.click();
    const m = janela.getByRole('dialog', { name: 'Configuração' });
    await expect(m.getByRole('heading', { name: 'Sankhya Web Connection' })).toBeVisible();
    await expect(m.locator('.selo')).toHaveText('Parado');
    await expect(m.getByRole('button', { name: 'Iniciar' })).toBeVisible();
    await expect(m.getByRole('button', { name: 'Escolher pasta…' })).toBeVisible();
    await expect(m.getByText('Central de downloads da Sankhya')).toBeVisible();
    await expect(m.getByRole('button', { name: 'Abrir' })).toBeVisible();
    // Sem Web Connection de outro programa no ar, Reinstalar fica à mão (as mensagens de erro mandam usá-lo).
    await expect(m.getByRole('button', { name: 'Reinstalar' })).toBeVisible();
  } finally {
    await app.close();
  }
});
