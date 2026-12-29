#!/usr/bin/env bash
# Resumen de solo lectura: qué versión está publicada, si responde, copias de seguridad, memoria y disco.
#   bash ops/estado.sh
set -Eeuo pipefail

OPS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=local/conexion.sh
. "$OPS/local/conexion.sh"

comprobar_conexion
versiones estado
echo "== Desde esta PC"
for direccion in "https://$JEN_DOMINIO/" "http://$JEN_DOMINIO/" "https://www.$JEN_DOMINIO/"; do
  printf '   %s → %s\n' "$direccion" "$(${JEN_CURL:-curl} -sS -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 15 "$direccion" 2>/dev/null || echo 'sin respuesta')"
done
