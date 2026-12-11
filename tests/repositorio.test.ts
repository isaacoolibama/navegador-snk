import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, writeFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RepositorioDeBases, EntradaInvalidaError } from '../src/main/dados/repositorio.ts';
import type { Cofre } from '../src/main/cofre.ts';
import type { EntradaDeBase } from '../src/main/dados/modelo.ts';

function cofreFalso(disponivel = true): Cofre {
  return {
    disponivel: () => disponivel,
    cifrar: (t) => Buffer.from(`cifra:${t}`).toString('base64'),
    decifrar: (c) => Buffer.from(c, 'base64').toString().replace(/^cifra:/, ''),
  };
}

async function novo(cofre = cofreFalso()): Promise<{ repo: RepositorioDeBases; pasta: string }> {
  const pasta = await mkdtemp(join(tmpdir(), 'nsnk-repo-'));
  const repo = new RepositorioDeBases(pasta, cofre);
  await repo.carregar();
  return { repo, pasta };
}

const entrada = (parcial: Partial<EntradaDeBase> = {}): EntradaDeBase => ({
  nome: 'Produção', url: 'erp.exemplo.com.br', cor: '#E11D48', usuarios: [{ nome: 'maria', senhaNova: 'segredo123' }], ...parcial,
});

test('salvar cria base com id, endereço normalizado e senha cifrada', async () => {
  const { repo } = await novo();
  const b = await repo.salvar(entrada());
  assert.match(b.id, /^[0-9a-f-]{36}$/);
  assert.equal(b.url, 'https://erp.exemplo.com.br/mge/');
  assert.equal(b.usuarios[0]?.nome, 'MARIA');
  assert.equal(repo.senhaDe(b.id, b.usuarios[0]!.id), 'segredo123');
});

test('arquivo gravado não contém a senha em claro', async () => {
  const { repo, pasta } = await novo();
  await repo.salvar(entrada());
  const conteudo = await readFile(join(pasta, 'bases.json'), 'utf8');
  assert.equal(conteudo.includes('segredo123'), false);
});

test('salvar de novo com o mesmo id atualiza sem duplicar e mantém a senha', async () => {
  const { repo } = await novo();
  const b = await repo.salvar(entrada());
  const u = b.usuarios[0]!;
  await repo.salvar(entrada({ id: b.id, nome: 'Produção Sul', usuarios: [{ id: u.id, nome: 'MARIA' }] }));
  assert.equal(repo.listar().length, 1);
  assert.equal(repo.obter(b.id)?.nome, 'Produção Sul');
  assert.equal(repo.senhaDe(b.id, u.id), 'segredo123');
});

test('removerSenha apaga a senha salva', async () => {
  const { repo } = await novo();
  const b = await repo.salvar(entrada());
  const u = b.usuarios[0]!;
  await repo.salvar(entrada({ id: b.id, usuarios: [{ id: u.id, nome: 'MARIA', removerSenha: true }] }));
  assert.equal(repo.senhaDe(b.id, u.id), null);
});

test('sem cofre disponível a senha é descartada', async () => {
  const { repo } = await novo(cofreFalso(false));
  const b = await repo.salvar(entrada());
  assert.equal(b.usuarios[0]?.senhaCifrada, null);
  assert.equal(await repo.gravarSenha(b.id, b.usuarios[0]!.id, 'x'), false);
});

test('gravarSenha grava quando há cofre', async () => {
  const { repo } = await novo();
  const b = await repo.salvar(entrada({ usuarios: [{ nome: 'SUP' }] }));
  assert.equal(await repo.gravarSenha(b.id, b.usuarios[0]!.id, 'nova'), true);
  assert.equal(repo.senhaDe(b.id, b.usuarios[0]!.id), 'nova');
});

test('salvar a senha do primeiro acesso em paralelo reaproveita o mesmo usuário', async () => {
  const { repo, pasta } = await novo();
  const b = await repo.salvar(entrada({ usuarios: [] }));
  const [id, outroId] = await Promise.all([
    repo.gravarSenhaDoLogin(b.id, b.url, { nome: ' sup ' }, 'primeira'),
    repo.gravarSenhaDoLogin(b.id, b.url, { nome: 'SUP' }, 'segunda'),
  ]);
  assert.ok(id);
  assert.equal(outroId, id);
  const reaberto = new RepositorioDeBases(pasta, cofreFalso());
  await reaberto.carregar();
  assert.deepEqual(reaberto.obter(b.id)?.usuarios.map((u) => u.nome), ['SUP']);
  assert.equal(reaberto.senhaDe(b.id, id), 'segunda');
});

test('entrada inválida lança EntradaInvalidaError com as mensagens', async () => {
  const { repo } = await novo();
  await assert.rejects(repo.salvar(entrada({ nome: '' })), (e: unknown) => e instanceof EntradaInvalidaError && e.mensagens.includes('Informe o nome da base.'));
});

test('bases.json truncado é guardado à parte e o app começa vazio', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'nsnk-repo-'));
  await writeFile(join(pasta, 'bases.json'), '{ "versao": 1, "bases": [');
  const repo = new RepositorioDeBases(pasta, cofreFalso());
  assert.deepEqual(await repo.carregar(), { avisoDeCorrompido: true });
  assert.deepEqual(repo.listar(), []);
  const copia = (await readdir(pasta)).find((n) => /^bases\.json\.corrompido-\d{8}-\d{6}$/.test(n));
  assert.ok(copia, 'esperava a cópia do arquivo corrompido');
  assert.equal(await readFile(join(pasta, copia), 'utf8'), '{ "versao": 1, "bases": [');
});

