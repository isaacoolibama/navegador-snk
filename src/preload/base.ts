/**
 * Preload das guias de base: preenche o login do Sankhya Om. Não expõe nada à página
 * (sem contextBridge) e roda no mundo isolado, então a página não enxerga estas funções.
 *
 * Tela mapeada em 10/12/2026 (Om 4.36): <sankhya-login> com shadow DOM aberto, em duas
 * etapas, #user e depois #password, cada uma com button[type=submit]. A escolha de usuário
 * (#modalAccount) é do AngularJS, fora do shadow DOM. Detalhes em docs/TECNICO.md.
 */
import { ipcRenderer } from 'electron';

interface DadosDoLogin {
  usuario: string | null;
  senha: string | null;
  capturarSenha: boolean;
  manual: boolean;
}

const LIMITE_MS = 15_000;
const INTERVALO_MS = 150;
const SELETOR_DE_LOGIN = 'sankhya-login';
/** Mensagem do Sankhya para acesso bloqueado ou vencido. */
const MENSAGEM_DE_EXPIRADO = /usu[aá]rio expirou/i;
const definirValor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;

function raiz(): ShadowRoot | null {
  return document.querySelector(SELETOR_DE_LOGIN)?.shadowRoot ?? null;
}

function campoVisivel(seletor: string): HTMLInputElement | null {
  const campo = raiz()?.querySelector<HTMLInputElement>(seletor);
  return campo && campo.getClientRects().length > 0 ? campo : null;
}

/** Os campos são do React: o valor só conta se vier acompanhado de evento. */
function preencher(campo: HTMLInputElement, valor: string): void {
  definirValor.call(campo, valor);
  campo.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  campo.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
}

function enviar(): void {
  raiz()?.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
}

function esperar<T>(achar: () => T | null, limite = LIMITE_MS): Promise<T | null> {
  return new Promise((resolver) => {
    const inicio = Date.now();
    const tentar = () => {
      const achado = achar();
      if (achado) return resolver(achado);
      if (Date.now() - inicio > limite) return resolver(null);
      setTimeout(tentar, INTERVALO_MS);
    };
    tentar();
  });
}

function vigiarRecusa(login: ShadowRoot): () => void {
  const seletor = '.span-display, .Toastify';
  const observador = new MutationObserver((mudancas) => {
    const avisos = [...login.querySelectorAll(seletor)].filter((aviso) => aviso.textContent?.trim());
    const apareceuErro = avisos.some((aviso) => mudancas.some(({ target, addedNodes }) =>
      aviso.contains(target) || [...addedNodes].some((no) => no.contains(aviso)),
    ));
    if (!apareceuErro) return;
    parar();
    // Acesso expirado não é senha errada: quem trata é vigiarExpiracao.
    if (avisos.some((aviso) => MENSAGEM_DE_EXPIRADO.test(aviso.textContent ?? ''))) return;
    ipcRenderer.send('navegador:base:resultado', 'recusado');
  });
  const parar = () => {
    observador.disconnect();
    clearTimeout(limite);
  };
  const limite = setTimeout(parar, 10_000);
  observador.observe(login, { subtree: true, childList: true, characterData: true });
  return parar;
}

/**
 * Acesso bloqueado no Sankhya: a tela mostra "Usuário expirou.". Depois de um envio automático,
 * procura essa mensagem no componente de login e na página por alguns segundos.
 */
function vigiarExpiracao(login: ShadowRoot): void {
  const expirou = () => MENSAGEM_DE_EXPIRADO.test(login.textContent ?? '') || MENSAGEM_DE_EXPIRADO.test(document.body?.innerText ?? '');
  const observador = new MutationObserver(() => {
    if (!expirou()) return;
    parar();
    ipcRenderer.send('navegador:base:expirado');
  });
  const parar = () => {
    observador.disconnect();
    clearTimeout(limite);
  };
  const limite = setTimeout(parar, 15_000);
  const opcoes = { subtree: true, childList: true, characterData: true };
  observador.observe(login, opcoes);
  if (document.body) observador.observe(document.body, opcoes);
}

/** Escolha de usuário do AngularJS (loginMultiUser): marca o usuário do perfil e entra. */
async function vigiarEscolhaDeUsuario(usuario: string): Promise<void> {
  const modal = await esperar(() => {
    const m = document.querySelector<HTMLElement>('#modalAccount');
    return m && m.getClientRects().length > 0 && getComputedStyle(m).display !== 'none' ? m : null;
  }, 60_000);
  if (!modal) return;
  const alvo = [...modal.querySelectorAll<HTMLElement>('.modal-body *')].find((e) => e.children.length === 0 && e.textContent?.trim().toUpperCase() === usuario);
  if (!alvo) return;
  alvo.click();
  modal.querySelector<HTMLButtonElement>('.modal-footer .btn-primary')?.click();
}

