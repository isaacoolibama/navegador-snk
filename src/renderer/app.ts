import { ligarBarra } from './barra.ts';
import { ligarConfirmacaoDeSenha } from './confirmacao.ts';
import { ligarConfiguracao } from './configuracao/modal.ts';
import { ligarWebConnection } from './configuracao/webconnection.ts';
import { ligarAtualizacao } from './configuracao/atualizacao.ts';
import { ligarFaixa } from './faixa.ts';
import { atualizarInicio } from './inicio.ts';

const aplicarTema = (tema: 'claro' | 'escuro') => {
  document.documentElement.dataset.tema = tema;
};
window.navegador.aoMudarTemaResolvido(aplicarTema);
void window.navegador.temaResolvido().then(aplicarTema);

ligarBarra();
ligarConfiguracao();
ligarFaixa();
ligarConfirmacaoDeSenha();
ligarWebConnection();
ligarAtualizacao();
window.navegador.aoMudarBases(() => void atualizarInicio());
void atualizarInicio();
