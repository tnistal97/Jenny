#!/usr/bin/env bash
# Deja ver y descargar las copias de seguridad sin dar acceso a la carpeta. Sin contraseña solo lo puede
# correr `jennymakeup-deploy`, la cuenta que publica este sitio; las de los otros sitios, no.
#
#   sudo -n /usr/local/lib/jennymakeup/exportar-backup.sh lista            copias que hay y estado
#   sudo -n /usr/local/lib/jennymakeup/exportar-backup.sh ultima           nombre de la última copia
#   sudo -n /usr/local/lib/jennymakeup/exportar-backup.sh <nombre> > x.tar la copia entera, por la salida
#   sudo -n /usr/local/lib/jennymakeup/exportar-backup.sh huella <nombre>  huellas para comprobar la descarga
set -Eeuo pipefail

RAIZ="${JEN_RAIZ:-}"
COPIAS="$RAIZ/var/backups/jennymakeup"
valido='^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{6}$'

ultima() { find "$COPIAS/copias" -mindepth 2 -maxdepth 2 -name LISTO -printf '%h\n' 2>/dev/null | sort | tail -n 1; }
carpeta_de() {
  # El argumento solo puede ser un nombre de copia: nada de rutas.
  [[ $1 =~ $valido && -e $COPIAS/copias/$1/LISTO ]] || { echo "No existe la copia «$1»." >&2; exit 1; }
  printf '%s' "$COPIAS/copias/$1"
}

case ${1:-lista} in
  lista)
    for carpeta in "$COPIAS"/copias/*/; do
      [[ -e ${carpeta}LISTO ]] || continue
      nombre=$(basename "$carpeta")
      printf '%s  base %s  fotos %s\n' "$nombre" "$(du -h "${carpeta}base.dump" | cut -f1)" "$(sed -n 's/^archivos=//p' "${carpeta}fotos.txt")"
    done
    for marca in ULTIMA_OK ULTIMA_FALLA ULTIMA_PRUEBA; do
      [[ -e $COPIAS/$marca ]] && printf '%s: %s\n' "$marca" "$(cat "$COPIAS/$marca")"
    done
    printf 'Espacio usado por las copias: %s\n' "$(du -sh "$COPIAS" 2>/dev/null | cut -f1)"
    ;;
  ultima)
    copia=$(ultima)
    [[ -n $copia ]] || { echo "Todavía no hay copias." >&2; exit 1; }
    basename "$copia"
    ;;
  huella)
    cat "$(carpeta_de "${2:-}")/SHA256SUMS"
    ;;
  *)
    carpeta_de "$1" > /dev/null
    [[ -t 1 ]] && { echo "Esto escribe un archivo .tar por la salida: redirigilo a un archivo." >&2; exit 1; }
    tar -C "$COPIAS/copias" -cf - "$1"
    ;;
esac
