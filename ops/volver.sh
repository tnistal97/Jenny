#!/usr/bin/env bash
# Vuelve a una versión anterior del sitio. Desde la PC, en Git Bash:
#
#   bash ops/volver.sh                      a la que estaba antes de la actual
#   bash ops/volver.sh 20270115-140322-ab12cd34ef   a una en particular (bash ops/estado.sh las lista)
#   bash ops/volver.sh --simular
#
# El cambio corre en el servidor desprendido de esta conexión: si se corta, termina igual (bash ops/estado.sh
# muestra cómo). Sale con 7 si hay una publicación u otra vuelta atrás en marcha, sin tocar nada.
#
# OJO con la base: volver cambia el código, no los datos ni las migraciones. Una versión vieja funciona
# con la base nueva solo si las migraciones fueron compatibles hacia atrás (agregar tablas o columnas
# opcionales). Si una migración borró o renombró algo que la versión vieja usa, antes hay que restaurar
# una copia de seguridad (ops/README.md).
set -Eeuo pipefail

OPS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=local/conexion.sh
. "$OPS/local/conexion.sh"

if [[ ${1:-} == --simular ]]; then
  echo "[simular] En $JEN_SERVIDOR: cambiaría el enlace current a ${2:-la versión anterior}, reiniciaría jennymakeup.service,"
  echo "          esperaría /api/salud/ y, si no responde, dejaría la versión que está ahora. La base no se toca."
  exit 0
fi
comprobar_conexion
versiones_desprendido volver "$@"
