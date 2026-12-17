<p align="center">
  <img src="assets/icone-navegador-snk.svg" width="96" height="96" alt="Ícone do Navegador SNK">
</p>

<h1 align="center">Navegador SNK</h1>

<p align="center">
  <strong>Suas bases Sankhya em um só lugar.</strong> By AgitCode.<br>
  <a href="#linux">Instalar no Linux</a> ·
  <a href="#windows">Instalar no Windows</a> ·
  <a href="https://github.com/isaacoolibama/navegador-snk/releases/latest">Última versão</a>
</p>

> **Classificação:** Público · **Situação do conteúdo:** Vigente
> **Documentação:** 1.0.0 · **Software:** 1.3.0 · **Atualizado:** 2026-12-17
> **Fonte única de:** o que é o Navegador SNK, como instalar e como desenvolver

O Navegador SNK é um aplicativo para Windows e Linux que reúne as bases Sankhya que você
acessa, cada uma em sua guia, com login automático e o Sankhya Web Connection sempre no ar.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/inicio-dark.png">
  <img src="docs/imagens/inicio-light.png" alt="Tela inicial do Navegador SNK com as bases Produção e Homologação">
</picture>

É gratuito. As bases, os usuários e as senhas cadastrados são de responsabilidade de quem os
cadastra.

## Instalação

### Linux

Abra o terminal, cole o comando abaixo e tecle Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/isaacoolibama/navegador-snk/main/scripts/instalar-linux.sh | bash
```

Pronto: o Navegador SNK abre sozinho e fica no menu de aplicativos.

O comando funciona no Ubuntu, Debian, Mint, Fedora, Arch, Manjaro, openSUSE e derivadas. Ele:

- instala só o que faltar no sistema, pedindo a senha de administrador apenas nesse caso;
- baixa a versão mais recente e confere se o arquivo chegou íntegro (SHA-512);
- garante um cofre de senhas (KWallet ou Chaveiro do GNOME), para o login automático;
- no Ubuntu 23.10 ou mais novo, libera o isolamento do app no AppArmor.

Para remover (apaga também as bases, as senhas e as sessões deste computador):

```bash
curl -fsSL https://raw.githubusercontent.com/isaacoolibama/navegador-snk/main/scripts/instalar-linux.sh | bash -s -- --remover
```

<details>
<summary>Instalar sem o script</summary>

Baixe `navegador-snk-<versão>-x86_64.AppImage` em
[Releases](https://github.com/isaacoolibama/navegador-snk/releases/latest), dê permissão de
execução (`chmod +x navegador-snk-*.AppImage`) e abra. Em distribuições sem FUSE 2, instale o
pacote `libfuse2` (ou `fuse2`, `fuse-libs`, conforme a distribuição).

</details>

### Windows

1. Baixe `navegador-snk-<versão>-x64.exe` em
   [Releases](https://github.com/isaacoolibama/navegador-snk/releases/latest).
2. Abra o arquivo. Se o Windows mostrar "O Windows protegeu o computador", clique em
   **Mais informações** › **Executar assim mesmo** (o instalador ainda não tem assinatura
   de código).
3. Aceite a licença e clique em **Instalar**. Não precisa de administrador.

O instalador cria atalhos na área de trabalho e no menu Iniciar (pasta AgitCode). Para
remover, use **Configurações › Aplicativos › Aplicativos instalados › Navegador SNK**; a
desinstalação apaga também as bases, as senhas e as sessões deste computador. Atualizar não
apaga nada.

### Atualizações

O app procura versão nova ao abrir e a cada 6 horas e baixa em segundo plano. O andamento
aparece no menu da barra; ao terminar, pergunta se pode reiniciar. Recusando, a versão nova
entra no próximo início.

## Recursos

- **Bases em cartões ou em lista.** Cada base tem nome, endereço, cor ou logo próprio. Um
  clique no usuário abre a base já autenticada; "Entrar com outro usuário" abre uma guia nova
  sem login automático. Cada guia mostra o usuário autenticado, mesmo sem salvar a senha.
- **Múltiplas janelas.** No menu da barra ou com `Ctrl+N`, abre outra janela no Início, com
  suas próprias guias e acesso às mesmas bases cadastradas.
- **Barra unificada.** Guias, menu (Configurações, Web Connection, limpar dados, nova janela
  e versão) e botões da janela na mesma faixa. Quando as guias não cabem, o excedente vai
  para uma lista; a guia ativa permanece na barra.
- **Destaque da guia ativa.** Em Configurações › Aparência, escolha fundo e borda, linha
  embaixo, faixa à esquerda, fundo na cor ou ponto.
- **Login automático seguro.** As senhas ficam cifradas pelo cofre do sistema operacional
  (DPAPI no Windows, KWallet ou Chaveiro do GNOME no Linux) e só são entregues à página da
  própria base. Senha recusada não é repetida, para não bloquear o usuário no Sankhya.
- **Sessões isoladas.** Cada perfil (base + usuário) tem cookies e armazenamento próprios.
- **Base fora do ar.** Se a base não abrir, a guia explica se falta internet, se a base não
  respondeu ou se o endereço falhou, com botão para tentar de novo.
- **Pronto para notebooks compartilhados.** "Limpar credenciais" apaga senhas e sessões de
  uma base. Se o Sankhya informar que o usuário expirou, o app apaga o usuário salvo e a
  sessão sozinho, e o próximo colaborador entra com o próprio usuário.
- **Web Connection gerenciado.** O app usa o Web Connection que já estiver rodando, inicia
  uma instalação existente (também numa pasta escolhida por você) ou baixa a versão oficial
  da Sankhya. O painel do Web Connection traz o instalador oficial e a
  [central de downloads da Sankhya](https://downloads.sankhya.com.br/).
- **Sempre atualizado.** O app se atualiza sozinho pelo GitHub Releases; o modal de novidades
  e a aba Versões mostram o que mudou em cartões. Cada versão traz o Chromium mais recente.
- **Tema automático, claro ou escuro.**

<img src="docs/imagens/configuracao-dark.png" alt="Configuração de uma base: nome, endereço, logo, destaque e usuários">

## Tecnologias

TypeScript, Electron (Chromium e Node.js embutidos), esbuild, electron-builder e
electron-updater. Testes com o runner do Node e Playwright. As versões em uso aparecem em
Configurações › Sobre.

## Desenvolvimento

Requer Node 22.18 ou mais novo.

```bash
npm install
npm start          # compila e abre o app
npm test           # testes de unidade
npm run typecheck  # TypeScript estrito
npm run e2e        # testes de tela (Playwright + Electron)
```

Estrutura:

```text
src/
  main/            processo principal: janela, guias, login, cadastro, Web Connection, atualização
  preload/         pontes entre o processo principal e as páginas (interface e guias de base)
  renderer/        interface do app: barra, Início, configuração
  compartilhado/   contrato entre interface e processo principal
