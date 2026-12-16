/** Abre o app com muitas guias para validar a barra cheia. Uso: node scripts/simular-muitas-guias.mjs */
import { _electron as electron } from '@playwright/test';
import { createServer } from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CORES = ['#0A84FF', '#E11D48', '#F59E0B', '#22C55E', '#A855F7', '#06B6D4', '#F97316', '#EC4899'];
const USUARIOS = ['MARIA', 'SUP', 'ISAAC', 'GUILHERME', 'ANA', 'JOAO'];

const servidor = createServer((_req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end('<!doctype html><title>Base</title><p>ok</p>');
});
await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
const { port } = servidor.address();
const url = `http://127.0.0.1:${port}/mge/`;

const quantas = Number(process.argv[2] || 16);
const bases = Array.from({ length: quantas }, (_, i) => ({
  id: `b${i + 1}`,
  nome: i % 3 === 0
    ? `Base com nome bem comprido número ${i + 1}`
    : `Base ${i + 1} · ambiente`,
  url,
  cor: CORES[i % CORES.length],
  borda: i % 4 === 0,
  logo: null,
  usuarios: [
    { id: `u${i + 1}a`, nome: USUARIOS[i % USUARIOS.length], senhaCifrada: null },
    { id: `u${i + 1}b`, nome: USUARIOS[(i + 2) % USUARIOS.length], senhaCifrada: null },
  ],
}));

const pasta = await mkdtemp(join(tmpdir(), 'nsnk-muitas-guias-'));
await writeFile(join(pasta, 'bases.json'), JSON.stringify({ versao: 1, bases }));
await writeFile(join(pasta, 'preferencias.json'), JSON.stringify({
  versao: 1,
  tema: 'escuro',
  estiloDaGuiaAtiva: 'ponto',
}));

console.log(`Abrindo ${quantas} guias em ${pasta}`);

const app = await electron.launch({
  args: ['.'],
  env: {
    ...process.env,
    NSNK_DADOS: pasta,
    NSNK_SEM_WC: '1',
    NSNK_SEM_ATUALIZACAO: '1',
    NSNK_TESTE_COFRE: '1',
  },
});
const janela = await app.firstWindow();
await janela.waitForSelector('#barra');

for (const base of bases) {
  await janela.evaluate(({ baseId, usuarioId }) => window.navegador.abrirPerfil(baseId, usuarioId), {
    baseId: base.id,
    usuarioId: base.usuarios[0].id,
  });
}

console.log(`${quantas} guias abertas. Feche a janela para encerrar.`);
await new Promise((ok) => app.on('close', ok));
servidor.close();
