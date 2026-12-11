#!/usr/bin/env bash
# Instala ou atualiza o Navegador SNK no Linux com um só comando:
#
#   curl -fsSL https://raw.githubusercontent.com/isaacoolibama/navegador-snk/main/scripts/instalar-linux.sh | bash
#
# O que faz:
#   1. Instala, pelo gerenciador de pacotes da distribuição, só as bibliotecas que faltam
#      (apt, dnf, pacman ou zypper; pede a senha de administrador apenas se faltar algo).
#   2. Baixa a versão mais recente do GitHub e confere o SHA-512 publicado com ela.
#   3. Grava a AppImage em ~/.local/bin/navegador-snk.AppImage, com nome fixo, para que as
#      atualizações automáticas do app substituam o mesmo arquivo.
#   4. Sem FUSE no sistema, usa o modo que extrai a AppImage ao abrir.
#   5. No Ubuntu 23.10 ou mais novo, libera o isolamento do Chromium no AppArmor.
#   6. Garante um cofre de senhas (gnome-keyring ou KWallet), sem o qual o app não guarda senhas.
#   7. Cria o atalho no menu e abre o app.
#
# Opções: --sem-abrir (não abre o app no fim) e --remover (desinstala e apaga as bases, as
# senhas, as sessões e o cache das atualizações).
set -euo pipefail

ORIGEM="${NSNK_ORIGEM:-https://github.com/isaacoolibama/navegador-snk/releases/latest/download}"
PASTA="$HOME/.local/bin"
APP="$PASTA/navegador-snk.AppImage"
ATALHO="$HOME/.local/share/applications/navegador-snk.desktop"
ICONE="$HOME/.local/share/icons/hicolor/256x256/apps/navegador-snk.png"
PERFIL_APPARMOR=/etc/apparmor.d/navegador-snk

ABRIR=1
REMOVER=0
for opcao in "$@"; do
  case "$opcao" in
    --sem-abrir) ABRIR=0 ;;
    --remover) REMOVER=1 ;;
    *) echo "Opção desconhecida: $opcao. Use --sem-abrir ou --remover." >&2; exit 2 ;;
  esac
done

passo() { printf '\n==> %s\n' "$1"; }
aviso() { printf 'Atenção: %s\n' "$1" >&2; }
falhar() { printf 'Não foi possível instalar: %s\n' "$1" >&2; exit 1; }

if [ "$(id -u)" -eq 0 ]; then
  falhar "rode como o seu usuário, sem sudo. A senha de administrador será pedida só se faltar algum pacote."
fi

comoAdministrador() {
  if command -v sudo >/dev/null 2>&1; then sudo "$@"
  elif command -v doas >/dev/null 2>&1; then doas "$@"
  else falhar "instale sudo ou rode como administrador: $*"
  fi
}

if [ "$REMOVER" -eq 1 ]; then
  passo "Removendo o Navegador SNK"
  rm -f "$APP" "$ATALHO" "$ICONE"
  rm -rf "${XDG_CONFIG_HOME:-$HOME/.config}/navegador-snk" "${XDG_CACHE_HOME:-$HOME/.cache}/navegador-snk-updater"
  if [ -f "$PERFIL_APPARMOR" ]; then
    comoAdministrador apparmor_parser -R "$PERFIL_APPARMOR" 2>/dev/null || true
    comoAdministrador rm -f "$PERFIL_APPARMOR"
  fi
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
  echo "Navegador SNK removido, com as bases, as senhas e as sessões deste computador."
  exit 0
fi

[ "$(uname -m)" = "x86_64" ] || falhar "o Navegador SNK é publicado só para processadores x86_64 (64 bits)."

baixar() { # baixar <url> <destino>
  if command -v curl >/dev/null 2>&1; then curl -fL --retry 3 --progress-bar -o "$2" "$1"
  elif command -v wget >/dev/null 2>&1; then wget -q --show-progress -O "$2" "$1"
  else falhar "instale o curl ou o wget."
  fi
}

