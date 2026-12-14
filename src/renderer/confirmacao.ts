import { TEXTOS } from './textos.ts';
import { mostrarAviso } from './faixa.ts';
import { fotoDaGuia, quadroPintado } from './fundoDaGuia.ts';
import { botao, el, novoId } from './utilidades.ts';

export interface PedidoDeConfirmacao {
  titulo: string;
  texto?: string;
  detalhes?: HTMLElement;
  botao: string;
  cancelar?: string | false;
  perigo?: boolean;
  focarCancelar?: boolean;
}

/** Confirmação no padrão do macOS: título em pergunta, consequência e dois botões. Esc cancela. */
export function confirmar(o: PedidoDeConfirmacao): Promise<boolean> {
  return new Promise((resolver) => {
    const anterior = document.activeElement as HTMLElement | null;
    const camada = el('div', 'confirmacao');
    const caixa = el('div', 'confirmacao__caixa');
    const idTitulo = novoId('confirmacao-titulo');
    const idTexto = novoId('confirmacao-texto');
    caixa.setAttribute('role', 'alertdialog');
    caixa.setAttribute('aria-modal', 'true');
    caixa.setAttribute('aria-labelledby', idTitulo);

    const titulo = el('h2', 'confirmacao__titulo', o.titulo);
    titulo.id = idTitulo;
    const fim = (sim: boolean) => {
      camada.remove();
      anterior?.focus();
      resolver(sim);
    };
    const nao = o.cancelar === false ? null : botao(o.cancelar ?? TEXTOS.configuracao.cancelar, 'botao', () => fim(false));
    const ok = botao(o.botao, 'botao ' + (o.perigo ? 'botao--perigo-cheio' : 'botao--principal'), () => fim(true));
    const acoes = el('div', 'confirmacao__acoes');
    if (nao) acoes.append(nao);
    acoes.append(ok);
    caixa.append(titulo);
    if (o.texto) {
      const descricao = el('p', 'confirmacao__texto', o.texto);
      descricao.id = idTexto;
      caixa.setAttribute('aria-describedby', idTexto);
      caixa.append(descricao);
    }
    if (o.detalhes) caixa.append(o.detalhes);
    caixa.append(acoes);
    camada.append(caixa);
    camada.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        fim(false);
      }
    });
    document.body.append(camada);
    ((o.perigo || o.focarCancelar ? nao : null) ?? ok).focus();
  });
}

/**
 * Pergunta com a guia da base ao fundo: a guia sai de cena enquanto a pergunta está aberta e a
 * captura dela ocupa o mesmo lugar, para a pessoa continuar vendo a tela do Sankhya.
 */
export async function confirmarSobreAGuia(o: PedidoDeConfirmacao): Promise<boolean> {
  const fundo = await fotoDaGuia('confirmacao__fundo');
  if (fundo) {
    document.body.append(fundo);
    await quadroPintado();
  }
  await window.navegador.confirmacaoAberta(true);
  try {
    return await confirmar(o);
  } finally {
    await window.navegador.confirmacaoAberta(false);
    if (fundo) {
      await quadroPintado();
      fundo.remove();
    }
  }
}

export function ligarConfirmacaoDeSenha(): void {
  const t = TEXTOS.login;
  let fila = Promise.resolve();
  window.navegador.aoPerguntarSenha((pedido) => {
    fila = fila.then(async () => {
      const salvar = await confirmarSobreAGuia({ titulo: t.salvarTitulo, texto: pedido.texto, botao: t.salvar, cancelar: t.agoraNao, focarCancelar: true });
      await window.navegador.responderSenha(pedido.id, salvar);
    }).catch((erro: unknown) => {
      console.error(erro);
      mostrarAviso({ tipo: 'erro', texto: t.falhaConfirmacao });
    });
  });
}
