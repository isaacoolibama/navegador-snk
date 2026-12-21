# Navegador SNK — documentação técnica

> **Classificação:** Público · **Situação do conteúdo:** Vigente
> **Documentação:** 1.0.0 · **Software:** 1.3.0 · **Atualizado:** 2026-12-17
> **Fonte única de:** arquitetura, segurança, testes, publicação, interface e limitações

## 1. Decisão de plataforma

Electron, com o Chromium embutido e igual nos dois sistemas. As bases do Sankhya Om precisam
de um navegador moderno e do Web Connection na porta 9096 do computador; o app também precisa
controlar guias, sessões e a tela de login.

| Alternativa | Por que não |
| --- | --- |
| Tauri (webview do sistema) | No Linux usa WebKitGTK, que não alcançou o Web Connection nos testes |
| Lançador para o Chrome ou Edge instalado | Sem guias nem sessões controladas pelo app; o modo app do Brave bloqueou o Web Connection |

Custo aceito: pacotes de cerca de 100 MB e uma versão do app a cada Electron novo (seção 5).

## 2. Arquitetura

| Parte | Arquivo | Papel |
| --- | --- | --- |
| Processo principal | `src/main/main.ts` | Janela, cadastro, guias, login, preferências, Web Connection, atualização |
| Interface do app | `src/renderer/` | Barra, Início, Configuração e faixa de aviso; fala só por `window.navegador` |
| Preload da interface | `src/preload/interface.ts` | Expõe `window.navegador` (contrato em `src/compartilhado/api.ts`) |
| Guia de base | `WebContentsView` por perfil ou acesso sem login | Sessão `persist:perfil-<base>-<usuário>` para perfis; partição em memória para acesso sem login. Ambas com `sandbox` e `contextIsolation`. Falha de carga (sem internet, base sem resposta ou HTTP 404/5xx) mostra tela de erro na própria guia |
| Preload da guia | `src/preload/base.ts` | Preenche o login; não expõe nada à página |

**Dados** em `app.getPath('userData')`: `bases.json` (senhas cifradas pelo `safeStorage`),
`preferencias.json` (tema, marcação da guia ativa, posição da janela, última base, pasta do Web Connection) e
`logos/<id>.png`. Log em `app.getPath('logs')/navegador-snk.log`, sem senhas. Ao iniciar, o
app reabre a última base usada na primeira janela. O botão “Nova janela”, `Ctrl+N` ou
uma segunda execução do aplicativo abre outra janela no Início. Cada janela tem suas
próprias guias. O cadastro, as preferências, as sessões dos perfis cadastrados, o Web
Connection e o atualizador são compartilhados pelo processo principal.

**Guias.** Abrir pelo usuário reaproveita a guia do perfil, se já estiver aberta. A guia
mostra o nome da base e, quando há usuário, a pill com o nome embaixo. A marcação da
guia ativa (fundo, linha, faixa, fundo na cor ou ponto) fica em Configuração › Aparência.
As guias têm largura fixa; as que não cabem na barra abrem numa lista suspensa.
Janela pedida pela guia (`window.open`) da mesma origem, `about:blank` ou do login da
Central de Ajuda abre no app, na sessão da guia. Qualquer outra origem http/https
continua no navegador do sistema. Sem a janela filha, o Om mostra que o navegador
bloqueou o login da ajuda.
As ações da faixa (configuração, Web Connection, limpar dados, nova janela, versão) abrem pelo menu da barra.
No login manual, a guia recebe o nome após a entrada em `/mge/system.jsp`, mesmo sem
cofre ou sem consentimento para salvar a senha. O nome dessa entrada fica na memória da guia. "Entrar com outro usuário" (rodapé do
cartão) cria sempre uma guia nova em sessão temporária, sem login automático. Depois do
primeiro login manual, o app oferece guardar usuário e senha; o perfil só é criado com a
confirmação, mostrada sobre a captura da guia (a `WebContentsView` fica escondida enquanto a
confirmação está aberta). "Limpar dados e recarregar base" (`Ctrl+F5`) apaga cache, cookies e
armazenamento da guia ativa e reabre a base; enquanto isso, a guia fica marcada como
`limpando`, e a interface mostra uma tela de carregamento no lugar do Início.

