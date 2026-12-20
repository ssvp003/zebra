!addplugindir "${__FILEDIR__}\plugins"

!macro NSIS_HOOK_POSTINSTALL
  EnVar::SetHKCU
  EnVar::AddValue "PATH" "$INSTDIR"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  EnVar::SetHKCU
  EnVar::DeleteValue "PATH" "$INSTDIR"
!macroend