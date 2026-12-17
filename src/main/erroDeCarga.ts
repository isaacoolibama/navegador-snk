/** Classificação e página de erro quando a guia não carrega a base. */

export type TipoDeFalhaDeCarga = 'sem-internet' | 'sem-resposta' | 'inalcancavel' | 'http';

export type TipoDeFalhaDeRede = 'ignorada' | 'sem-internet' | 'sem-resposta' | 'inalcancavel';

export type TipoDeFalhaHttp = 'ignorada' | 'http';

/** Chromium: ERR_ABORTED — redirect, stop, troca de URL. */
const ERR_ABORTED = -3;
const ERR_TIMED_OUT = -7;
const ERR_CONNECTION_RESET = -101;
const ERR_CONNECTION_REFUSED = -102;
const ERR_NAME_NOT_RESOLVED = -105;
const ERR_INTERNET_DISCONNECTED = -106;
const ERR_ADDRESS_UNREACHABLE = -109;
const ERR_CONNECTION_TIMED_OUT = -118;
const ERR_NETWORK_CHANGED = -21;

const HTTP_INDISPONIVEL = new Set([404, 500, 502, 503, 504]);

export function tipoDeFalhaDeRede(codigo: number): TipoDeFalhaDeRede {
  if (codigo === ERR_ABORTED || codigo >= 0) return 'ignorada';
  if (codigo === ERR_INTERNET_DISCONNECTED || codigo === ERR_NETWORK_CHANGED) return 'sem-internet';
  if (
    codigo === ERR_CONNECTION_REFUSED
    || codigo === ERR_CONNECTION_RESET
    || codigo === ERR_CONNECTION_TIMED_OUT
    || codigo === ERR_ADDRESS_UNREACHABLE
    || codigo === ERR_TIMED_OUT
  ) {
    return 'sem-resposta';
  }
  if (codigo === ERR_NAME_NOT_RESOLVED) return 'inalcancavel';
  return 'inalcancavel';
}

export function tipoDeFalhaHttp(status: number): TipoDeFalhaHttp {
  return HTTP_INDISPONIVEL.has(status) ? 'http' : 'ignorada';
}

export function ehPaginaDeErroDeCarga(url: string): boolean {
  return url.startsWith('data:text/html');
}

interface OpcoesDaPagina {
  tema: 'claro' | 'escuro';
  tipo: TipoDeFalhaDeCarga;
  nomeDaBase: string;
  urlDaBase: string;
  statusHttp?: number;
  /** Só recarrega a tela (preview HTML); no app navega para a base. */
  preview?: boolean;
}

interface TextosDaCausa {
  titulo: string;
  texto: string;
  icone: 'wifi' | 'servidor' | 'pagina';
}