**Credenciais.** Cada perfil grava a sessão na partição `persist:perfil-<base>-<usuário>`.
"Limpar credenciais" (Configuração › base) fecha as guias da base em todas as janelas, apaga as partições dos
perfis e as senhas salvas, e mantém os usuários. Excluir a base também apaga essas
partições. As duas ações apagam todas as partições `perfil-<base>-*` gravadas no disco, não só
as dos usuários atuais. Excluir um usuário da tabela e salvar fecha as guias dele e apaga a
partição dele. Pensado para notebooks compartilhados: quando um colaborador sai, nada dele
fica na máquina (`tests/e2e/sessoes.spec.ts`).

**Acesso expirado.** Depois do envio automático de usuário ou senha, o preload da guia
observa a página por 15 s. Se aparecer a mensagem "Usuário expirou.", o app apaga o usuário
salvo daquele perfil (com a senha), limpa a sessão como em "Limpar dados e recarregar base"
e mostra um aviso. O próximo login é manual. Só age quando a entrada foi automática com o
usuário salvo da guia; uma entrada manual com outro usuário não apaga nada. A mensagem vem do
relato do usuário; o elemento exato do DOM real não foi mapeado, por isso a busca é pelo
texto, no shadow root do login e no `body`.

**Canais** (`src/main/ipc.ts`, função `tratar`): interface → principal em
`navegador:<nome>`; principal → interface em `navegador:evento:<nome>`. Cada canal só
responde ao quadro principal da janela que enviou o pedido. O preload da guia usa `navegador:base:*` (`src/main/login.ts`),
validando quadro principal, origem e caminho da base antes de liberar a senha.

### Tela de login do Sankhya (mapeada no Om 4.36b223)

| Elemento | Seletor |
| --- | --- |
| Componente de login | `sankhya-login` (shadow DOM aberto, React) |
| Usuário (etapa 1) | `#user` visível |
| Botão de cada etapa | `button[type="submit"]` |
| Senha (etapa 2) | `#password` |
| Mensagem de erro | `.span-display` ou `.Toastify` — **não confirmado** com senha errada real |
| Escolha de usuário | `#modalAccount` (AngularJS) — **não confirmado** |

Os campos são do React: o preload grava pelo setter nativo e dispara `input` e `change`. A
página procura `Electron` no user agent; as guias se apresentam como o Chrome equivalente
(`src/main/regrasDaSessao.ts`).

### Web Connection (`src/main/webconnection/`)

Ordem ao abrir o app:

1. `http://127.0.0.1:9096/.info` respondeu → usa esse Web Connection, mostra a pasta dele e
   não o encerra ao sair.
2. Não respondeu, mas há um processo do Web Connection subindo (por exemplo, o início
   automático do sistema) → espera esse responder e **não** inicia outro: um segundo
   processo na porta abre o aviso "Porta em uso" da Sankhya.
   - Linux: `/proc/<pid>/cmdline` com `snklocalapp.jar`; a pasta vem do jar ou de
     `/proc/<pid>/cwd`.
   - Windows: PowerShell (`Get-CimInstance Win32_Process`) procura `web_connection.exe`,
     `iniciar_web_connection.exe` ou linha de comando com `snklocalapp.jar`. No pacote
     oficial 2.0b725, `iniciar_web_connection.exe` chama o `web_connection.exe` (Launch4j),
     que roda o `javaw.exe` do JRE do pacote com `build\snklocalapp.jar`.
   - Falha na consulta é registrada no log e o app segue para o passo 3.
3. Pasta escolhida em Configuração › Web Connection, depois a instalação do próprio app
   (`<userData>/webconnection`), depois a conhecida (Linux `~/webconnection/contents`;
   Windows `~/Sankhya web/Sankhya_web_connectionx64/executar`). A pasta escolhida é
   validada: no Linux precisa conter o `snklocalapp.jar`; no Windows, o
   `iniciar_web_connection.exe` (aceita a pasta do pacote, a `executar` ou a que contém o
   pacote).
