; Desinstalação limpa: além da pasta de dados (deleteAppDataOnUninstall), apaga o cache das
; atualizações. Numa atualização o desinstalador antigo também roda, e aí nada é apagado.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    RMDir /r "$LOCALAPPDATA\navegador-snk-updater"
  ${endIf}
!macroend

; Página final igual à padrão do electron-builder, com uma diferença: o assistente some antes de
; abrir o app (HideWindow), como no instalador de um clique. Sem isso a janela do instalador fica
; na tela até o Navegador SNK terminar de abrir, porque a abertura passa pelo Explorer.
!macro customFinishPage
  !ifndef HIDE_RUN_AFTER_FINISH
    Function StartApp
      HideWindow
      ${if} ${isUpdated}
        StrCpy $1 "--updated"
      ${else}
        StrCpy $1 ""
      ${endif}
      ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
    FunctionEnd

    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
  !endif
  !insertmacro MUI_PAGE_FINISH
!macroend
