import { TEXTOS } from '../textos.ts';
import { NOVIDADES } from '../dados/novidades.ts';
import { htmlDasNovidades } from '../notasDeVersao.ts';
import { el } from '../utilidades.ts';

const T = TEXTOS.configuracao;
const formatarData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });

export async function painelVersoes(): Promise<HTMLElement> {
  const painel = el('div', 'painel historico-versoes');
  const instalada = await window.navegador.versaoDoApp();
  for (const entrada of NOVIDADES) {
    const versaoAtual = entrada.versao === instalada;
    const bloco = el('details', 'historico-versoes__entrada');
    bloco.open = versaoAtual;
    const resumo = el('summary', 'historico-versoes__resumo');
    resumo.append(el('strong', '', T.rotuloVersao(entrada.versao)));
    if (versaoAtual) {
      const selo = el('span', 'selo historico-versoes__instalada', T.versaoEmUso);
      selo.dataset.cor = 'verde';
      resumo.append(selo);
    }
    if (entrada.data) {
      const dataEl = el('time', 'historico-versoes__data', formatarData.format(new Date(entrada.data)));
      dataEl.dateTime = entrada.data;
      resumo.append(dataEl);
    }
    const conteudo = el('div', 'historico-versoes__notas');
    conteudo.append(htmlDasNovidades(entrada));
    bloco.append(resumo, conteudo);
    painel.append(bloco);
  }
  return painel;
}