# --- Gerenciador de pacotes -----------------------------------------------------------------
GERENCIADOR=""
for g in apt-get dnf pacman zypper; do
  if command -v "$g" >/dev/null 2>&1; then GERENCIADOR="$g"; break; fi
done

# Nome do pacote que traz cada biblioteca, por gerenciador. No apt há alternativas porque o
# Ubuntu 24.04 renomeou alguns pacotes (sufixo t64).
pacoteDe() { # pacoteDe <biblioteca>
  case "$GERENCIADOR:$1" in
    apt-get:libfuse.so.2) echo "libfuse2t64 libfuse2" ;;
    apt-get:libsecret-1.so.0) echo "libsecret-1-0" ;;
    apt-get:libnss3.so) echo "libnss3" ;;
    apt-get:libgtk-3.so.0) echo "libgtk-3-0t64 libgtk-3-0" ;;
    apt-get:libgbm.so.1) echo "libgbm1" ;;
    apt-get:libasound.so.2) echo "libasound2t64 libasound2" ;;
    dnf:libfuse.so.2) echo "fuse-libs" ;;
    dnf:libsecret-1.so.0) echo "libsecret" ;;
    dnf:libnss3.so) echo "nss" ;;
    dnf:libgtk-3.so.0) echo "gtk3" ;;
    dnf:libgbm.so.1) echo "mesa-libgbm" ;;
    dnf:libasound.so.2) echo "alsa-lib" ;;
    pacman:libfuse.so.2) echo "fuse2" ;;
    pacman:libsecret-1.so.0) echo "libsecret" ;;
    pacman:libnss3.so) echo "nss" ;;
    pacman:libgtk-3.so.0) echo "gtk3" ;;
    pacman:libgbm.so.1) echo "mesa" ;;
    pacman:libasound.so.2) echo "alsa-lib" ;;
    zypper:libfuse.so.2) echo "libfuse2" ;;
    zypper:libsecret-1.so.0) echo "libsecret-1-0" ;;
    zypper:libnss3.so) echo "mozilla-nss" ;;
    zypper:libgtk-3.so.0) echo "libgtk-3-0" ;;
    zypper:libgbm.so.1) echo "libgbm1" ;;
    zypper:libasound.so.2) echo "libasound2" ;;
  esac
}

# Primeiro nome da lista que existe no repositório (só o apt tem alternativas).
pacoteDisponivel() {
  for p in "$@"; do
    if [ "$GERENCIADOR" != "apt-get" ] || apt-cache show "$p" >/dev/null 2>&1; then echo "$p"; return; fi
  done
}

instalarPacotes() {
  [ "$#" -gt 0 ] || return 0
  echo "Instalando: $*"
  case "$GERENCIADOR" in
    apt-get) comoAdministrador apt-get update -qq && comoAdministrador apt-get install -y "$@" ;;
    dnf) comoAdministrador dnf install -y "$@" ;;
    pacman) comoAdministrador pacman -S --needed --noconfirm "$@" ;;
    zypper) comoAdministrador zypper --non-interactive install "$@" ;;
  esac
}

LDCONFIG="$(command -v ldconfig || true)"
[ -n "$LDCONFIG" ] || { [ -x /sbin/ldconfig ] && LDCONFIG=/sbin/ldconfig; }

passo "Conferindo as bibliotecas do sistema"
if [ -z "$LDCONFIG" ]; then
  aviso "não foi possível listar as bibliotecas instaladas; a conferência foi pulada."
else
  BIBLIOTECAS="$("$LDCONFIG" -p)"
  FALTANDO=()
  for biblioteca in libfuse.so.2 libsecret-1.so.0 libnss3.so libgtk-3.so.0 libgbm.so.1 libasound.so.2; do
    grep -qF "$biblioteca " <<<"$BIBLIOTECAS" || FALTANDO+=("$biblioteca")
  done
  if [ "${#FALTANDO[@]}" -eq 0 ]; then
    echo "Todas as bibliotecas necessárias estão instaladas."
  elif [ -z "$GERENCIADOR" ]; then
    aviso "faltam ${FALTANDO[*]} e a distribuição não usa apt, dnf, pacman nem zypper. Instale-as pelo gerenciador de pacotes do sistema."
  else
    PACOTES=()
    for biblioteca in "${FALTANDO[@]}"; do
      # shellcheck disable=SC2046
      p="$(pacoteDisponivel $(pacoteDe "$biblioteca"))"
      [ -n "$p" ] && PACOTES+=("$p") || aviso "nenhum pacote encontrado para $biblioteca."
    done
    instalarPacotes "${PACOTES[@]}"
  fi