tests/             testes de unidade; tests/e2e com os testes de tela
scripts/           build e instalador do Linux
build/             ícones e imagens dos instaladores
docs/TECNICO.md    arquitetura, segurança, testes, publicação e limitações
```

Detalhes técnicos em [`docs/TECNICO.md`](docs/TECNICO.md); histórico em
[`CHANGELOG.md`](CHANGELOG.md).

## Licença e marcas

Código sob a licença GPL-3.0 ou posterior ([`LICENSE`](LICENSE)). As marcas não entram nessa
licença:

- O nome Navegador SNK, o nome e os logotipos AgitCode e o ícone do app são da AgitCode,
  com todos os direitos reservados. Quem distribuir uma versão modificada precisa trocar o
  nome e os ícones.
- Sankhya e Sankhya Web Connection são marcas da Sankhya Gestão de Negócios. O símbolo usado
  no ícone e o ícone do Web Connection só identificam o sistema com que o app trabalha. O
  Navegador SNK é um projeto independente, sem vínculo com a Sankhya.

Componentes de terceiros: fontes Inter e JetBrains Mono (SIL Open Font License 1.1, licenças
em `src/renderer/fontes/`) e ícones no estilo [Lucide](https://lucide.dev) (ISC).

## Desenvolvimento e contato

Desenvolvido por Isaac Oolibama, AgitCode. Contato: <isaacors@gmail.com>.

Falhas de segurança: abra uma *security advisory* privada na aba **Security** do repositório,
sem detalhes em issue pública.
