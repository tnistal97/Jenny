#!/usr/bin/env bash
# Copia de seguridad de Jenny Rojas Makeup: la base (pg_dump -Fc) y las fotos.
#
# La corre el temporizador jennymakeup-backup.timer todas las madrugadas, como el usuario
# `jennymakeup`. A mano:  sudo systemctl start jennymakeup-backup.service
#
# Cada copia es una carpeta en /var/backups/jennymakeup/copias/AAAA-MM-DD_HHMMSS con:
#   base.dump     la base completa                       conteos.tsv  filas por tabla en ese mismo instante
#   fotos/        la foto base y las que se muestran     SHA256SUMS   huellas de base.dump y conteos.tsv
#   fotos.txt     cantidad y tamaño de las fotos         LISTO        marca de copia completa y comprobada
# Las fotos que no cambiaron comparten disco con la copia anterior (enlaces duros): guardar muchas copias cuesta poco.
set -Eeuo pipefail
umask 077

RAIZ="${JEN_RAIZ:-}"
COPIAS="$RAIZ/var/backups/jennymakeup"
UPLOADS="$RAIZ/var/lib/jennymakeup/uploads"
BASE=jennymakeup
DIAS=7 SEMANAS=5 MESES=6
MINIMO_LIBRE_MB=2048

decir() { printf '%s\n' "$*"; }
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Lo que ve Jenny en el panel (anotar-estado.sh). Que no se pueda anotar nunca corta la tarea.
anotar_estado() {
  local guion
  for guion in "$AQUI/anotar-estado.sh" "$AQUI/servidor/anotar-estado.sh"; do
    if [[ -f $guion ]]; then bash "$guion" "$@" || true; return 0; fi
  done
}
fallar() {
  # El aviso queda en el registro del sistema (journalctl -u jennymakeup-backup), en un archivo que mira
  # estado.sh y en el que lee el panel.
  decir "LA COPIA FALLÓ: $*" >&2
  logger -t jennymakeup-backup -p user.err "LA COPIA FALLÓ: $*" 2>/dev/null || true
  printf '%s %s\n' "$(date '+%F %T')" "$*" > "$COPIAS/ULTIMA_FALLA" 2>/dev/null || true
  anotar_estado copias mal "No se pudo hacer la copia de seguridad: $*"
  [[ -n ${nueva:-} && -d $nueva && ! -e $nueva/LISTO ]] && rm -rf -- "$nueva"
  exit 1
}
trap 'fallar "error inesperado en la línea $LINENO"' ERR

[[ $(id -un) == jennymakeup ]] || { decir "Este script corre como el usuario jennymakeup: sudo systemctl start jennymakeup-backup.service" >&2; exit 2; }
[[ -d $COPIAS ]] || { decir "No existe $COPIAS (¿falta instalar?)." >&2; exit 2; }
cd /

# Una sola copia a la vez.
exec 9> "$COPIAS/.candado"
flock -n 9 || { decir "Ya hay una copia en curso."; exit 0; }

libre_mb=$(df -Pm "$COPIAS" | awk 'NR==2 {print $4}')
(( libre_mb >= MINIMO_LIBRE_MB )) || fallar "quedan ${libre_mb} MB libres en el disco de las copias (mínimo ${MINIMO_LIBRE_MB})"

# Las herramientas de la misma versión que la base. Si el servidor llega a tener dos PostgreSQL instalados, el
# comando suelto copia con el más nuevo y lee con otro, y esa copia no se puede abrir.
version=$(psql -X -q -At -d "$BASE" -c 'SHOW server_version_num') || fallar "la base no responde"
PATH="$RAIZ/usr/lib/postgresql/${version%????}/bin:$PATH"

mkdir -p "$COPIAS/copias"
sello=$(date '+%F_%H%M%S')
nueva="$COPIAS/copias/$sello"
anterior=$(find "$COPIAS/copias" -mindepth 2 -maxdepth 2 -name LISTO -printf '%h\n' | sort | tail -n 1)
mkdir "$nueva"