function escapar(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function textos(opts: OpcoesDaPagina): TextosDaCausa {
  const nome = opts.nomeDaBase.trim() || 'esta base';
  switch (opts.tipo) {
    case 'sem-internet':
      return {
        titulo: 'Sem conexão com a internet',
        texto: 'Verifique a rede deste computador e tente de novo.',
        icone: 'wifi',
      };
    case 'sem-resposta':
      return {
        titulo: `Não foi possível abrir ${nome}`,
        texto: 'A base não respondeu. Confira se ela está no ar.',
        icone: 'servidor',
      };
    case 'inalcancavel':
      return {
        titulo: `Não foi possível alcançar ${nome}`,
        texto: 'Confira o endereço cadastrado e a conexão com a internet.',
        icone: 'servidor',
      };
    case 'http':
      if (opts.statusHttp === 404) {
        return {
          titulo: `Não encontramos a página de ${nome}`,
          texto: 'Confira o endereço cadastrado da base.',
          icone: 'pagina',
        };
      }
      return {
        titulo: `${nome} está temporariamente indisponível`,
        texto: 'Tente de novo em instantes.',
        icone: 'servidor',
      };
  }
}

const CORES = {
  escuro: {
    fundo: '#101922',
    cartao: '#192733',
    texto: '#eff5f8',
    texto2: '#b1c0ce',
    botao: '#73d681',
    botaoTexto: '#062a14',
    // Tokens do app: aviso / perigo / ciano de ação
    wifi: { traco: '#ffd60a', forte: '#ffe566', fundo: 'rgba(255, 214, 10, 0.14)', anel: 'rgba(255, 214, 10, 0.35)' },
    servidor: { traco: '#ff8a82', forte: '#ff6961', fundo: 'rgba(255, 105, 97, 0.14)', anel: 'rgba(255, 105, 97, 0.35)' },
    pagina: { traco: '#5ec8f0', forte: '#38bdf8', fundo: 'rgba(56, 189, 248, 0.14)', anel: 'rgba(56, 189, 248, 0.35)' },
  },
  claro: {
    fundo: '#eef3f6',
    cartao: '#ffffff',
    texto: '#192b39',
    texto2: '#485d6e',
    botao: '#166b3c',
    botaoTexto: '#ffffff',
    wifi: { traco: '#b25000', forte: '#d97706', fundo: 'rgba(178, 80, 0, 0.1)', anel: 'rgba(178, 80, 0, 0.28)' },
    servidor: { traco: '#d70015', forte: '#ff3b30', fundo: 'rgba(215, 0, 21, 0.08)', anel: 'rgba(215, 0, 21, 0.25)' },
    pagina: { traco: '#0369a1', forte: '#0284c7', fundo: 'rgba(2, 132, 199, 0.1)', anel: 'rgba(2, 132, 199, 0.28)' },
  },
} as const;

function acentoDoIcone(tema: typeof CORES.escuro | typeof CORES.claro, icone: TextosDaCausa['icone']) {
  return tema[icone];
}

function svgDoIcone(tipo: TextosDaCausa['icone'], traco: string, forte: string, fundoIcone: string): string {
  const comum = `class="icone-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${traco}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"`;
  if (tipo === 'wifi') {
    return `<svg ${comum} data-icone="wifi">
      <g class="wifi-arcos">
        <path class="arco arco--1" d="M2.5 9.2a14 14 0 0 1 19 0"/>
        <path class="arco arco--2" d="M5.8 12.4a9 9 0 0 1 12.4 0"/>
        <path class="arco arco--3" d="M9.2 15.5a4.5 4.5 0 0 1 5.6 0"/>
      </g>
      <circle class="wifi-ponto" cx="12" cy="19" r="1.15" fill="${traco}" stroke="none"/>
      <path class="wifi-corte" d="M4 4l16 16" stroke="${forte}" stroke-width="1.85"/>
    </svg>`;
  }
  if (tipo === 'pagina') {
    return `<svg ${comum} data-icone="pagina">
      <g class="pagina-folha">
        <path d="M14.2 3H8a2.5 2.5 0 0 0-2.5 2.5v13A2.5 2.5 0 0 0 8 21h8a2.5 2.5 0 0 0 2.5-2.5V8.2L14.2 3z"/>
        <path d="M14 3v4.8a.7.7 0 0 0 .7.7H19"/>
        <path class="pagina-linhas" d="M9 13h6M9 16.5h4"/>
      </g>
      <g class="pagina-marca" stroke="${forte}" stroke-width="1.7">
        <circle cx="17.2" cy="17.2" r="3.5" fill="${fundoIcone}"/>
        <circle cx="17.2" cy="17.2" r="3.5"/>
        <path d="M17.2 15.5v2M17.2 19.1h.01"/>
      </g>
    </svg>`;
  }
  return `<svg ${comum} data-icone="servidor">
    <g class="servidor-corpo">
      <rect x="3.5" y="4" width="17" height="6.2" rx="1.4"/>
      <rect x="3.5" y="13.8" width="17" height="6.2" rx="1.4"/>
      <circle class="servidor-led-ponto" cx="7" cy="7.1" r="1.1" fill="${forte}" stroke="none"/>
      <circle class="servidor-led-ponto" cx="7" cy="16.9" r="1.1" fill="${forte}" stroke="none"/>
      <path class="servidor-leds" d="M10.5 7.1h6M10.5 16.9h6" stroke="${traco}"/>
    </g>
    <path class="servidor-corte" d="M4 4l16 16" stroke="${forte}" stroke-width="1.85"/>
  </svg>`;
}

/** URL `data:` pronta para `webContents.loadURL`. */
export function paginaDeErroDeCarga(opts: OpcoesDaPagina): string {
  const t = textos(opts);
  const c = CORES[opts.tema];
  const a = acentoDoIcone(c, t.icone);
  const titulo = escapar(t.titulo);
  const texto = escapar(t.texto);
  const destino = escapar(opts.urlDaBase);
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titulo}</title>
<style>
  :root { color-scheme: ${opts.tema === 'claro' ? 'light' : 'dark'}; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; min-height: 100%;
    font-family: Inter, system-ui, sans-serif;
    background: ${c.fundo}; color: ${c.texto};
  }
  main {
    min-height: 100vh; display: flex; align-items: center; justify-content: center;
    padding: 32px 24px;
  }
  .bloco {
    max-width: 420px; text-align: center;
    display: flex; flex-direction: column; align-items: center; gap: 0;
    animation: entrar .55s cubic-bezier(.22, 1, .36, 1) both;
  }
  .icone {
    width: 80px; height: 80px; border-radius: 50%;
    background: ${a.fundo};
    display: grid; place-items: center; margin-bottom: 24px;
    box-shadow: inset 0 0 0 1px ${a.anel};
    animation: icone-entrar .6s cubic-bezier(.22, 1, .36, 1) .05s both;
  }
  .icone-svg { width: 34px; height: 34px; overflow: visible; }
  h1 {
    margin: 0 0 10px; font-size: 22px; font-weight: 600; line-height: 1.3;
    letter-spacing: -0.02em;
    animation: entrar .55s cubic-bezier(.22, 1, .36, 1) .08s both;
  }
  p {
    margin: 0 0 28px; font-size: 14px; line-height: 1.5; color: ${c.texto2};
    animation: entrar .55s cubic-bezier(.22, 1, .36, 1) .14s both;
  }
  a.botao {
    position: relative;
    display: inline-flex; align-items: center; justify-content: center;
    min-height: 36px; padding: 0 18px; border-radius: 10px;
    background: ${c.botao}; color: ${c.botaoTexto};
    font-size: 14px; font-weight: 500; text-decoration: none;
    transition: transform .18s cubic-bezier(.22, 1, .36, 1), filter .18s ease;
    animation: entrar .55s cubic-bezier(.22, 1, .36, 1) .2s both;
  }
  a.botao:hover { filter: brightness(1.06); transform: translateY(-1px); }
  a.botao:active { transform: translateY(0); filter: brightness(.98); }
  a.botao:focus-visible { outline: 2px solid ${c.botao}; outline-offset: 3px; }
  a.botao--carregando { pointer-events: none; filter: none; transform: none; }
  a.botao--carregando:hover { filter: none; transform: none; }
  .botao__rotulo { display: inline-block; }
  a.botao--carregando .botao__rotulo { visibility: hidden; }
  .botao__spinner {
    position: absolute; inset: 0; display: none; place-items: center;
  }
  a.botao--carregando .botao__spinner { display: grid; }
  .botao__spinner::before {
    content: '';
    width: 16px; height: 16px; border-radius: 50%;
    border: 2px solid ${opts.tema === 'escuro' ? 'rgba(6, 42, 20, 0.25)' : 'rgba(255, 255, 255, 0.35)'};
    border-top-color: ${c.botaoTexto};
    animation: girar .7s linear infinite;
  }
  @keyframes girar { to { transform: rotate(360deg); } }

  @keyframes entrar {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
  @keyframes icone-entrar {
    from { opacity: 0; transform: scale(.88); }
    to { opacity: 1; transform: scale(1); }
  }
  @keyframes arco-pulso {
    0%, 100% { opacity: .28; }
    40% { opacity: 1; }
  }
  @keyframes corte-suave {
    0%, 100% { opacity: .85; }
    50% { opacity: 1; }
  }
  @keyframes led-pisca {
    0%, 100% { opacity: .35; }
    50% { opacity: 1; }
  }
  @keyframes folha-flutua {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-2px); }
  }
  @keyframes marca-pulso {
    0%, 100% { opacity: .55; transform: scale(1); }
    50% { opacity: 1; transform: scale(1.04); }
  }

  .icone-svg[data-icone="wifi"] .arco--1 { animation: arco-pulso 2.4s ease-in-out infinite; }
  .icone-svg[data-icone="wifi"] .arco--2 { animation: arco-pulso 2.4s ease-in-out .2s infinite; }
  .icone-svg[data-icone="wifi"] .arco--3 { animation: arco-pulso 2.4s ease-in-out .4s infinite; }
  .icone-svg[data-icone="wifi"] .wifi-corte { animation: corte-suave 2.4s ease-in-out infinite; }

  .icone-svg[data-icone="servidor"] .servidor-leds { animation: led-pisca 1.8s ease-in-out infinite; }
  .icone-svg[data-icone="servidor"] .servidor-led-ponto { animation: led-pisca 1.8s ease-in-out infinite; }
  .icone-svg[data-icone="servidor"] .servidor-corte { animation: corte-suave 2.2s ease-in-out infinite; }

  .icone-svg[data-icone="pagina"] .pagina-folha { transform-origin: 12px 12px; animation: folha-flutua 3s ease-in-out infinite; }
  .icone-svg[data-icone="pagina"] .pagina-marca { transform-origin: 17.2px 17.2px; animation: marca-pulso 2.2s ease-in-out infinite; }

  @media (prefers-reduced-motion: reduce) {
    .bloco, .icone, h1, p, a.botao,
    .icone-svg[data-icone="wifi"] .arco--1,
    .icone-svg[data-icone="wifi"] .arco--2,
    .icone-svg[data-icone="wifi"] .arco--3,
    .icone-svg[data-icone="wifi"] .wifi-corte,
    .icone-svg[data-icone="servidor"] .servidor-leds,
    .icone-svg[data-icone="servidor"] .servidor-led-ponto,
    .icone-svg[data-icone="servidor"] .servidor-corte,
    .icone-svg[data-icone="pagina"] .pagina-folha,
    .icone-svg[data-icone="pagina"] .pagina-marca {
      animation: none !important;
    }
    a.botao { transition: none; }
    a.botao:hover { transform: none; }
    .botao__spinner::before { animation: none; border-top-color: ${c.botaoTexto}; opacity: .7; }
  }