fi

# --- Download com conferência ---------------------------------------------------------------
passo "Baixando a versão mais recente"
TEMPORARIA="$(mktemp -d)"
trap 'rm -rf "$TEMPORARIA"' EXIT
baixar "$ORIGEM/latest-linux.yml" "$TEMPORARIA/latest-linux.yml"
ARQUIVO="$(sed -n 's/^path: *//p' "$TEMPORARIA/latest-linux.yml" | tr -d "'\"\r")"
ESPERADO="$(sed -n 's/^sha512: *//p' "$TEMPORARIA/latest-linux.yml" | tr -d "'\"\r")"
VERSAO="$(sed -n 's/^version: *//p' "$TEMPORARIA/latest-linux.yml" | tr -d "'\"\r")"
[ -n "$ARQUIVO" ] && [ -n "$ESPERADO" ] || falhar "a lista da versão mais recente veio incompleta. Tente de novo em alguns minutos."
case "$ARQUIVO" in */*|.*) falhar "a lista da versão mais recente indica um arquivo inválido." ;; esac
echo "Versão $VERSAO"
baixar "$ORIGEM/$ARQUIVO" "$TEMPORARIA/app.AppImage"

if command -v openssl >/dev/null 2>&1; then
  OBTIDO="$(openssl dgst -sha512 -binary "$TEMPORARIA/app.AppImage" | base64 -w0)"
elif command -v python3 >/dev/null 2>&1; then
  OBTIDO="$(python3 -I -c 'import base64,hashlib,sys;print(base64.b64encode(hashlib.sha512(open(sys.argv[1],"rb").read()).digest()).decode())' "$TEMPORARIA/app.AppImage")"
else
  falhar "instale o openssl ou o python3 para conferir o arquivo baixado."
fi
[ "$OBTIDO" = "$ESPERADO" ] || falhar "o arquivo baixado não confere com o publicado. Tente de novo."
echo "Arquivo conferido (SHA-512)."

mkdir -p "$PASTA"
chmod 755 "$TEMPORARIA/app.AppImage"
mv -f "$TEMPORARIA/app.AppImage" "$APP"

# --- FUSE -----------------------------------------------------------------------------------
passo "Conferindo a abertura da AppImage"
SEM_FUSE=0
"$APP" --appimage-mount >"$TEMPORARIA/montagem" 2>/dev/null &
MONTAGEM=$!
for _ in $(seq 1 50); do
  [ -s "$TEMPORARIA/montagem" ] && break
  kill -0 "$MONTAGEM" 2>/dev/null || break
  sleep 0.1
done
if [ -s "$TEMPORARIA/montagem" ]; then
  echo "A AppImage abre normalmente."
else
  SEM_FUSE=1
  echo "O sistema não monta AppImages (FUSE). O app vai abrir extraindo os arquivos, o que leva alguns segundos a mais."
fi
kill "$MONTAGEM" 2>/dev/null || true
wait "$MONTAGEM" 2>/dev/null || true

# --- AppArmor (Ubuntu 23.10 ou mais novo) ---------------------------------------------------
# O Ubuntu bloqueia o namespace de usuário que o isolamento do Chromium usa. O perfil abaixo,
# no formato dos que o Ubuntu traz para o Chrome, libera só o executável do app montado
# (/tmp/.mount_navega + 6 letras) ou extraído. Risco que sobra: um usuário local pode criar um
# executável com esse caminho no /tmp e ganhar o namespace de usuário, o que equivale ao padrão
# de distribuições como Fedora e Arch. A AppImage não tem caminho fixo de dono root para o
# perfil apontar, porque a atualização automática a substitui na pasta do usuário.
if [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns 2>/dev/null || echo 0)" = "1" ]; then
  passo "Liberando o isolamento do app no AppArmor"
  PERFIL="$TEMPORARIA/perfil"
  cat >"$PERFIL" <<'PERFIL'
abi <abi/4.0>,
include <tunables/global>

profile navegador-snk /tmp/{.mount_navega??????,appimage_extracted_*}/navegador-snk flags=(unconfined) {
  userns,

  include if exists <local/navegador-snk>
}
PERFIL
  if ! cmp -s "$PERFIL" "$PERFIL_APPARMOR" 2>/dev/null; then
    comoAdministrador install -m 644 "$PERFIL" "$PERFIL_APPARMOR"
  fi
  comoAdministrador apparmor_parser -r "$PERFIL_APPARMOR"
fi

# --- Cofre de senhas ------------------------------------------------------------------------
# O Chromium guarda senhas no KWallet no KDE e no Secret Service nos demais ambientes.
passo "Conferindo o cofre de senhas"
servicosDaSessao() {
  if command -v busctl >/dev/null 2>&1; then
    busctl --user list --no-legend 2>/dev/null | awk '{print $1}'
  elif command -v dbus-send >/dev/null 2>&1; then
    for metodo in ListNames ListActivatableNames; do
      dbus-send --session --print-reply --dest=org.freedesktop.DBus /org/freedesktop/DBus "org.freedesktop.DBus.$metodo" 2>/dev/null |
        sed -n 's/.*string "\(.*\)"/\1/p'
    done
  fi
}
SERVICOS="$(servicosDaSessao || true)"
if [ -z "$SERVICOS" ]; then
  aviso "não foi possível consultar o cofre de senhas desta sessão. Sem ele, o app não guarda senhas."
elif [[ "${XDG_CURRENT_DESKTOP:-}" == *KDE* ]]; then
  if grep -q '^org\.kde\.kwalletd' <<<"$SERVICOS"; then
    echo "KWallet disponível."
  else
    aviso "o KWallet não está disponível. Ative-o em Configurações do sistema > Carteira do KDE; sem ele, o app não guarda senhas."
  fi
elif grep -qx 'org.freedesktop.secrets' <<<"$SERVICOS"; then
  echo "Cofre de senhas disponível."
elif [ -n "$GERENCIADOR" ]; then
  instalarPacotes gnome-keyring
  echo "Cofre de senhas instalado. Na primeira senha guardada, o sistema pode pedir para criar a senha do cofre."
else
  aviso "nenhum cofre de senhas encontrado. Instale o gnome-keyring; sem ele, o app não guarda senhas."
fi

# --- Atalho no menu -------------------------------------------------------------------------
# Mesmo conteúdo que o app grava ao abrir (src/main/integracaoLinux.ts); o ícone o app copia.
passo "Criando o atalho no menu"
COMANDO="\"$APP\" %U"
[ "$SEM_FUSE" -eq 1 ] && COMANDO="env APPIMAGE_EXTRACT_AND_RUN=1 $COMANDO"
mkdir -p "$(dirname "$ATALHO")"
cat >"$ATALHO" <<ATALHO
[Desktop Entry]
Type=Application
Name=Navegador SNK
Comment=Navegador de bases Sankhya
Exec=$COMANDO
Icon=navegador-snk
StartupWMClass=navegador-snk
Categories=Development;
Terminal=false
ATALHO
chmod 644 "$ATALHO"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true

echo
echo "Navegador SNK $VERSAO instalado em $APP."
echo "As próximas versões são baixadas pelo próprio app."
if [ "$ABRIR" -eq 1 ] && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  if [ "$SEM_FUSE" -eq 1 ]; then export APPIMAGE_EXTRACT_AND_RUN=1; fi
  nohup "$APP" >/dev/null 2>&1 &
  echo "Abrindo o Navegador SNK."
fi