# --- Base -------------------------------------------------------------------------------------------
# Una sola transacción: se cuentan las filas y se saca la copia viendo exactamente los mismos datos
# (pg_dump usa la instantánea exportada). Así la prueba de restauración puede comparar número por número.
decir "Base: copiando…"
JEN_DESTINO="$nueva" psql -X -q -At -v ON_ERROR_STOP=1 -d "$BASE" <<'SQL' || fallar "no se pudo copiar la base"
-- Los límites de tiempo del rol son para la aplicación; la copia puede tardar lo que haga falta.
SET statement_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT pg_export_snapshot() AS instantanea \gset
\setenv JEN_INSTANTANEA :instantanea
\pset fieldsep '\t'
\o | cat > "$JEN_DESTINO/conteos.tsv"
SELECT n.nspname || '.' || c.relname,
       (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\_%'
 ORDER BY 1;
\o
\! pg_dump -Fc --snapshot="$JEN_INSTANTANEA" -d jennymakeup -f "$JEN_DESTINO/base.dump" && touch "$JEN_DESTINO/base.ok"
COMMIT;
SQL
[[ -e $nueva/base.ok && -s $nueva/base.dump ]] || fallar "pg_dump no terminó bien"
rm -f "$nueva/base.ok"
[[ -s $nueva/conteos.tsv ]] || fallar "no se pudieron contar las filas"

# La copia tiene que poder leerse: se le pide el índice completo.
pg_restore --list "$nueva/base.dump" > /dev/null || fallar "base.dump no se puede leer"

# --- Fotos ------------------------------------------------------------------------------------------
decir "Fotos: copiando…"
mkdir "$nueva/fotos"
if [[ -d $UPLOADS ]]; then
  enlazar=()
  [[ -n $anterior && -d $anterior/fotos ]] && enlazar=(--link-dest="$anterior/fotos")
  # Las partes de una foto que se está subiendo no se copian: duran minutos y pueden desaparecer a mitad de la copia.
  rsync -a --exclude=/privadas/partes --chmod=D700,F600 "${enlazar[@]}" "$UPLOADS/" "$nueva/fotos/" || fallar "no se pudieron copiar las fotos"
  origen=$(find "$UPLOADS" -path "$UPLOADS/privadas/partes" -prune -o -type f -print | wc -l)
else
  origen=0
fi
copiadas=$(find "$nueva/fotos" -type f | wc -l)
(( copiadas >= origen )) || fallar "se copiaron $copiadas fotos de $origen"
printf 'archivos=%s\nbytes=%s\n' "$copiadas" "$(find "$nueva/fotos" -type f -printf '%s\n' | awk '{t+=$1} END {print t+0}')" > "$nueva/fotos.txt"

( cd "$nueva" && sha256sum base.dump conteos.tsv fotos.txt > SHA256SUMS ) || fallar "no se pudieron calcular las huellas"
chmod -R go-rwx "$nueva"
touch "$nueva/LISTO"

# --- Rotación ---------------------------------------------------------------------------------------
# Quedan: todas las de hoy, la última de cada uno de los últimos 7 días, de las últimas 5 semanas y de los últimos 6 meses.
declare -A dia_visto=() semana_vista=() mes_visto=()
hoy=${sello%%_*}
while IFS= read -r carpeta; do
  nombre=${carpeta##*/}
  [[ $nombre =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{6}$ ]] || continue
  if [[ ! -e $carpeta/LISTO ]]; then
    # Una copia a medias de una corrida anterior.
    [[ $carpeta != "$nueva" ]] && rm -rf -- "$carpeta"
    continue
  fi
  dia=${nombre%%_*} mes=${nombre:0:7}
  semana=$(date -d "$dia" '+%G-%V')
  conservar=0
  [[ $dia == "$hoy" ]] && conservar=1
  if [[ -z ${dia_visto[$dia]:-} && ${#dia_visto[@]} -lt $DIAS ]]; then dia_visto[$dia]=1; conservar=1; fi
  if [[ -z ${semana_vista[$semana]:-} && ${#semana_vista[@]} -lt $SEMANAS ]]; then semana_vista[$semana]=1; conservar=1; fi
  if [[ -z ${mes_visto[$mes]:-} && ${#mes_visto[@]} -lt $MESES ]]; then mes_visto[$mes]=1; conservar=1; fi
  if (( ! conservar )); then
    decir "Rotación: se borra $nombre"
    rm -rf -- "$carpeta"
  fi
done < <(find "$COPIAS/copias" -mindepth 1 -maxdepth 1 -type d | sort -r)

resumen="$sello · base $(du -h "$nueva/base.dump" | cut -f1) · $copiadas fotos · $(find "$COPIAS/copias" -mindepth 1 -maxdepth 1 -type d | wc -l) copias guardadas"
printf '%s\n' "$resumen" > "$COPIAS/ULTIMA_OK"
rm -f "$COPIAS/ULTIMA_FALLA"
anotar_estado copias bien "Copia de seguridad completa: la base y $copiadas fotos. Hay $(find "$COPIAS/copias" -mindepth 1 -maxdepth 1 -type d | wc -l) copias guardadas."
decir "Copia lista: $resumen"
