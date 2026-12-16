import { join } from 'node:path';
import { gravarJsonAtomico, lerJson, ArquivoCorrompidoError } from './gravacao.ts';
import { ehEstiloDaGuiaAtiva, type EstiloDaGuiaAtiva, type Tema } from './modelo.ts';

export interface PosicaoDaJanela {
  x: number;
  y: number;
  largura: number;
  altura: number;
  maximizada: boolean;
}

export interface Preferencias {
  versao: 1;
  ultimaVersaoComNotas?: string;
  tema: Tema;
  /** Destaque visual da guia ativa na barra. */
  estiloDaGuiaAtiva: EstiloDaGuiaAtiva;
  janela?: PosicaoDaJanela;
  ultimoAcesso?: { baseId: string; usuarioId: string | null };
  /** Pasta do Web Connection indicada na configuração. */
  pastaDoWebConnection?: string;
}

const TEMAS: readonly Tema[] = ['sistema', 'claro', 'escuro'];
const PADRAO: Preferencias = { versao: 1, tema: 'sistema', estiloDaGuiaAtiva: 'ponto' };

function estiloDaGuiaOuPadrao(valor: unknown): EstiloDaGuiaAtiva {
  return ehEstiloDaGuiaAtiva(valor) ? valor : PADRAO.estiloDaGuiaAtiva;
}

function ehPosicao(v: unknown): v is PosicaoDaJanela {
  const p = v as PosicaoDaJanela;
  return !!p && [p.x, p.y, p.largura, p.altura].every((n) => Number.isFinite(n)) && typeof p.maximizada === 'boolean';
}

/** Preferências são descartáveis: arquivo ausente, inválido ou corrompido volta ao padrão. */
export async function lerPreferencias(pasta: string): Promise<Preferencias> {
  let bruto: Partial<Preferencias> | null;
  try {
    bruto = await lerJson<Partial<Preferencias>>(join(pasta, 'preferencias.json'));
  } catch (erro) {
    if (erro instanceof ArquivoCorrompidoError) return { ...PADRAO };
    throw erro;
  }
  if (!bruto) return { ...PADRAO };
  const tema = TEMAS.includes(bruto.tema as Tema) ? (bruto.tema as Tema) : 'sistema';
  const estiloDaGuiaAtiva = estiloDaGuiaOuPadrao(bruto.estiloDaGuiaAtiva);
  const prefs: Preferencias = { versao: 1, tema, estiloDaGuiaAtiva };
  if (typeof bruto.ultimaVersaoComNotas === 'string' && bruto.ultimaVersaoComNotas) prefs.ultimaVersaoComNotas = bruto.ultimaVersaoComNotas;
  if (ehPosicao(bruto.janela)) prefs.janela = bruto.janela;
  const acesso = bruto.ultimoAcesso;
  if (acesso && typeof acesso.baseId === 'string' && acesso.baseId &&
      (acesso.usuarioId === null || (typeof acesso.usuarioId === 'string' && acesso.usuarioId))) {
    prefs.ultimoAcesso = { baseId: acesso.baseId, usuarioId: acesso.usuarioId };
  }
  if (typeof bruto.pastaDoWebConnection === 'string' && bruto.pastaDoWebConnection) prefs.pastaDoWebConnection = bruto.pastaDoWebConnection;
  return prefs;
}

export async function gravarPreferencias(pasta: string, p: Preferencias): Promise<void> {
  await gravarJsonAtomico(join(pasta, 'preferencias.json'), p);
}

export function fonteDoTema(tema: Tema): 'system' | 'light' | 'dark' {
  return tema === 'claro' ? 'light' : tema === 'escuro' ? 'dark' : 'system';
}