4. Nenhuma instalação → baixa da listagem oficial (HTTPS), confere tamanho e MD5 e instala.
   Linux extrai o `.run` (Makeself) com `--noexec --target`, sem rodar o script da Sankhya,
   e inicia `jre/bin/java -Xms256m -Xmx256m -jar snklocalapp.jar`. No Windows, o app abre o
   instalador oficial com a janela visível e espera terminar. O instalador é um 7-Zip SFX
   (Oleg Scherbakov 1.6): pergunta a pasta, extrai em `%USERPROFILE%\Sankhya web`, roda
   `instalar_web_connection.exe` (`instalar.jar`), que cria um atalho na Inicialização do
   Windows, e mostra "Instalação concluída". Feito isso, o app inicia o Web Connection pelo
   caminho conhecido. Enquanto a instalação está em andamento, o painel não oferece
   Iniciar nem Reinstalar.

Depois de iniciar, espera o `.info` por até 30 s. Só o processo iniciado pelo app é
encerrado ao sair. O painel abre no navegador do sistema o instalador oficial mais recente
para o sistema em uso e a central `https://downloads.sankhya.com.br/`; os endereços ficam no
processo principal e a interface só escolhe qual dos dois abrir.

### Atualização (`src/main/atualizacao.ts`)

`electron-updater` com o GitHub Releases de `isaacoolibama/navegador-snk`, só no app
instalado. Procura ao abrir e a cada 6 h e baixa em segundo plano (`autoDownload`). A
interface mostra no topo, ao lado do botão de recarregar, "Versão X" com um anel de
andamento durante o download (`src/renderer/configuracao/atualizacao.ts`). Pronta a versão,
uma confirmação pergunta se pode reiniciar e apresenta as notas da versão. Clicar na versão
abre uma caixa com o nome e a versão do app, que já procura versão nova (com indicador de
carregamento) e diz se o app está
na versão mais recente, se encontrou uma e está baixando, ou se a versão nova está pronta,
com "Reiniciar agora". Na confirmação de reinício: aceitando, `quitAndInstall(true, true)` instala
em silêncio e reabre o app; recusando, a instalação acontece ao fechar
(`autoInstallOnAppQuit`), e a versão nova entra no próximo início. No Linux, a AppImage é
trocada no mesmo caminho.

O build lê a seção da versão do `CHANGELOG.md` e gera `dist/release-notes.md`. O
`electron-builder` usa esse arquivo no corpo da release do GitHub e nos metadados da
atualização. Para versões automáticas sem seção no changelog, as notas informam a
versão do Electron incluída. Na primeira abertura após atualizar, o app mostra as
novidades estruturadas de `src/renderer/dados/novidades.ts` (título, ícone e texto) e
guarda nas preferências a versão já visualizada. A aba Versões nas Configurações usa a
mesma fonte e pode ser consultada offline. O `CHANGELOG.md` alimenta só o GitHub Releases.

Se a versão fica pronta com a janela fora de foco (minimizada, oculta ou atrás de outra), uma
notificação do sistema avisa "Versão X pronta" e o clique reinicia e instala, como "Reiniciar
agora" (`src/main/avisoDeAtualizacao.ts`). Cada versão é avisada uma vez; com a janela em foco
basta a confirmação do app. No Windows, `app.setAppUserModelId` usa o mesmo `appId` do
instalador (`ID_DO_APP` em `src/compartilhado/marca.ts`, conferido por teste), sem o qual a
notificação sairia sem o nome e o ícone do app.

### Moldura e integração com o sistema

- Windows e Linux: moldura unificada (`src/main/moldura.ts`). No Windows:
  `titleBarStyle: 'hidden'` + `titleBarOverlay`. No Linux: `frame: false` com min/max/fechar
  na barra — assim, ao maximizar, a janela encosta nas bordas sem cantos arredondados.
