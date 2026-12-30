# Changelog

> **Classificação:** Público · **Situação do conteúdo:** Vigente
> **Documentação:** 1.0.0 · **Software:** 1.3.0 · **Atualizado:** 2026-12-17
> **Fonte única de:** o histórico público (GitHub Releases). No app, o modal e a aba Versões
> usam `src/renderer/dados/novidades.ts`.

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões
seguem [SemVer](https://semver.org/lang/pt-BR/).

## [Unreleased]

## [1.3.4] - 2026-12-30

- Electron atualizado para a versão 45.8.3, com Chromium 156.0.8078.159.

## [1.3.3] - 2026-12-21

### Correções

- A Central de Ajuda abre a janela de login do Sankhya Pass ou do Sankhya ID no próprio
  aplicativo. Antes o Om recebia a janela bloqueada e o acesso não seguia.

## [1.3.2] - 2026-12-18

- Electron atualizado para a versão 45.8.2, com Chromium 156.0.8078.159.

## [1.3.1] - 2026-12-17

- Electron atualizado para a versão 45.8.1, com Chromium 156.0.8078.157.

## [1.3.0] - 2026-12-17

### Adições

- Quando a base não abre, a guia mostra uma tela clara (sem internet, base fora ou endereço
  indisponível) com botão para tentar de novo, em vez de ficar em branco.

## [1.2.0] - 2026-12-16

### Adições

- Guias com o nome da base em cima e a pill do usuário embaixo, para nomes longos caberem melhor na barra.
- Em Configurações › Aparência, a seção Guia ativa deixa escolher como a guia em uso se destaca: fundo e borda, linha embaixo, faixa à esquerda, fundo na cor ou ponto (padrão).
- Janela unificada: guias e botões min/max/fechar ficam na mesma faixa, sem a barra de título extra do sistema. No Linux os botões da janela são desenhados na barra (maiores); no Windows seguem o sistema.
- Quando as guias não cabem na barra, mantêm largura fixa e o excedente vai para uma lista suspensa (a guia ativa permanece na faixa).
- Ações da barra (Configurações, Web Connection, limpar dados, nova janela e versão) ficam num menu único; na faixa sobram o menu e os botões da janela.
- Modal de novidades e aba Versões com cartões (ícone, título e texto). Na versão em uso, o selo Em uso aparece em destaque.

### Alterações

- Acabamento das guias (borda e traços da marcação) fica dentro do limite da aba, sem vazar embaixo.

## [1.1.1] - 2026-12-14

- A aba mostra o nome do usuário autenticado no Sankhya mesmo quando a senha não é salva.
- O botão Nova janela e o atalho Ctrl+N abrem outra janela com guias próprias e acesso às mesmas bases cadastradas.
- O aviso de atualização mostra o que mudou na versão. As novidades também aparecem na primeira abertura após atualizar e nas notas da release no GitHub.
- A aba Versões, nas Configurações, reúne o histórico e as mudanças de cada versão, mesmo sem internet.

## [1.0.0] - 2026-12-11

Primeira versão estável. Publicada também para validar a atualização automática a partir da
0.1.0 instalada.

### Alterações

- Rotinas do GitHub (testes, publicação e Electron novo) com `actions/checkout@v7` e
  `actions/setup-node@v7`, que rodam no Node 24; as versões anteriores usavam o Node 20,
  descontinuado pelo GitHub.
- Testes de tela leem a versão do app do `package.json`.

## [0.1.0] - 2026-12-11

Primeira versão pública do Navegador SNK.

### Adições

- Início com as bases em cartões ou em lista (nome, endereço, cor ou logo, borda opcional
  na cor da base). Um clique no usuário abre a base autenticada; "Entrar com outro usuário",
  no rodapé do cartão, abre uma guia nova sem login automático.
- Guias por perfil (base + usuário), cada uma com sessão própria e o nome do usuário. A guia
  ativa fica em relevo, e a borda das bases com destaque é fina.
- Sigla do ícone da base: automática pelas iniciais do nome ou escrita à mão, até 3 letras ou
  números.
- Usuários da base em tabela, com a coluna Login automático (marcar pede a senha; desmarcar
  apaga a senha salva).
- "Limpar credenciais" na configuração da base apaga senhas e sessões do computador. Excluir
  a base também apaga as sessões dela, e excluir um usuário apaga a sessão dele.
- Acesso expirado no Sankhya ("Usuário expirou."): o app apaga o usuário salvo e a sessão, e
  o próximo login é manual.
- Tela de carregamento ao limpar e reabrir uma base, sem voltar ao Início.
- Confirmações de salvar senha e de reiniciar aparecem sobre a tela da base.
- Login automático com a senha cifrada pelo cofre do sistema. Senha recusada não é repetida
  e gera aviso com atalho para a configuração. Sem senha salva, o app oferece salvar a que a
  pessoa digitar. Sair da conta deixa a guia no login manual.
- Botão e atalhos para limpar os dados da guia ativa e reabrir a base.
- Reabertura da última base e cadastro do perfil depois do primeiro login manual.
- Configuração em modal:
  - bases e usuários, com exclusão confirmada;
  - Aparência, com cartões de tema (automático, claro e escuro);
  - Web Connection;
  - Atualização;
  - Sobre, com desenvolvedor, contato, tecnologias e versões, uso gratuito e licença.
- Sankhya Web Connection gerenciado:
  - usa o que já estiver no ar, inclusive o iniciado com a sessão do sistema, sem abrir um
    segundo;
  - inicia a instalação existente ou a de uma pasta escolhida;
  - baixa e instala a versão oficial;
  - mostra a situação na barra e numa caixa aberta pelo ícone, sem passar pela
    Configuração, com o instalador oficial e a central de downloads da Sankhya.
- Atualização automática pelo GitHub Releases. A versão fica no topo, com o andamento do
  download; o clique abre uma caixa que procura versão nova e mostra o resultado. Ao terminar, o app pergunta se pode reiniciar, e a instalação é silenciosa.
  Recusando, a versão nova entra no próximo início.
- Configuração, perguntas e caixas da barra abrem e fecham sem mostrar a tela inicial por um
  instante, com entrada suave.
- Notificação do sistema quando a versão nova fica pronta com o app em segundo plano; o
  clique reinicia e conclui a atualização.
- Instalador do Windows (NSIS) em português, com a marca, a página de licença, atalhos na
  área de trabalho e no menu Iniciar e instalação sem administrador. A desinstalação apaga
  bases, senhas e sessões; a atualização as mantém.
- Instalador do Linux em um comando (`scripts/instalar-linux.sh`):
  - instala as bibliotecas que faltam e confere o SHA-512 da AppImage;
  - abre sem FUSE quando preciso;
  - libera o AppArmor do Ubuntu;
  - garante um cofre de senhas e cria o atalho no menu.
- Linux: o app registra atalho e ícone em `~/.local/share` para a barra de título e o menu
  mostrarem o ícone.
- Moldura da janela no padrão de cada sistema e tema automático, claro ou escuro.
- Rotina diária que publica versão nova quando sai Electron (Chromium) novo.
- Cadastro em `bases.json` com gravação atômica. Um arquivo corrompido é guardado à parte em
  vez de sobrescrito, e o log em arquivo não registra senhas.
