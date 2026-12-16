import { NOME_DO_APP } from '../compartilhado/marca.ts';
import { TEXTOS } from './textos.ts';
import { abrirCaixaDaBarra } from './caixaDaBarra.ts';
import { mostrarAviso } from './faixa.ts';
import { botao, el } from './utilidades.ts';
import { abrirConfiguracao } from './configuracao/modal.ts';
import { abrirCaixaDoWc, situacaoWcResumida } from './configuracao/webconnection.ts';
import { abrirCaixaDaVersao } from './configuracao/atualizacao.ts';

const T = TEXTOS.barra;

let fecharMenu: (() => void) | null = null;
let temGuiaAtiva = false;

/** Ações da barra num menu só: menos ruído na faixa, mesma função. */
export function marcarGuiaAtivaNoMenu(ativa: boolean): void {
  temGuiaAtiva = ativa;
}

function marca(classe: string): HTMLElement {
  const i = el('span', `icone ${classe}`);
  i.setAttribute('aria-hidden', 'true');
  return i;
}

function item(
  rotulo: string,
  iconeEl: HTMLElement,
  acao: () => void,
  extra?: { id?: string; detalhe?: string; desabilitado?: boolean },
): HTMLButtonElement {
  const b = botao('', 'menu-barra__item', acao);
  if (extra?.id) b.id = extra.id;
  b.disabled = !!extra?.desabilitado;
  b.setAttribute('aria-label', rotulo);
  const textos = el('span', 'menu-barra__textos');
  textos.append(el('span', 'menu-barra__rotulo', rotulo));
  if (extra?.detalhe) {
    const detalhe = el('span', 'menu-barra__detalhe', extra.detalhe);
    detalhe.setAttribute('aria-hidden', 'true');
    textos.append(detalhe);
  }
  b.append(iconeEl, textos);
  return b;
}

async function abrirMenu(ancora: HTMLElement): Promise<void> {
  if (fecharMenu) {
    fecharMenu();
    return;
  }
  const versao = await window.navegador.versaoDoApp();
  const { caixa, fechar } = await abrirCaixaDaBarra(ancora, T.menu, 'caixa-menu-barra', () => {
    fecharMenu = null;
    ancora.setAttribute('aria-expanded', 'false');
  });
  fecharMenu = fechar;
  ancora.setAttribute('aria-expanded', 'true');

  const fecharE = (acao: () => void | Promise<void>) => () => {
    fechar();
    void acao();
  };

  const wc = situacaoWcResumida();
  const lista = el('div', 'menu-barra__lista');
  lista.append(
    item(T.configuracao, marca('icone--configuracao'), fecharE(() => abrirConfiguracao()), { detalhe: T.configuracaoAtalho }),
    item(T.webConnection, marca('icone--webconnection'), fecharE(() => abrirCaixaDoWc(ancora)), { detalhe: wc }),
    item(T.limparCache, marca('icone--recarregar'), fecharE(async () => {
      try {
        await window.navegador.limparERecarregarBase();
      } catch {
        mostrarAviso({ tipo: 'erro', texto: T.falhaLimparCache });
      }
    }), { desabilitado: !temGuiaAtiva }),
    item(T.novaJanela, marca('icone--nova-janela'), fecharE(async () => {
      try {
        await window.navegador.novaJanela();
      } catch {
        mostrarAviso({ tipo: 'erro', texto: T.falhaNovaJanela });
      }
    }), { detalhe: T.novaJanelaAtalho }),
  );

  const rodape = el('div', 'menu-barra__rodape');
  const linha = el('div', 'menu-barra__app');
  const logo = el('img', 'menu-barra__logo') as HTMLImageElement;
  logo.src = 'imagens/icone.png';
  logo.alt = NOME_DO_APP;
  const buscar = botao(TEXTOS.atualizacao.procurar, 'botao botao--pequeno menu-barra__buscar', fecharE(() => abrirCaixaDaVersao(ancora, versao)));
  linha.append(logo, buscar);
  const versaoEl = el('p', 'menu-barra__versao', TEXTOS.atualizacao.naBarra(versao));
  versaoEl.id = 'versao-app-menu';
  rodape.append(linha, versaoEl);

  caixa.append(lista, rodape);
}

export function ligarMenuBarra(): void {
  const b = document.getElementById('botao-menu-barra') as HTMLButtonElement;
  b.addEventListener('click', () => void abrirMenu(b));
}