- Linux: o app grava `~/.local/share/applications/navegador-snk.desktop` e o ícone em
  `~/.local/share/icons/hicolor/256x256/apps/`, para o Wayland achar o ícone da janela
  (`src/main/integracaoLinux.ts`). Os testes não gravam fora da pasta isolada.

## 3. Segurança

| Ameaça | Controle | Onde |
| --- | --- | --- |
| Senha legível em disco | Cifrada pelo `safeStorage`; sem cofre ativo no Linux (`basic_text`), o app não salva senha | `src/main/cofre.ts` |
| Senha em log, erro ou interface | O log remove chaves `senha*`; a interface só sabe se há senha | `src/main/log.ts`, `src/main/dados/modelo.ts` |
| Página da base executar código no computador | Guias com `sandbox`, `contextIsolation`, sem `nodeIntegration`; preload da guia sem API para a página | `src/main/guias.ts` |
| Página de terceiros receber a senha | Só o quadro principal, na mesma origem e dentro do caminho da base | `podePreencherLogin` em `src/main/regrasDaSessao.ts` |
| Bloqueio do usuário por senha recusada repetida | A cifra recusada não é enviada de novo | `src/main/login.ts` |
| Navegação para fora da base | Outra origem abre no navegador do sistema; a janela do app recusa navegação e janelas novas | `src/main/guias.ts`, `src/main/janela.ts` |
| Login da Central de Ajuda | A janela do Sankhya Pass, do Sankhya ID e do SSO (`about:blank`, `*.sankhya.com.br`, `*.zendesk.com`, `*.snk.services`) abre no app, na sessão da guia, para o Om não tratar o `window.open` como pop-up bloqueado | `podeAbrirJanelaFilha` em `src/main/regrasDaSessao.ts`, `src/main/guias.ts` |
| Permissões (câmera, microfone, notificação) | Negadas; só bases cadastradas acessam a rede local (Web Connection), a área de transferência e a tela cheia | `src/main/sessao.ts` |
| Interface carregar código de fora | Content-Security-Policy só com arquivos do app | `src/renderer/index.html` |
| Interface pedir para abrir endereço arbitrário | O principal só abre os dois endereços oficiais fixos | `abrirDownloadOficial` em `src/main/main.ts` |
| Instalador do Web Connection adulterado | HTTPS do endereço oficial; só o nome no padrão oficial e sem caminho; tamanho e MD5 (quando a ETag é MD5) conferidos; arquivo que não confere é apagado | `src/main/webconnection/instalacao.ts` |
| Electron novo publicado sem revisão (`electron-novo.yml`) | Testes completos e `npm audit signatures` antes de publicar; o release recebe só o token padrão. Fica o risco de um Electron adulterado no npm chegar aos usuários sem revisão humana, aceito para manter o Chromium sempre atualizado | `.github/workflows/electron-novo.yml` |
| Comandos com argumentos interpretados | Processos executados sem shell | `src/main/webconnection/processo.ts` |
| Logo fora da pasta do app | Nome do logo só pode ser UUID | `src/main/logos.ts` |
| Atualização falsa | Só do GitHub Releases do projeto, por HTTPS, com SHA-512 conferido | `src/main/atualizacao.ts` |

Rede: o app só acessa as bases cadastradas, o GitHub Releases do projeto e o armazenamento
oficial do Web Connection. Não há telemetria. Fora do escopo: bases em `http://` (a senha
trafega sem cifra) e quem tem acesso à conta do sistema operacional, que abre o cofre dela.

## 4. Testes

| Comando | O que roda |
| --- | --- |
| `npm test` | Unidade, no runner do Node, sem Electron |
| `npm run typecheck` | TypeScript estrito |
| `npm run e2e` | Gera o app e roda os testes de tela com Playwright sobre o Electron |

Os testes de tela usam pasta de dados temporária (`NSNK_DADOS`), cofre falso
(`NSNK_TESTE_COFRE=1`), Web Connection e atualização desligados (`NSNK_SEM_WC=1`,
`NSNK_SEM_ATUALIZACAO=1`) e servidores locais que imitam a base; nenhum teste acessa base
real. No Linux sem tela rodam com `--ozone-platform=headless`; `NSNK_E2E_VISIVEL=1` mostra a
janela (no CI, com `xvfb-run`).