</style>
</head>
<body>
<main>
  <div class="bloco">
    <div class="icone" aria-hidden="true">${svgDoIcone(t.icone, a.traco, a.forte, a.fundo)}</div>
    <h1>${titulo}</h1>
    <p>${texto}</p>
    <a class="botao" id="retry" href="${opts.preview ? '#' : destino}"${opts.preview ? ' role="button"' : ''}>
      <span class="botao__rotulo">Tentar novamente</span>
      <span class="botao__spinner" aria-hidden="true"></span>
    </a>
  </div>
</main>
${opts.preview ? '<p style="position:fixed;left:12px;bottom:12px;margin:0;font:12px/1.3 Inter,system-ui,sans-serif;color:#94a7b7;opacity:.9">Preview — o botão só recarrega esta tela</p>' : ''}
<script>
(function () {
  var a = document.getElementById('retry');
  if (!a) return;
  var preview = ${opts.preview ? 'true' : 'false'};
  a.addEventListener('click', function (e) {
    if (a.classList.contains('botao--carregando')) { e.preventDefault(); return; }
    a.classList.add('botao--carregando');
    a.setAttribute('aria-busy', 'true');
    if (preview) {
      e.preventDefault();
      setTimeout(function () { location.reload(); }, 700);
    }
  });
})();
</script>
</body>
</html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}
