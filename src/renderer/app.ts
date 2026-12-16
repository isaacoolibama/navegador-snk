import type { EstiloDaGuiaAtiva } from '../main/dados/modelo.ts';
import { ligarBarra } from './barra.ts';
import { ligarConfirmacaoDeSenha } from './confirmacao.ts';
import { ligarConfiguracao } from './configuracao/modal.ts';
import { ligarWebConnection } from './configuracao/webconnection.ts';
import { ligarAtualizacao } from './configuracao/atualizacao.ts';
import { ligarFaixa } from './faixa.ts';
import { atualizarInicio } from './inicio.ts';
import { ligarMenuBarra } from './menuBarra.ts';

function aplicarTema(tema: 'claro' | 'escuro'): void {
  document.documentElement.dataset.tema = tema;
}
window.navegador.aoMudarTemaResolvido(aplicarTema);
void window.navegador.temaResolvido().then(aplicarTema);

function aplicarEstiloDaGuia(estilo: EstiloDaGuiaAtiva): void {
  document.documentElement.dataset.estiloGuia = estilo;
}
window.navegador.aoMudarEstiloDaGuiaAtiva(aplicarEstiloDaGuia);
void window.navegador.estiloDaGuiaAtiva().then(aplicarEstiloDaGuia);

ligarBarra();
ligarMenuBarra();
ligarConfiguracao();
ligarFaixa();
ligarConfirmacaoDeSenha();
ligarWebConnection();
ligarAtualizacao();
window.navegador.aoMudarBases(() => void atualizarInicio());
void atualizarInicio();