Rodada de 2026-12-11 (Linux, Electron 45.7.0):

| Conjunto | Resultado |
| --- | --- |
| Typecheck | Sem erro |
| Unidade (14 arquivos) | 108 de 108 aprovados |
| Tela (8 arquivos) | 40 de 40 aprovados. Os 3 casos de `tests/e2e/login.spec.ts` que reprovavam procuravam a pergunta antiga de salvar senha; foram ajustados à confirmação atual ("Salvar senha?"). |

Conferências manuais:

| Caso | Resultado |
| --- | --- |
| Login real com perfil sem senha: usuário preenchido, foco na senha | Aprovado (2026-12-10) |
| Web Connection iniciado pelo sistema junto com o app: o app espera e não inicia outro; mostra a pasta do processo | Aprovado (2026-12-11, Linux) |
| Download real do instalador 2.0b725: tamanho e MD5 conferidos | Aprovado (2026-12-10) |
| Telas em 1280, 1440 e 1920 × 720, claro e escuro | Aprovado (2026-12-11) |
| Login real com senha salva e mensagem real de senha recusada | Pendente de validação |
| Detecção, pasta e instalação do Web Connection no Windows | Pendente de validação |
| Atualização real de uma versão publicada para outra | Pendente de validação |
| `instalar-linux.sh` com a AppImage local: instalação, SHA-512 adulterado recusado sem trocar a instalada, `--remover` | Aprovado (2026-12-11, CachyOS) |
| AppImage no modo `APPIMAGE_EXTRACT_AND_RUN=1` abre o app | Aprovado (2026-12-11, CachyOS) |
| Comando do README (`curl … \| bash`) com um servidor local no lugar do GitHub: instalar, abrir, reinstalar por cima e `--remover` sem sobras | Aprovado (2026-12-11, CachyOS) |
| `instalar-linux.sh` em Ubuntu, Debian, Fedora e openSUSE; perfil do AppArmor no Ubuntu 24.04 | Pendente de validação |
| Instalador NSIS: geração no CI e instalação no Windows | Pendente de validação (no Linux, o build para na etapa que exige o Wine) |

## 5. Pacotes e publicação

| Sistema | Pacote | Instalação |
| --- | --- | --- |
| Windows | NSIS `navegador-snk-<versão>-x64.exe` | Assistido, em português, por usuário e sem administrador |
| Linux | AppImage `navegador-snk-<versão>-x86_64.AppImage` | `scripts/instalar-linux.sh` ou permissão de execução e abrir |

Configuração em `electron-builder.yml`, saída em `out/`. Gerar sem publicar:
`npm run build && npx electron-builder --linux AppImage --publish never` (ou `--win nsis`;
no Linux, o NSIS precisa do Wine).

**Instalador do Windows.** Página de licença `build/licenca.txt` (resumo em português e, em seguida, o texto oficial da GPL, igual ao `LICENSE`; a FSF não publica tradução oficial), ícone `build/icon.ico`, imagem
lateral `build/installerSidebar.bmp` (164 × 314, com o ícone, o nome e o logo da AgitCode) e
cabeçalho `build/installerHeader.bmp` (150 × 57), gerados de `build/icon.png` e de
`src/renderer/imagens/agitcode-fundo-escuro.svg`. O instalador exibe o nome "Navegador SNK"
(`productName` do `electron-builder.yml`) e instala em `%LOCALAPPDATA%\Programs\Navegador SNK`;
o executável continua `navegador-snk.exe` (`executableName`), e o `productName` do
`package.json` (`navegador-snk`) define a pasta de dados. O `build/icon.ico` e a
janela usam o ícone inteiro, em todos os tamanhos (decisão de 2026-12-11: o símbolo ampliado
ficava desproporcional na barra de tarefas). Cria atalhos na área de trabalho e no menu Iniciar
(pasta AgitCode) e abre o app no fim; a página final (`customFinishPage` em `build/instalador.nsh`) esconde o assistente antes de abrir o app, para a janela não ficar parada na tela enquanto ele inicia. O editor exibido em Aplicativos instalados vem de
`author` no `package.json` (AgitCode), e o copyright e as marcas vêm do executável. A
desinstalação apaga `%APPDATA%\navegador-snk` (bases, senhas cifradas, sessões, logs e o Web
Connection instalado pelo app) e `%LOCALAPPDATA%\navegador-snk-updater`
(`deleteAppDataOnUninstall` e `build/instalador.nsh`); a atualização não apaga nada. O Web
Connection instalado pelo instalador da Sankhya (`%USERPROFILE%\Sankhya web`) fica.