/** Sem senha salva: quando a pessoa envia a senha que digitou, o main guarda até saber se entrou. */
function capturarSenhaDigitada(login: ShadowRoot, dados: DadosDoLogin): void {
  let usuario = dados.usuario;
  let pararVigia: (() => void) | undefined;
  let envioAutomatico = false;
  let tentouSenhaSalva = false;
  async function usarSenhaSalva(nome: string): Promise<void> {
    const salva = (await ipcRenderer.invoke('navegador:base:senhaDoUsuarioDigitado', nome)) as string | null;
    if (!salva) return;
    const senha = await esperar(() => campoVisivel('#password'));
    if (!senha || senha.value || usuario !== nome) return;
    tentouSenhaSalva = true;
    envioAutomatico = true;
    try {
      preencher(senha, salva);
      pararVigia?.();
      pararVigia = vigiarRecusa(login);
      enviar();
    } finally {
      envioAutomatico = false;
    }
  }
  const capturar = () => {
    if (envioAutomatico) return;
    const campoUsuario = campoVisivel('#user');
    const senha = campoVisivel('#password');
    if (!senha) {
      usuario = campoUsuario?.value ?? dados.usuario;
      if (dados.manual && usuario && !tentouSenhaSalva) {
        void usarSenhaSalva(usuario).catch(() => ipcRenderer.send('navegador:base:falha'));
      }
      return;
    }
    const nome = campoUsuario?.value || usuario || login.querySelector<HTMLInputElement>('#user')?.value;
    if (!nome || !senha.value) return;
    pararVigia?.();
    pararVigia = vigiarRecusa(login);
    ipcRenderer.send('navegador:base:digitado', nome, senha.value);
  };
  // Algumas telas tratam o clique no botão diretamente e cancelam o submit do formulário.
  let capturouClique = false;
  login.addEventListener('click', (evento) => {
    if (!evento.isTrusted || !(evento.target instanceof Element) || !evento.target.closest('button[type="submit"]')) return;
    capturouClique = true;
    setTimeout(() => { capturouClique = false; }, 0);
    capturar();
  }, true);
  login.addEventListener('submit', (evento) => {
    if (evento.isTrusted && !capturouClique) capturar();
  }, true);
}

async function entrar(componente: Element): Promise<void> {
  const etapa = await esperar(() => (campoVisivel('#password') ? 'senha' : campoVisivel('#user') ? 'usuario' : null));
  const login = componente.shadowRoot;
  if (!etapa || !login || !componente.isConnected) return;
  const dados = (await ipcRenderer.invoke('navegador:base:preencher')) as DadosDoLogin | null;
  if (!dados) return;
  if (dados.capturarSenha) capturarSenhaDigitada(login, dados);
  if (!dados.usuario) return;

  if (etapa === 'usuario') {
    const usuario = campoVisivel('#user');
    if (usuario) {
      preencher(usuario, dados.usuario);
      vigiarExpiracao(login);
      enviar();
    }
  }
  const senha = await esperar(() => campoVisivel('#password'));
  if (!senha) return;
  if (dados.senha) {
    preencher(senha, dados.senha);
    vigiarRecusa(login);
    vigiarExpiracao(login);
    enviar();
    return;
  }
  senha.focus();
}

window.addEventListener('DOMContentLoaded', () => {
  const falhou = () => ipcRenderer.send('navegador:base:falha');
  void ipcRenderer.invoke('navegador:base:perfil').then((usuario: string | null) => {
    if (usuario) return vigiarEscolhaDeUsuario(usuario);
  }).catch(falhou);

  let atual: Element | null = null;
  const observarLogin = () => {
    const componente = document.querySelector(SELETOR_DE_LOGIN);
    if (!componente || componente === atual) return;
    atual = componente;
    void entrar(componente).catch(falhou);
  };
  observarLogin();
  new MutationObserver((mudancas) => {
    if (atual?.isConnected) return;
    if (mudancas.some(({ addedNodes }) => [...addedNodes].some((no) =>
      no instanceof Element && (no.matches(SELETOR_DE_LOGIN) || no.querySelector(SELETOR_DE_LOGIN)),
    ))) observarLogin();
  }).observe(document.documentElement, { childList: true, subtree: true });
});
