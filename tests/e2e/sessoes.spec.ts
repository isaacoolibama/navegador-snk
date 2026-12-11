import { test, expect, type ElectronApplication } from '@playwright/test';
import { abrirApp, pastaDeDados } from './apoio.ts';

const BASE = { id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#2563EB' };

/** Cookie de sessão gravado direto na partição do perfil, como o Sankhya deixaria após o login. */
async function gravarCookie(app: ElectronApplication, usuarioId: string): Promise<void> {
  await app.evaluate(async ({ session }, id) => {
    await session.fromPartition(`persist:perfil-b1-${id}`).cookies.set({ url: 'https://erp.exemplo.com.br', name: 'JSESSIONID', value: 'sessao-de-teste' });
  }, usuarioId);
}

async function cookies(app: ElectronApplication, usuarioId: string): Promise<number> {
  return app.evaluate(async ({ session }, id) => (await session.fromPartition(`persist:perfil-b1-${id}`).cookies.get({})).length, usuarioId);
}

test('excluir um usuário da base apaga a sessão dele e mantém a dos outros', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados([{ ...BASE, usuarios: [{ id: 'u1', nome: 'SUP' }, { id: 'u2', nome: 'MARIA' }] }]));
  try {
    await gravarCookie(app, 'u1');
    await gravarCookie(app, 'u2');
    const r = await janela.evaluate(() => window.navegador.salvarBase({ id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#2563EB', usuarios: [{ id: 'u1', nome: 'SUP' }] }));
    expect(r.ok).toBe(true);
    await expect.poll(() => cookies(app, 'u2')).toBe(0);
    expect(await cookies(app, 'u1')).toBe(1);
  } finally {
    await app.close();
  }
});

test('limpar credenciais apaga também a sessão de usuário que já saiu do cadastro', async () => {
  const { app, janela } = await abrirApp(await pastaDeDados([{ ...BASE, usuarios: [{ id: 'u1', nome: 'SUP' }] }]));
  try {
    // Perfil que não está mais no cadastro (removido por uma versão anterior, por exemplo).
    await gravarCookie(app, 'antigo');
    await gravarCookie(app, 'u1');
    await janela.evaluate(() => window.navegador.limparCredenciais('b1'));
    expect(await cookies(app, 'antigo')).toBe(0);
    expect(await cookies(app, 'u1')).toBe(0);
  } finally {
    await app.close();
  }
});