**Instalador do Linux** (`scripts/instalar-linux.sh`, publicado pelo endereço bruto do
GitHub):

1. Confere as bibliotecas com `ldconfig -p` e instala só as que faltam (apt, dnf, pacman ou
   zypper). São elas: libfuse 2, libsecret, NSS, GTK 3, GBM e ALSA.
2. Baixa `latest-linux.yml` e a AppImage do último release e confere o SHA-512.
3. Grava em `~/.local/bin/navegador-snk.AppImage`. O nome fixo, sem versão, faz o
   `electron-updater` substituir o mesmo arquivo.
4. Testa a montagem (`--appimage-mount`). Sem FUSE, o atalho usa
   `APPIMAGE_EXTRACT_AND_RUN=1`, e o app preserva a variável ao regravar o atalho.
5. Com `kernel.apparmor_restrict_unprivileged_userns=1` (Ubuntu 23.10 ou mais novo), grava o
   perfil `/etc/apparmor.d/navegador-snk` com `userns` só para
   `/tmp/{.mount_navega??????,appimage_extracted_*}/navegador-snk`. Risco que sobra: um
   usuário local pode criar um executável nesse caminho e ganhar o namespace de usuário, o
   mesmo padrão do Fedora e do Arch. A AppImage fica na pasta do usuário, porque a
   atualização a substitui, e por isso não há caminho fixo de dono root para o perfil.
   Com `TMPDIR` diferente de `/tmp`, o perfil não se aplica.
6. Confere o cofre de senhas: o KWallet no KDE ou o `org.freedesktop.secrets` nos demais.
   Na falta, instala o gnome-keyring.
7. Cria o atalho e abre o app.

Opções: `--sem-abrir` e `--remover` (apaga também `~/.config/navegador-snk` e `~/.cache/navegador-snk-updater`). `NSNK_ORIGEM` troca a origem dos arquivos para testes
(ex.: `file://$PWD/out`).

Publicar: `npm version patch` (ou `minor`) e `git push --follow-tags`; o fluxo `release.yml`
roda os testes e publica os pacotes como release (não rascunho), com `latest.yml` e
`latest-linux.yml`. O fluxo `electron-novo.yml` roda todo dia: se saiu Electron estável novo,
atualiza, testa e publica uma versão patch; se os testes falharem, abre uma issue e não
publica.

Identificador do app: `br.com.agitcode.navegadorsnk`. Instalações com o identificador antigo
não recebem esta versão pela atualização automática: é preciso instalar de novo.

## 6. Interface

Tokens em `src/renderer/tokens.css`, componentes em `src/renderer/estilo.css` e todos os
textos em `src/renderer/textos.ts`.

| Token | Escuro | Claro | Uso |
| --- | --- | --- | --- |
| `--fundo` | `#101922` | `#EEF3F6` | Fundo do Início |
| `--barra` | `#15212C` | `#F8FAFB` | Barra de guias |
| `--cartao` | `#192733` | `#FFFFFF` | Cartões e listas |
| `--controle` / `--controle-ativo` | `#243744` / `#354958` | `#E8EFF3` / `#FFFFFF` | Botões, campos, guia ativa |
| `--texto` / `--texto-2` / `--texto-3` | `#EFF5F8` / `#B1C0CE` / `#94A7B7` | `#192B39` / `#485D6E` / `#586D7C` | Principal, secundário, auxiliar |
| `--destaque` | `#73D681` | `#166B3C` | Seleção, ação principal, foco |
| `--perigo` | `#FF6961` | `#D70015` | Excluir, erro |