test('bases.json de versão desconhecida não é sobrescrito', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'nsnk-repo-'));
  await writeFile(join(pasta, 'bases.json'), JSON.stringify({ versao: 2, bases: [] }));
  const repo = new RepositorioDeBases(pasta, cofreFalso());
  assert.deepEqual(await repo.carregar(), { avisoDeCorrompido: true });
  assert.ok((await readdir(pasta)).some((n) => n.startsWith('bases.json.corrompido-')));
});

test('logo novo é gravado e excluir a base apaga o logo', async () => {
  const { repo, pasta } = await novo();
  const png = new Uint8Array([137, 80, 78, 71]);
  const b = await repo.salvar(entrada({ logoPng: png }));
  assert.equal(b.logo, `${b.id}.png`);
  await access(join(pasta, 'logos', `${b.id}.png`));
  await repo.excluir(b.id);
  assert.deepEqual(repo.listar(), []);
  await assert.rejects(access(join(pasta, 'logos', `${b.id}.png`)));
});

test('dados persistem entre instâncias', async () => {
  const { repo, pasta } = await novo();
  const b = await repo.salvar(entrada());
  const outro = new RepositorioDeBases(pasta, cofreFalso());
  await outro.carregar();
  assert.equal(outro.obter(b.id)?.nome, 'Produção');
});

test('excluir com id que não é de base cadastrada não apaga arquivo nenhum', async () => {
  const { repo, pasta } = await novo();
  await writeFile(join(pasta, 'segredo.png'), 'x');
  await repo.excluir('../segredo');
  await access(join(pasta, 'segredo.png'));
});

test('apagarLogo e gravarLogo recusam id fora do formato UUID', async () => {
  const { apagarLogo, gravarLogo } = await import('../src/main/logos.ts');
  const pasta = await mkdtemp(join(tmpdir(), 'navegador-logo-'));
  await assert.rejects(apagarLogo(pasta, '../x'), /inválido/);
  await assert.rejects(gravarLogo(pasta, '../x', new Uint8Array([1])), /inválido/);
});

test('borda na cor da base é gravada e sobrevive a recarregar', async () => {
  const { repo, pasta } = await novo();
  const b = await repo.salvar(entrada({ borda: true }));
  assert.equal(b.borda, true);
  const outro = new RepositorioDeBases(pasta, cofreFalso());
  await outro.carregar();
  assert.equal(outro.obter(b.id)?.borda, true);
});

test('base gravada antes da opção de borda carrega sem borda', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'nsnk-repo-'));
  await writeFile(join(pasta, 'bases.json'), JSON.stringify({ versao: 1, bases: [{ id: 'b1', nome: 'Antiga', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', logo: null, usuarios: [] }] }));
  const repo = new RepositorioDeBases(pasta, cofreFalso());
  await repo.carregar();
  assert.equal(repo.obter('b1')?.borda, false);
});

test('remover usuário tira o usuário e a senha dele da base e grava no arquivo', async () => {
  const { repo, pasta } = await novo();
  const b = await repo.salvar(entrada({ usuarios: [{ nome: 'maria', senhaNova: 'a1' }, { nome: 'sup', senhaNova: 'b2' }] }));
  const maria = b.usuarios.find((u) => u.nome === 'MARIA')!;
  assert.equal(await repo.removerUsuario(b.id, maria.id), true);
  assert.deepEqual(repo.obter(b.id)?.usuarios.map((u) => u.nome), ['SUP']);
  const gravado = await readFile(join(pasta, 'bases.json'), 'utf8');
  assert.doesNotMatch(gravado, /MARIA/);
  assert.equal(await repo.removerUsuario(b.id, maria.id), false, 'usuário que já saiu não conta de novo');
});

test('apagar senhas da base mantém a base e os usuários, sem nenhuma senha', async () => {
  const { repo } = await novo();
  const b = await repo.salvar(entrada({ usuarios: [{ nome: 'maria', senhaNova: 'a1' }, { nome: 'sup', senhaNova: 'b2' }] }));
  assert.equal(await repo.apagarSenhas(b.id), true);
  const depois = repo.obter(b.id)!;
  assert.deepEqual(depois.usuarios.map((u) => u.nome), ['MARIA', 'SUP']);
  assert.ok(depois.usuarios.every((u) => u.senhaCifrada === null));
  assert.equal(await repo.apagarSenhas('inexistente'), false);
});

test('sigla manual é gravada, sobrevive a recarregar e volta ao automático com null', async () => {
  const { repo, pasta } = await novo();
  const b = await repo.salvar(entrada({ sigla: 'prd' }));
  assert.equal(b.sigla, 'PRD');
  // Salvar sem informar a sigla mantém a que estava.
  await repo.salvar(entrada({ id: b.id, nome: 'Produção 2' }));
  const outro = new RepositorioDeBases(pasta, cofreFalso());
  await outro.carregar();
  assert.equal(outro.obter(b.id)?.sigla, 'PRD');
  const automatica = await outro.salvar(entrada({ id: b.id, sigla: null }));
  assert.equal(automatica.sigla, null);
});

test('base gravada antes da sigla carrega com a sigla automática', async () => {
  const { pasta } = await novo();
  await writeFile(join(pasta, 'bases.json'), JSON.stringify({ versao: 1, bases: [{ id: 'b1', nome: 'P', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', logo: null, usuarios: [] }] }));
  const repo = new RepositorioDeBases(pasta, cofreFalso());
  await repo.carregar();
  assert.equal(repo.obter('b1')?.sigla, null);
});
