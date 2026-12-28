#!/usr/bin/env bash
# Control de salud de Jenny Rojas Makeup (cada 5 minutos, jennymakeup-salud.timer).
# Si /api/salud/ falla 3 veces seguidas, reinicia jennymakeup.service y nada más. Como mucho un reinicio
# cada 30 minutos: si el problema no se arregla reiniciando, no insiste y queda anotado en el registro.
# Cuando tuvo que reiniciar, o quiso y no pudo, deja el aviso para el panel (estado/salud.json); cuando el
# sitio vuelve a responder, lo anota una vez.
set -Eeuo pipefail

RAIZ="${JEN_RAIZ:-}"
APP="$RAIZ/var/www/jennymakeup"
ESTADO="$RAIZ/run/jennymakeup-salud"
PUERTO=3300
FALLAS_PARA_REINICIAR=3
ESPERA_ENTRE_REINICIOS=1800
# shellcheck source=/dev/null
[[ -r $RAIZ/etc/jennymakeup/instalacion.conf ]] && . "$RAIZ/etc/jennymakeup/instalacion.conf"

mkdir -p "$ESTADO"
decir() { printf '%s\n' "$*"; }
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Lo que ve Jenny en el panel (anotar-estado.sh). Que no se pueda anotar nunca corta la tarea.
anotar_estado() {
  local guion
  for guion in "$AQUI/anotar-estado.sh" "$AQUI/servidor/anotar-estado.sh"; do
    if [[ -f $guion ]]; then bash "$guion" "$@" || true; return 0; fi
  done
}
AVISO="$RAIZ/var/lib/jennymakeup/estado/salud.json"

# Todavía no hay ninguna versión publicada, o alguien apagó el servicio a propósito: no hay nada que cuidar.
[[ -e $APP/current/server.js ]] || exit 0
if [[ $(systemctl is-enabled jennymakeup.service 2>/dev/null) != enabled ]]; then exit 0; fi
estado=$(systemctl is-active jennymakeup.service 2>/dev/null || true)
if [[ $estado == inactive ]]; then exit 0; fi
# Hay una publicación en curso (la marca caduca sola a los 15 minutos).
if [[ -n $(find "$APP/.desplegando" -mmin -15 2>/dev/null) ]]; then exit 0; fi

if curl -fsS -o /dev/null --max-time 8 "http://127.0.0.1:$PUERTO/api/salud/"; then
  rm -f "$ESTADO/fallas"
  if grep -q '"resultado":"mal"' "$AVISO" 2>/dev/null; then anotar_estado salud bien "El sitio volvió a responder."; fi
  exit 0
fi

fallas=$(( $(cat "$ESTADO/fallas" 2>/dev/null || echo 0) + 1 ))
echo "$fallas" > "$ESTADO/fallas"
decir "El sitio no respondió ($fallas seguidas; servicio: $estado)."
(( fallas >= FALLAS_PARA_REINICIAR )) || exit 0

ahora=$(date +%s)
ultimo=$(cat "$ESTADO/ultimo-reinicio" 2>/dev/null || echo 0)
if (( ahora - ultimo < ESPERA_ENTRE_REINICIOS )); then
  decir "Sigue sin responder, pero ya se reinició hace menos de $(( ESPERA_ENTRE_REINICIOS / 60 )) minutos: no se insiste."
  logger -t jennymakeup-salud -p user.err "El sitio sigue sin responder después de reiniciar" 2>/dev/null || true
  anotar_estado salud mal "El sitio no responde y reiniciarlo no lo arregló. Hay que mirar el servidor: journalctl -u jennymakeup.service"
  exit 0
fi
echo "$ahora" > "$ESTADO/ultimo-reinicio"
rm -f "$ESTADO/fallas"
decir "Reiniciando jennymakeup.service."
logger -t jennymakeup-salud -p user.warning "Reinicio automático de jennymakeup.service por falta de respuesta" 2>/dev/null || true
systemctl reset-failed jennymakeup.service 2>/dev/null || true
if systemctl restart jennymakeup.service; then
  anotar_estado salud mal "El sitio dejó de responder y se reinició solo. Si se repite, hay que mirar el servidor."
else
  anotar_estado salud mal "El sitio dejó de responder y no se pudo reiniciar. Hay que mirar el servidor: journalctl -u jennymakeup.service"
  exit 1
fi