| Componente | Regra |
| --- | --- |
| Barra de guias | Início à esquerda. A guia ativa fica elevada (fundo `--controle-ativo` e sombra). Base com destaque tem borda fina de 1 px na cor dela. À direita, o ícone oficial do Web Connection (colorido em execução) e a Configuração |
| Barra › guia | Nome da base e, ao lado, o usuário do perfil |
| Barra › Web Connection | O clique abre a caixa do Web Connection, presa ao ícone, com o mesmo conteúdo do painel da Configuração (situação, pasta, ações e downloads oficiais) |
| Caixas da barra | Versão e Web Connection usam `src/renderer/caixaDaBarra.ts`: captura da guia ao fundo, Esc ou clique fora fecham, uma aberta por vez |
| Fundo dos modais | `src/renderer/fundoDaGuia.ts`: a foto da guia entra na página e é pintada antes de a guia sair de cena (`capturarGuia`, depois `modalAberto`/`confirmacaoAberta`); ao fechar, a guia volta antes de a foto sair. Sem essa ordem, a tela inicial, que fica por baixo da guia, aparece por um instante. Véu e caixa entram com fade curto, desligado com `prefers-reduced-motion` |
| Barra › versão | "Versão X" ao lado do botão de recarregar; anel com o andamento do download; clique abre a caixa da versão, que procura atualização e mostra o resultado |
| Início | Banner com o nome e a assinatura "By AgitCode" no canto inferior direito; seletor "Cartões" ou "Lista" (guardado no `localStorage`); sem rodapé |
| Cartão de base | Logo, nome, endereço curto, lápis de edição, um botão por usuário e, no rodapé, "Entrar com outro usuário". Em lista, o mesmo conteúdo numa linha |
| Transição | Indicador e "Limpando os dados e recarregando X…" enquanto uma guia é limpa e reaberta |
| Configuração › base | Linha "Ícone" com imagem, sigla (até 3 letras ou números; vazia usa as iniciais do nome) e cor. Usuários em tabela: Usuário (avatar com a inicial), Senha (pontos e "Alterar"), Login automático (caixa de marcar: marcada = senha salva; marcar pede a senha, desmarcar apaga ao salvar) e Excluir (lixeira). Rodapé com "Excluir base" e "Limpar credenciais", ambos com confirmação |
| Configuração › Aparência | Três cartões com a miniatura da janela (Automático, Claro, Escuro) |
| Configuração › Web Connection | Logo oficial, selo de situação, versão, origem, pasta com "Alterar…", ações e downloads oficiais |
| Configuração › Sobre | Versão, desenvolvimento, contato, tecnologias com versões, uso gratuito e responsabilidade pelos dados, licença e marca |

Telas conferidas em 1280, 1440 e 1920 de largura e 720 de altura, nos dois temas.

## 7. Limitações conhecidas

| Limitação | Efeito | Contorno |
| --- | --- | --- |
| Pacotes sem assinatura de código | Aviso do SmartScreen no Windows | "Mais informações" › "Executar assim mesmo" |
| Sem versão para macOS | Só Windows e Linux | — |
| Linux sem cofre ativo | O app não salva senha | Ativar KWallet ou Chaveiro do GNOME |
| Instalador do Windows e instalador do Linux fora do Arch não executados de verdade | Configuração validada pelo electron-builder e script testado só no CachyOS | Validar no primeiro release antes de divulgar |
| Fluxos do Web Connection no Windows não executados numa máquina Windows | Detecção e caminhos vêm da análise do instalador oficial | Escolher a pasta em Configuração › Web Connection ou instalar pela central da Sankhya |
| Senha recusada e escolha de usuário sem caso real | Seletores lidos da tela, sem recusa real | Atualizar a senha em Configuração |
| "Usuário expirou." sem caso real mapeado | Detecção pelo texto da página, não por seletor conferido | Limpar credenciais em Configuração › base |
| Bases em `http://` | A senha trafega sem cifra | Usar `https://` fora da máquina local |
