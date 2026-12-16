import { ESTILOS_DA_GUIA_ATIVA, type EstiloDaGuiaAtiva, type Tema } from '../../main/dados/modelo.ts';
import { NOME_DO_APP } from '../../compartilhado/marca.ts';
import { TEXTOS } from '../textos.ts';
import { assinaturaAgitCode, el } from '../utilidades.ts';

const T = TEXTOS.configuracao;

/** Definida pelo build (scripts/build.mjs) com a versão do TypeScript usada. */
declare const __VERSAO_DO_TYPESCRIPT__: string;

/** Desenhos em grade de 24 (traço no estilo Lucide). */
const DESENHOS: Record<Tema, string> = {
  sistema: 'M3 5h18v11H3zM8 20h8M12 16v4',
  claro: 'M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  escuro: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
};

function desenho(tema: Tema): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('tema__icone');
  const traco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  traco.setAttribute('d', DESENHOS[tema]);
  svg.append(traco);
  return svg;
}

/** Miniatura da janela no tema: barra, banner e dois cartões. Automático mostra os dois lados. */
function previa(tema: Tema): HTMLElement {
  const p = el('span', `tema__previa tema__previa--${tema}`);
  p.setAttribute('aria-hidden', 'true');
  for (const parte of ['barra', 'banner', 'cartao', 'cartao']) p.append(el('span', `tema__${parte}`));
  return p;
}

function previaDaGuia(estilo: EstiloDaGuiaAtiva): HTMLElement {
  const p = el('span', `guia-estilo__previa guia-estilo__previa--${estilo}`);
  p.setAttribute('aria-hidden', 'true');
  const corpo = el('span', 'guia-estilo__corpo');
  corpo.append(el('span', 'guia-estilo__titulo'), el('span', 'guia-estilo__pill'));
  const guia = el('span', 'guia-estilo__aba');
  guia.append(el('span', 'guia-estilo__logo'), el('span', 'guia-estilo__ponto'), corpo);
  p.append(guia);
  return p;
}

/** Cartão com rádio cobrindo toda a área (tema ou estilo da guia). */
function cartaoComRadio(
  classeCartao: string,
  classeRadio: string,
  nome: string,
  valor: string,
  marcado: boolean,
  aoEscolher: () => void,
  conteudo: Node[],
): HTMLLabelElement {
  const cartao = el('label', classeCartao);
  const radio = el('input', classeRadio);
  radio.type = 'radio';
  radio.name = nome;
  radio.value = valor;
  radio.checked = marcado;
  radio.addEventListener('change', aoEscolher);
  cartao.append(radio, ...conteudo);
  return cartao;
}

export async function painelAparencia(): Promise<HTMLElement> {
  const [atual, estiloAtual] = await Promise.all([
    window.navegador.temaAtual(),
    window.navegador.estiloDaGuiaAtiva(),
  ]);
  const painel = el('div', 'painel');
  const opcoes: [Tema, string][] = [
    ['sistema', T.temaSistema],
    ['claro', T.temaClaro],
    ['escuro', T.temaEscuro],
  ];
  const grade = el('div', 'temas');
  grade.setAttribute('role', 'radiogroup');
  grade.setAttribute('aria-label', T.temaTitulo);
  for (const [tema, rotulo] of opcoes) {
    const legenda = el('span', 'tema__legenda');
    legenda.append(desenho(tema), el('span', 'tema__rotulo', rotulo));
    grade.append(
      cartaoComRadio('tema', 'tema__escolha', 'tema', tema, tema === atual, () => void window.navegador.definirTema(tema), [
        previa(tema),
        legenda,
      ]),
    );
  }

  const rotulosGuia: Record<EstiloDaGuiaAtiva, string> = {
    fundo: T.guiaAtivaFundo,
    linha: T.guiaAtivaLinha,
    faixa: T.guiaAtivaFaixa,
    tingido: T.guiaAtivaTingido,
    ponto: T.guiaAtivaPonto,
  };
  const gradeGuias = el('div', 'guia-estilos');
  gradeGuias.setAttribute('role', 'radiogroup');
  gradeGuias.setAttribute('aria-label', T.guiaAtivaTitulo);
  for (const estilo of ESTILOS_DA_GUIA_ATIVA) {
    gradeGuias.append(
      cartaoComRadio(
        'guia-estilo',
        'guia-estilo__escolha',
        'estilo-guia',
        estilo,
        estilo === estiloAtual,
        () => void window.navegador.definirEstiloDaGuiaAtiva(estilo),
        [previaDaGuia(estilo), el('span', 'guia-estilo__rotulo', rotulosGuia[estilo])],
      ),
    );
  }

  painel.append(
    el('h3', 'grupo', T.temaTitulo),
    grade,
    el('p', 'painel__explicacao painel__explicacao--abaixo', T.temaSistemaDica),
    el('h3', 'grupo grupo--seguinte', T.guiaAtivaTitulo),
    gradeGuias,
    el('p', 'painel__explicacao painel__explicacao--abaixo', T.guiaAtivaDica),
  );
  return painel;
}

export async function painelSobre(): Promise<HTMLElement> {
  const [versao, plataforma] = await Promise.all([window.navegador.versaoDoApp(), window.navegador.versoesDaPlataforma()]);
  const painel = el('div', 'painel painel--sobre');
  const icone = el('img', 'sobre__icone');
  icone.src = 'imagens/icone.png';
  icone.alt = '';
  const nome = el('div', 'sobre__app');
  const textos = el('div');
  textos.append(el('p', 'sobre__nome', NOME_DO_APP), assinaturaAgitCode(), el('p', 'sobre__versao', T.versao(versao)));
  nome.append(icone, textos);
  const cabecalho = el('div', 'sobre__cabecalho');
  cabecalho.append(nome, el('p', 'sobre__descricao', TEXTOS.descricaoApp));
  const ficha = el('dl', 'sobre__ficha');
  const tecnologias = el('ul', 'sobre__lista');
  for (const [nome, versaoDela] of [
    ['TypeScript', __VERSAO_DO_TYPESCRIPT__],
    ['Electron', plataforma.electron],
    ['Chromium', plataforma.chromium],
    ['Node.js', plataforma.node],
  ]) {
    const item = el('li', 'sobre__item', nome);
    item.append(el('span', 'sobre__versao-item', versaoDela));
    tecnologias.append(item);
  }
  const detalhes: [string, string | HTMLElement][] = [
    [T.desenvolvimentoTitulo, T.desenvolvimento],
    [T.contatoTitulo, T.contato],
    [T.tecnologiaTitulo, tecnologias],
    [T.usoTitulo, T.uso],
    [T.licencaTitulo, T.licenca],
    [T.marcaTitulo, T.marca],
  ];
  for (const [rotulo, valor] of detalhes) {
    const linha = el('div', 'sobre__detalhe');
    const dd = el('dd', 'sobre__texto');
    dd.append(valor);
    linha.append(el('dt', 'sobre__rotulo', rotulo), dd);
    ficha.append(linha);
  }
  painel.append(cabecalho, ficha);
  return painel;
}
