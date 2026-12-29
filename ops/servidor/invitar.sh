#!/usr/bin/env bash
# Corre el script de invitación al panel (scripts/admin-invite.mjs de la versión publicada) como el
# usuario de la aplicación y con su configuración. El enlace que imprime es una llave de un solo uso: va solo a la
# persona invitada, por un canal privado.
#
#   sudo /usr/local/lib/jennymakeup/invitar.sh --email=persona@dominio.com --nombre="Nombre"
#   … --rol=soporte                  mantiene el sitio, sin ver consultas ni agenda
#   … --apagar-segundo-factor        perdió el teléfono con los códigos: apaga el segundo paso y cierra sus sesiones
set -Eeuo pipefail

RAIZ="${JEN_RAIZ:-}"
APP="$RAIZ/var/www/jennymakeup/current"
[[ $(id -u) == 0 ]] || { echo "Hay que correrlo con sudo." >&2; exit 2; }
[[ -e $APP/scripts/admin-invite.mjs ]] || { echo "La versión publicada no trae scripts/admin-invite.mjs." >&2; exit 1; }

set -a
# shellcheck source=/dev/null
. "$RAIZ/etc/jennymakeup/app.env"
set +a
export NODE_ENV=production
cd "$APP"
exec runuser -u jennymakeup -- "$(command -v node)" scripts/admin-invite.mjs "$@"
