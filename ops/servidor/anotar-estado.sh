#!/usr/bin/env bash
# Deja anotado cómo salió una tarea del servidor, para que el panel se lo muestre a Jenny.
#
#   anotar-estado.sh copias|restauracion|tareas|salud bien|mal "detalle corto"
#   anotar-estado.sh --falla-de <unidad>     lo llama systemd (OnFailure=) cuando una tarea no terminó bien
#
# Un archivo por tarea en /var/lib/jennymakeup/estado (copias.json, restauracion.json, tareas.json, salud.json), de una sola línea:
#   {"resultado":"bien","cuando":"2027-01-15T08:07:00Z","detalle":"texto corto"}
# `cuando` es la hora UTC. El detalle no lleva datos de clientas. Se escribe aparte y se renombra: quien lee
# nunca encuentra un archivo a medias.
set -euo pipefail
export LC_ALL=C.UTF-8

RAIZ="${JEN_RAIZ:-}"
ESTADO="$RAIZ/var/lib/jennymakeup/estado"
DUENO=jennymakeup

if [[ ${1:-} == --falla-de ]]; then
  resultado=mal
  case ${2:-} in
    jennymakeup-backup*) que=copias detalle="La copia de seguridad no terminó. Para ver por qué: journalctl -u jennymakeup-backup.service" ;;
    jennymakeup-prueba-restauracion*) que=restauracion detalle="La prueba de restauración no terminó. Para ver por qué: journalctl -u jennymakeup-prueba-restauracion.service" ;;
    jennymakeup-diaria*) que=tareas detalle="La tarea diaria no terminó. Para ver por qué: journalctl -u jennymakeup-diaria.service" ;;
    jennymakeup-salud*) que=salud detalle="El control que mira si el sitio responde no pudo correr. Para ver por qué: journalctl -u jennymakeup-salud.service" ;;
    *) echo "Unidad desconocida: ${2:-}" >&2; exit 2 ;;
  esac
  # Si la tarea alcanzó a anotar por qué falló, ese detalle dice más que este.
  if [[ -n $(find "$ESTADO/$que.json" -mmin -3 2>/dev/null) ]] && grep -q '"resultado":"mal"' "$ESTADO/$que.json"; then exit 0; fi
else
  que=${1:-} resultado=${2:-} detalle=${3:-}
  [[ $que =~ ^(copias|restauracion|tareas|salud)$ && $resultado =~ ^(bien|mal)$ ]] || { echo "Uso: anotar-estado.sh copias|restauracion|tareas|salud bien|mal \"detalle\"" >&2; exit 2; }
fi
[[ -d $ESTADO ]] || exit 0

# Escribe siempre el usuario de la aplicación, que es el dueño de la carpeta: root no escribe ahí.
if [[ $(id -un) != "$DUENO" ]]; then
  [[ $(id -u) == 0 ]] || { echo "Solo lo corren root o $DUENO." >&2; exit 2; }
  cd /
  exec runuser -u "$DUENO" -- bash "$(readlink -f "${BASH_SOURCE[0]}")" "$que" "$resultado" "$detalle"
fi

# Nada que pueda romper el JSON: sin comillas, barras invertidas ni caracteres de control, y corto.
detalle=$(printf '%s' "$detalle" | tr '\n\r\t' '   ' | tr -d '"\\\000-\037')
detalle=${detalle:0:240}
temporal=$(mktemp "$ESTADO/.$que.XXXXXX")
printf '{"resultado":"%s","cuando":"%s","detalle":"%s"}\n' "$resultado" "$(date -u '+%Y-%m-%dT%H:%M:%SZ')" "$detalle" > "$temporal"
chmod 640 "$temporal"
mv -f "$temporal" "$ESTADO/$que.json"
