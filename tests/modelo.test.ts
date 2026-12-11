import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizarEndereco, normalizarSigla, paraTela, validarEntradaDeBase } from '../src/main/dados/modelo.ts';
import type { Base, EntradaDeBase } from '../src/main/dados/modelo.ts';

function urlDe(texto: string): string {
  const r = normalizarEndereco(texto);
  assert.equal(r.ok, true, `esperava válido: ${texto}`);
  return r.ok ? r.url : '';
}

test('endereço sem esquema vira https com /mge/', () => {
  assert.equal(urlDe('erp.exemplo.com.br'), 'https://erp.exemplo.com.br/mge/');
});

test('espaços nas pontas e /mge sem barra final são normalizados', () => {
  assert.equal(urlDe('  https://erp.exemplo.com.br/mge '), 'https://erp.exemplo.com.br/mge/');
});

test('caminho de tela interna volta para /mge/ mantendo porta e http', () => {
  assert.equal(urlDe('http://10.0.0.5:8080/mge/system.jsp'), 'http://10.0.0.5:8080/mge/');
});

test('endereço só com host e porta ganha /mge/', () => {
  assert.equal(urlDe('http://10.0.0.5:8080'), 'http://10.0.0.5:8080/mge/');
});

test('esquema que não é http nem https é recusado', () => {
  const r = normalizarEndereco('ftp://x');
  assert.deepEqual(r, { ok: false, mensagem: 'Informe um endereço http ou https, como https://empresa.com.br/mge.' });
});

test('texto com espaço no meio é recusado', () => {
  assert.equal(normalizarEndereco('abc def').ok, false);
});

function entrada(parcial: Partial<EntradaDeBase> = {}): EntradaDeBase {
  return { nome: 'Produção', url: 'erp.exemplo.com.br', cor: '#E11D48', usuarios: [{ nome: 'MARIA' }], ...parcial };
}

test('entrada válida não tem mensagens', () => {
  assert.deepEqual(validarEntradaDeBase(entrada()), []);
});

test('nome vazio é recusado', () => {
  assert.ok(validarEntradaDeBase(entrada({ nome: '  ' })).includes('Informe o nome da base.'));
});

test('usuário repetido sem diferenciar maiúsculas é recusado', () => {
  const msgs = validarEntradaDeBase(entrada({ usuarios: [{ nome: 'maria' }, { nome: 'MARIA ' }] }));
  assert.ok(msgs.includes('O usuário MARIA aparece duas vezes.'));
});

test('cor fora do formato #RRGGBB é recusada', () => {
  assert.ok(validarEntradaDeBase(entrada({ cor: 'vermelho' })).includes('Escolha uma cor da lista.'));
});

test('endereço inválido aparece entre as mensagens', () => {
  assert.ok(validarEntradaDeBase(entrada({ url: 'ftp://x' })).includes('Informe um endereço http ou https, como https://empresa.com.br/mge.'));
});

test('paraTela nunca expõe a senha cifrada', () => {
  const base: Base = {
    id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', borda: false, logo: null,
    usuarios: [{ id: 'u1', nome: 'MARIA', senhaCifrada: 'xyz' }, { id: 'u2', nome: 'SUP', senhaCifrada: null }],
  };
  const tela = paraTela(base, null);
  for (const u of tela.usuarios) assert.equal('senhaCifrada' in u, false);
  assert.deepEqual(tela.usuarios.map((u) => u.temSenha), [true, false]);
  assert.equal(JSON.stringify(tela).includes('xyz'), false);
});

test('paraTela leva a opção de borda', () => {
  const b = { id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', borda: true, logo: null, usuarios: [] };
  assert.equal(paraTela(b, null).borda, true);
});

test('sigla do ícone: até 3 letras ou números, em maiúsculas; vazia volta ao automático', () => {
  assert.equal(normalizarSigla('  pr1 '), 'PR1');
  assert.equal(normalizarSigla('   '), null);
  assert.deepEqual(validarEntradaDeBase(entrada({ sigla: 'hml' })), []);
  assert.ok(validarEntradaDeBase(entrada({ sigla: 'PROD' })).includes('Use até 3 letras ou números na sigla.'));
  assert.ok(validarEntradaDeBase(entrada({ sigla: 'P-1' })).includes('Use até 3 letras ou números na sigla.'));
});

test('paraTela leva a sigla manual, ou null quando é automática', () => {
  const b = { id: 'b1', nome: 'Produção', url: 'https://erp.exemplo.com.br/mge/', cor: '#E11D48', borda: false, logo: null, usuarios: [] };
  assert.equal(paraTela({ ...b, sigla: 'PRD' }, null).sigla, 'PRD');
  assert.equal(paraTela(b, null).sigla, null);
});

test('sigla que não é texto é recusada', () => {
  assert.ok(validarEntradaDeBase(entrada({ sigla: 12 as unknown as string })).includes('Use até 3 letras ou números na sigla.'));
});
