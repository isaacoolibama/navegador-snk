import { test } from 'node:test';
import assert from 'node:assert/strict';
import { permissaoConcedida, podeAbrirJanelaFilha, podePreencherLogin, userAgentDoChrome } from '../src/main/regrasDaSessao.ts';

test('user agent do Linux é o do Chrome da versão embutida', () => {
  assert.equal(
    userAgentDoChrome('linux', '156.0.8078.109'),
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.8078.109 Safari/537.36',
  );
});

test('user agent do Windows usa Windows NT 10.0 Win64', () => {
  assert.match(userAgentDoChrome('win32', '156.0.8078.109'), /^Mozilla\/5\.0 \(Windows NT 10\.0; Win64; x64\) .* Chrome\/156\.0\.8078\.109 Safari\/537\.36$/);
});

test('user agent nunca menciona Electron nem o app', () => {
  for (const p of ['linux', 'win32', 'darwin'] as const) {
    const ua = userAgentDoChrome(p, '156.0.8078.109');
    assert.equal(/electron|agit|navegador/i.test(ua), false, ua);
  }
});

const origens = ['https://erp.exemplo.com.br', 'http://10.0.0.5:8080'];

test('rede local é concedida só às origens das bases', () => {
  for (const p of ['local-network-access', 'local-network', 'loopback-network']) {
    assert.equal(permissaoConcedida(p, 'https://erp.exemplo.com.br/', origens), true, p);
    assert.equal(permissaoConcedida(p, 'https://outro.com.br/', origens), false, p);
  }
});

test('origem com porta diferente não é a mesma base', () => {
  assert.equal(permissaoConcedida('local-network-access', 'http://10.0.0.5:9090', origens), false);
});

test('notificação e localização são sempre negadas', () => {
  assert.equal(permissaoConcedida('notifications', 'https://erp.exemplo.com.br', origens), false);
  assert.equal(permissaoConcedida('geolocation', 'https://erp.exemplo.com.br', origens), false);
});

test('área de transferência e tela cheia são concedidas às bases', () => {
  assert.equal(permissaoConcedida('clipboard-sanitized-write', 'https://erp.exemplo.com.br', origens), true);
  assert.equal(permissaoConcedida('fullscreen', 'http://10.0.0.5:8080/mge/', origens), true);
});

test('origem inválida é negada sem lançar erro', () => {
  assert.equal(permissaoConcedida('fullscreen', 'não é url', origens), false);
});

const baseDaAjuda = 'https://erp.exemplo.com.br/mge/';

test('janela filha abre na própria base, em about:blank e no login da Central de Ajuda', () => {
  assert.equal(podeAbrirJanelaFilha('https://erp.exemplo.com.br/mge/system.jsp', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('about:blank', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('https://ajuda.sankhya.com.br/auth/v3/signin', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('https://login.sankhya.com.br/', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('https://sankhya.zendesk.com/auth/v2/login/continue_with_sso_tracking', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('https://central-ajuda-pass-sso.servicedesk.snk.services/login', baseDaAjuda), true);
  assert.equal(podeAbrirJanelaFilha('https://pass.snk.services/realms/sankhya-pass', baseDaAjuda), true);
});

test('janela filha recusa outro site, http disfarçado e host parecido', () => {
  assert.equal(podeAbrirJanelaFilha('https://exemplo.com/login', baseDaAjuda), false);
  assert.equal(podeAbrirJanelaFilha('http://ajuda.sankhya.com.br/hc/pt-br', baseDaAjuda), false);
  assert.equal(podeAbrirJanelaFilha('https://sankhya.com.br.evil.com/', baseDaAjuda), false);
  assert.equal(podeAbrirJanelaFilha('https://naosankhya.com.br/', baseDaAjuda), false);
  assert.equal(podeAbrirJanelaFilha('javascript:alert(1)', baseDaAjuda), false);
  assert.equal(podeAbrirJanelaFilha('lixo', baseDaAjuda), false);
});

test('preenche o login só na origem e no caminho da base', () => {
  const base = 'https://erp.exemplo.com.br/mge/';
  assert.equal(podePreencherLogin('https://erp.exemplo.com.br/mge/', base), true);
  assert.equal(podePreencherLogin('https://erp.exemplo.com.br/mge/system.jsp#x', base), true);
  assert.equal(podePreencherLogin('https://erp.exemplo.com.br/outra/login.html', base), false);
  assert.equal(podePreencherLogin('https://erp.exemplo.com.br/mgeX/', base), false);
  assert.equal(podePreencherLogin('https://erp.exemplo.com.br.evil.com/mge/', base), false);
  assert.equal(podePreencherLogin('http://erp.exemplo.com.br/mge/', base), false);
  assert.equal(podePreencherLogin('lixo', base), false);
});
