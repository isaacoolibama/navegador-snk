# Changelog

> **Classificação:** Público · **Situação do conteúdo:** Vigente
> **Documentação:** 0.1.0 · **Software:** 0.1.0 · **Atualizado:** 2026-12-11
> **Fonte única de:** o histórico de versões

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/); versões
seguem [SemVer](https://semver.org/lang/pt-BR/).

## [Unreleased]

Primeira versão pública do Navegador SNK.

### Added

- Início com um cartão por base (nome, endereço, cor ou logo, borda opcional na cor da base).
  Um clique no usuário abre a base autenticada; o botão de entrada abre uma guia nova sem
  login automático.
- Guias por perfil (base + usuário), cada uma com sessão própria. A guia ativa fica em
  relevo, e a borda das bases com destaque é fina.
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
  - mostra a situação na barra e no painel, com o instalador oficial e a central de
    downloads da Sankhya.
- Atualização automática pelo GitHub Releases. A versão fica no topo, com o andamento do
  download. Ao terminar, o app pergunta se pode reiniciar, e a instalação é silenciosa.
  Recusando, a versão nova entra no próximo início.
- Instalador do Windows (NSIS) em português, com a marca, a página de licença, atalhos na
  área de trabalho e no menu Iniciar e instalação sem administrador.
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
