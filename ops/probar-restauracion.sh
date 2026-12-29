#!/usr/bin/env bash
# Prueba de que una copia sirve: la restaura en una base temporal, compara la cantidad de filas de cada
# tabla con las que se contaron al hacer la copia, revisa las fotos y borra la base temporal.
#
#   sudo /usr/local/lib/jennymakeup/probar-restauracion.sh            la última copia
#   sudo /usr/local/lib/jennymakeup/probar-restauracion.sh 2027-01-15_052700
#
# Corre sola los domingos (jennymakeup-prueba-restauracion.timer). No toca la base real ni el servicio.
#
# El contenido de una copia lo escribe la aplicación: por eso se restaura y se consulta entrando a PostgreSQL
# como `jennymakeup`, el dueño de la base, y nunca como superusuario. `postgres` solo crea y borra la base
# temporal. Lo que el dueño no pueda restaurar (una extensión que no sea de confianza, por ejemplo) hace
# fallar la prueba, que es lo que tiene que pasar.
set -Eeuo pipefail
umask 077

RAIZ="${JEN_RAIZ:-}"
COPIAS="$RAIZ/var/backups/jennymakeup"
DUENO=jennymakeup
UN_DIA=86400

decir() { printf '%s\n' "$*"; }
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Lo que ve Jenny en el panel (anotar-estado.sh). Que no se pueda anotar nunca corta la tarea.
anotar_estado() {
  local guion
  for guion in "$AQUI/anotar-estado.sh" "$AQUI/servidor/anotar-estado.sh"; do
    if [[ -f $guion ]]; then bash "$guion" "$@" || true; return 0; fi
  done
}
admin() { runuser -u postgres -- psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
# Como el dueño de la base. El límite de tiempo por consulta del rol es para la aplicación, no para esto.
como_dueno() { runuser -u "$DUENO" -- env PGOPTIONS='-c statement_timeout=0' "$@"; }
temporal=""
motivo=""
fallar() { motivo=$*; decir "$*" >&2; exit 1; }
terminar() {
  local codigo=$?
  # Solo se borra una base con el nombre exacto de las temporales de esta prueba.
  if [[ $temporal =~ ^jennymakeup_prueba_[0-9]+$ ]]; then
    admin -d postgres -c "DROP DATABASE IF EXISTS $temporal WITH (FORCE)" || decir "ATENCIÓN: no se pudo borrar la base temporal $temporal" >&2
  fi
  # El código 2 es un pedido mal hecho (sin sudo, un nombre que no es de copia): no dice nada sobre las copias.
  if (( codigo != 0 && codigo != 2 )); then
    decir "LA PRUEBA DE RESTAURACIÓN FALLÓ (código $codigo)" >&2
    logger -t jennymakeup-restauracion -p user.err "LA PRUEBA DE RESTAURACIÓN FALLÓ: ${copia:-sin copia}" 2>/dev/null || true
    printf '%s FALLÓ %s\n' "$(date '+%F %T')" "${copia##*/}" > "$COPIAS/ULTIMA_PRUEBA" 2>/dev/null || true
    anotar_estado restauracion mal "La prueba de restauración falló${copia:+ con la copia ${copia##*/}}: ${motivo:-error inesperado}"
  fi
  exit "$codigo"
}
trap terminar EXIT

[[ $(id -u) == 0 ]] || { decir "Hay que correrlo con sudo." >&2; exit 2; }
cd /

if [[ -n ${1:-} ]]; then
  [[ $1 =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{6}$ ]] || { decir "Nombre de copia no válido: $1" >&2; exit 2; }
  copia="$COPIAS/copias/$1"
  [[ -e $copia/LISTO ]] || { decir "No existe la copia completa $1." >&2; copia=""; exit 2; }
else
  copia=$(find "$COPIAS/copias" -mindepth 2 -maxdepth 2 -name LISTO -printf '%h\n' 2>/dev/null | sort | tail -n 1)
fi
[[ -n $copia && -e $copia/LISTO ]] || fallar "no hay ninguna copia completa para probar."
decir "Probando la copia ${copia##*/}"

# Bases temporales que dejó una prueba cortada por la mitad: solo las de esta prueba (por nombre y por dueño)
# y de hace más de un día, para no tocar una prueba que esté corriendo ahora.
ahora=$(date +%s)
while IFS= read -r vieja; do
  [[ $vieja =~ ^jennymakeup_prueba_([0-9]+)$ ]] || continue
  (( ahora - BASH_REMATCH[1] > UN_DIA )) || continue
  decir "  se borra $vieja, que quedó de una prueba interrumpida"
  admin -d postgres -c "DROP DATABASE IF EXISTS $vieja WITH (FORCE)" || decir "ATENCIÓN: no se pudo borrar $vieja" >&2
done < <(admin -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'jennymakeup\_prueba\_%' AND pg_get_userbyid(datdba) = '$DUENO'")

( cd "$copia" && sha256sum --quiet -c SHA256SUMS ) || fallar "las huellas de la copia no coinciden: los archivos cambiaron después de copiarse."
decir "  huellas: bien"

# pg_restore de la misma versión que la base: si hubiera dos PostgreSQL instalados, no se mezclan.
version=$(admin -d postgres -c 'SHOW server_version_num') || fallar "PostgreSQL no responde."
PG_RESTORE="$RAIZ/usr/lib/postgresql/${version%????}/bin/pg_restore"
[[ -x $PG_RESTORE ]] || PG_RESTORE=pg_restore
temporal="jennymakeup_prueba_$(date +%s)"
admin -d postgres -c "CREATE DATABASE $temporal OWNER $DUENO TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C' CONNECTION LIMIT 4" || fallar "no se pudo crear la base temporal."
admin -d postgres -c "REVOKE CONNECT ON DATABASE $temporal FROM PUBLIC" || fallar "no se pudo preparar la base temporal."
como_dueno "$PG_RESTORE" -U "$DUENO" --no-owner --exit-on-error -d "$temporal" < "$copia/base.dump" || fallar "la copia no se pudo restaurar en una base de prueba."
decir "  restaurada en $temporal"

restaurado=$(mktemp)
como_dueno psql -X -q -At -v ON_ERROR_STOP=1 -U "$DUENO" -d "$temporal" -F $'\t' > "$restaurado" <<'SQL' || fallar "no se pudieron contar las filas de la base restaurada."
SELECT n.nspname || '.' || c.relname,
       (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', n.nspname, c.relname), false, true, '')))[1]::text
  FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE c.relkind = 'r' AND n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg\_%'
 ORDER BY 1;
SQL
if ! diff <(tr -d '\r' < "$copia/conteos.tsv") <(tr -d '\r' < "$restaurado") > /dev/null; then
  decir "Las cantidades NO coinciden (izquierda: al copiar · derecha: restaurado):" >&2
  diff <(tr -d '\r' < "$copia/conteos.tsv") <(tr -d '\r' < "$restaurado") >&2 || true
  rm -f "$restaurado"
  fallar "lo restaurado no tiene las mismas cantidades que se contaron al copiar."
fi
tablas=$(wc -l < "$restaurado")
filas=$(awk -F'\t' '{t+=$2} END {print t+0}' "$restaurado")
rm -f "$restaurado"
(( tablas > 0 )) || fallar "la copia no tiene ninguna tabla."
decir "  $tablas tablas, $filas filas: coinciden con lo contado al copiar"

esperadas=$(sed -n 's/^archivos=//p' "$copia/fotos.txt")
presentes=$(find "$copia/fotos" -type f | wc -l)
[[ $esperadas == "$presentes" ]] || fallar "en la copia tendría que haber $esperadas fotos y hay $presentes."
decir "  $presentes fotos: completas"

printf '%s BIEN %s (%s tablas, %s filas, %s fotos)\n' "$(date '+%F %T')" "${copia##*/}" "$tablas" "$filas" "$presentes" > "$COPIAS/ULTIMA_PRUEBA"
anotar_estado restauracion bien "La copia ${copia##*/} se pudo restaurar de prueba: $tablas tablas y $presentes fotos, todo completo."
decir "La copia ${copia##*/} se puede restaurar."
