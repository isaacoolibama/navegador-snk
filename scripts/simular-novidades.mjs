/** Abre a AppImage 1.2.0 forçando o modal de novidades. Uso: node scripts/simular-novidades.mjs */
import { mkdtemp, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const appImage = join(process.cwd(), 'out/navegador-snk-1.2.0-x86_64.AppImage');
await access(appImage);

const pasta = await mkdtemp(join(tmpdir(), 'nsnk-novidades-'));
await writeFile(join(pasta, 'bases.json'), JSON.stringify({ versao: 1, bases: [] }));
await writeFile(join(pasta, 'preferencias.json'), JSON.stringify({
  versao: 1,
  tema: 'escuro',
  estiloDaGuiaAtiva: 'ponto',
  ultimaVersaoComNotas: '1.1.1',
  janela: { x: 80, y: 80, largura: 1100, altura: 720, maximizada: false },
}));

console.log(`Novidades em ${pasta}`);
const filho = spawn(appImage, [], {
  env: {
    ...process.env,
    NSNK_DADOS: pasta,
    NSNK_SEM_WC: '1',
    NSNK_SEM_ATUALIZACAO: '1',
    APPIMAGE_EXTRACT_AND_RUN: '1',
  },
  stdio: 'inherit',
});
filho.on('exit', (codigo) => process.exit(codigo ?? 0));
