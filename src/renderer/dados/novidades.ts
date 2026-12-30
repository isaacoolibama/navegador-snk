/** Novidades exibidas no app (modal e aba Versões). O CHANGELOG.md segue só para o GitHub. */

export type IconeDaNovidade =
  | 'aparencia'
  | 'janela'
  | 'overflow'
  | 'menu'
  | 'nova-janela'
  | 'guia'
  | 'webconnection'
  | 'atualizacao'
  | 'configuracao'
  | 'padrao';

export type ItemDeNovidade = {
  icone: IconeDaNovidade;
  titulo: string;
  texto: string;
};

export type SecaoDeNovidade = {
  titulo: string;
  itens: ItemDeNovidade[];
};

export type VersaoComNovidades = {
  versao: string;
  data: string | null;
  resumo?: string;
  secoes: SecaoDeNovidade[];
};

export const NOVIDADES: readonly VersaoComNovidades[] = [
  {
    versao: '1.3.4',
    data: '2026-12-30',
    secoes: [
      {
        titulo: 'Alterações',
        itens: [
          {
            icone: 'atualizacao',
            titulo: 'Motor do navegador',
            texto: 'Atualizado para a versão 45.8.3, com Chromium 156.0.8078.159.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.3.3',
    data: '2026-12-21',
    secoes: [
      {
        titulo: 'Correções',
        itens: [
          {
            icone: 'guia',
            titulo: 'Central de Ajuda',
            texto: 'O login do Sankhya Pass ou do Sankhya ID abre no próprio aplicativo, sem pedir para liberar pop-up.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.3.2',
    data: '2026-12-18',
    secoes: [
      {
        titulo: 'Alterações',
        itens: [
          {
            icone: 'atualizacao',
            titulo: 'Motor do navegador',
            texto: 'Atualizado para a versão 45.8.2, com Chromium 156.0.8078.159.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.3.1',
    data: '2026-12-17',
    secoes: [
      {
        titulo: 'Alterações',
        itens: [
          {
            icone: 'atualizacao',
            titulo: 'Motor do navegador',
            texto: 'Atualizado para a versão 45.8.1, com Chromium 156.0.8078.157.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.3.0',
    data: '2026-12-17',
    secoes: [
      {
        titulo: 'Adições',
        itens: [
          {
            icone: 'guia',
            titulo: 'Base fora do ar',
            texto: 'Se a base não abrir, a guia explica se falta internet, se a base não respondeu ou se o endereço falhou, com botão para tentar de novo.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.2.0',
    data: '2026-12-16',
    secoes: [
      {
        titulo: 'Adições',
        itens: [
          {
            icone: 'guia',
            titulo: 'Guias mais claras',
            texto: 'Nome da base em cima e usuário embaixo, para nomes longos caberem melhor na barra.',
          },
          {
            icone: 'aparencia',
            titulo: 'Destaque da guia ativa',
            texto: 'Em Configurações, na seção Aparência, escolha fundo e borda, linha embaixo, faixa à esquerda, fundo na cor ou ponto.',
          },
          {
            icone: 'janela',
            titulo: 'Janela unificada',
            texto: 'Guias e botões min/max/fechar na mesma faixa, sem a barra de título extra. No Linux os botões são maiores; no Windows seguem o sistema.',
          },
          {
            icone: 'overflow',
            titulo: 'Mais guias',
            texto: 'Quando não cabem na barra, mantêm largura fixa e o excedente vai para uma lista (a guia ativa permanece na faixa).',
          },
          {
            icone: 'menu',
            titulo: 'Menu da barra',
            texto: 'Configurações, Web Connection, limpar dados, nova janela e versão ficam num menu só; na faixa sobram o menu e os botões da janela.',
          },
        ],
      },
      {
        titulo: 'Alterações',
        itens: [
          {
            icone: 'guia',
            titulo: 'Acabamento das guias',
            texto: 'Borda e marcação ficam dentro do limite da aba, sem vazar embaixo.',
          },
          {
            icone: 'atualizacao',
            titulo: 'Novidades e Versões',
            texto: 'O aviso do que mudou e a aba Versões mostram cartões com ícone e título. A versão instalada leva o selo Em uso.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.1.1',
    data: '2026-12-14',
    secoes: [
      {
        titulo: 'Adições',
        itens: [
          {
            icone: 'guia',
            titulo: 'Usuário na aba',
            texto: 'A aba mostra o nome do usuário autenticado no Sankhya mesmo quando a senha não é salva.',
          },
          {
            icone: 'nova-janela',
            titulo: 'Nova janela',
            texto: 'O botão e o atalho Ctrl+N abrem outra janela com guias próprias e as mesmas bases cadastradas.',
          },
          {
            icone: 'atualizacao',
            titulo: 'O que mudou na atualização',
            texto: 'O aviso de atualização mostra as novidades. Elas também aparecem na primeira abertura após atualizar.',
          },
          {
            icone: 'configuracao',
            titulo: 'Aba Versões',
            texto: 'Em Configurações, o histórico e as mudanças de cada versão ficam disponíveis mesmo sem internet.',
          },
        ],
      },
    ],
  },
  {
    versao: '1.0.0',
    data: '2026-12-11',
    resumo: 'Primeira versão estável, também para validar a atualização automática a partir da 0.1.0.',
    secoes: [
      {
        titulo: 'Alterações',
        itens: [
          {
            icone: 'atualizacao',
            titulo: 'Rotinas do GitHub',
            texto: 'Publicação e testes passam a rodar no Node 24, alinhados às ações atuais do GitHub.',
          },
          {
            icone: 'padrao',
            titulo: 'Testes de tela',
            texto: 'Os testes leem a versão do aplicativo no package.json.',
          },
        ],
      },
    ],
  },
  {
    versao: '0.1.0',
    data: '2026-12-11',
    resumo: 'Primeira versão pública do Navegador SNK.',
    secoes: [
      {
        titulo: 'Adições',
        itens: [
          {
            icone: 'guia',
            titulo: 'Bases e guias',
            texto: 'Cartões ou lista no Início, guias por base e usuário com sessão própria, e login automático com a senha no cofre do sistema.',
          },
          {
            icone: 'webconnection',
            titulo: 'Web Connection',
            texto: 'Detecta, inicia, instala e acompanha o Sankhya Web Connection pela barra, sem abrir um segundo processo.',
          },
          {
            icone: 'atualizacao',
            titulo: 'Atualização automática',
            texto: 'Busca no GitHub Releases, mostra o andamento e pergunta se pode reiniciar quando a versão estiver pronta.',
          },
          {
            icone: 'configuracao',
            titulo: 'Configurações e instaladores',
            texto: 'Modal de configuração, instalador Windows em português e instalador Linux em um comando.',
          },
        ],
      },
    ],
  },
];

export function novidadesPorVersao(versao: string): VersaoComNovidades | undefined {
  return NOVIDADES.find((entrada) => entrada.versao === versao);
}
