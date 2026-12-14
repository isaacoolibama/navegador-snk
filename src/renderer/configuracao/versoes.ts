import { TEXTOS } from '../textos.ts';
import { el } from '../utilidades.ts';

declare const __HISTORICO_DE_VERSOES__: { versao: string; data: string | null; notas: string }[];

const T = TEXTOS.configuracao;
const formatarData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' });

export async function painelVersoes(): Promise<HTMLElement> {
  const painel = el('div', 'painel historico-versoes');
  const instalada = await window.navegador.versaoDoApp();
  for (const { versao, data, notas } of __HISTORICO_DE_VERSOES__) {
    const versaoAtual = versao === instalada;
    const entrada = el('details', 'historico-versoes__entrada');
    entrada.open = versaoAtual;
    const resumo = el('summary', 'historico-versoes__resumo');
    resumo.append(el('strong', '', T.rotuloVersao(versao)));
    if (versaoAtual) resumo.append(el('span', 'historico-versoes__instalada', T.versaoEmUso));
    if (data) {
      const dataEl = el('time', 'historico-versoes__data', formatarData.format(new Date(data)));
      dataEl.dateTime = data;
      resumo.append(dataEl);
    }
    const conteudo = el('div', 'historico-versoes__notas');
    for (const bloco of notas.split(/\n{2,}/)) {
      if (bloco.startsWith('### ')) {
        conteudo.append(el('h3', 'notas-de-versao__titulo', bloco.slice(4)));
      } else if (bloco.startsWith('- ')) {
        const lista = el('ul');
        for (const item of bloco.slice(2).split(/\n- /)) {
          lista.append(el('li', '', item.replace(/\n +(.*)/g, (_trecho, linha: string) => linha.startsWith('- ') ? '\n• ' + linha.slice(2) : ' ' + linha)));
        }
        conteudo.append(lista);
      } else if (bloco) {
        conteudo.append(el('p', '', bloco.replace(/\n/g, ' ')));
      }
    }
    entrada.append(resumo, conteudo);
    painel.append(entrada);
  }
  return painel;
}
