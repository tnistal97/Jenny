#!/usr/bin/env bash
# Restaura una copia de seguridad de Jenny Rojas Makeup.
#
#   sudo /usr/local/lib/jennymakeup/restaurar.sh ultima
#       → la deja en una base NUEVA (jennymakeup_restaurada_<fecha>) para mirarla. No toca nada de lo que está en uso.
#   sudo /usr/local/lib/jennymakeup/restaurar.sh 2027-01-15_052700 --con-fotos
#       → además copia las fotos a /var/lib/jennymakeup/restauradas-<fecha>.
#   sudo /usr/local/lib/jennymakeup/restaurar.sh ultima --sobre-la-real
#       → reemplaza la base y las fotos del sitio. Pide escribir una confirmación. Lo que había no se
#         borra: queda como jennymakeup_anterior_<fecha> y uploads.anterior-<fecha>.
#
# Sobre la real, el orden está pensado para que un corte a mitad de camino no deje el sitio a medias:
#   1. Antes de tocar nada se comprueba que haya lugar en el disco (es compartido con los otros sitios).
#   2. La base y las fotos de la copia se preparan AL LADO de las que están en uso, con el sitio andando.
#      Si algo falla acá, se borra lo preparado y el sitio ni se enteró.
#   3. Recién entonces se apaga el sitio y se cambian los nombres: las dos bases en una sola transacción y
#      las dos carpetas de fotos. Son segundos.
#   4. Se prende el sitio y se espera que responda. Si cualquier paso de 3 o 4 falla, se deshace: vuelven la
#      base y las fotos de antes y el sitio se prende con ellas. Si ni eso se puede, dice exactamente qué
#      quedó cómo y con qué comandos seguir.
#
# El contenido de una copia lo escribe la aplicación: se restaura entrando a PostgreSQL como `jennymakeup`, el
# dueño de la base, y nunca como superusuario. `postgres` solo crea, renombra y borra bases.
set -Eeuo pipefail
umask 077

RAIZ="${JEN_RAIZ:-}"
COPIAS="$RAIZ/var/backups/jennymakeup"
DATOS="$RAIZ/var/lib/jennymakeup"
APP="$RAIZ/var/www/jennymakeup"
CONF="$RAIZ/etc/jennymakeup/instalacion.conf"
BASE=jennymakeup
DUENO=jennymakeup
PUERTO=3300
# Lo que tiene que quedar libre después de restaurar: el disco es el mismo de los otros sitios y de PostgreSQL.
MARGEN_MB="${JEN_MARGEN_MB:-2048}"
UN_DIA=86400
ESPERA_SALUD="${JEN_ESPERA_SALUD:-60}"
# shellcheck source=/dev/null
[[ -r $CONF ]] && . "$CONF"

decir() { printf '%s\n' "$*" || true; }
detener() { decir "DETENIDO: $*" >&2; exit 1; }
admin() { runuser -u postgres -- psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
# Como el dueño de la base. El límite de tiempo por consulta del rol es para la aplicación, no para esto.
como_dueno() { runuser -u "$DUENO" -- env PGOPTIONS='-c statement_timeout=0' "$@"; }

[[ $(id -u) == 0 ]] || detener "hay que correrlo con sudo."
cd /

cual=${1:-}
[[ -n $cual ]] || detener "falta decir qué copia: 'ultima' o un nombre como 2027-01-15_052700 (ver exportar-backup.sh lista)."
shift
real=0 con_fotos=0
for opcion in "$@"; do
  case $opcion in
    --sobre-la-real) real=1; con_fotos=1 ;;
    --con-fotos) con_fotos=1 ;;
    *) detener "opción desconocida: $opcion" ;;
  esac
done

if [[ $cual == ultima ]]; then
  copia=$(find "$COPIAS/copias" -mindepth 2 -maxdepth 2 -name LISTO -printf '%h\n' 2>/dev/null | sort | tail -n 1)
else
  [[ $cual =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}_[0-9]{6}$ ]] || detener "nombre de copia no válido: $cual"
  copia="$COPIAS/copias/$cual"
fi
[[ -n $copia && -e $copia/LISTO ]] || detener "no existe esa copia completa."
( cd "$copia" && sha256sum --quiet -c SHA256SUMS ) || detener "las huellas de la copia no coinciden: no se restaura."

sello=$(date '+%Y%m%d_%H%M%S')
decir "Copia: ${copia##*/}  ($(sed -n 's/^archivos=//p' "$copia/fotos.txt") fotos)"

# pg_restore de la misma versión que la base: si hubiera dos PostgreSQL instalados, no se mezclan.
version=$(admin -d postgres -c 'SHOW server_version_num')
PG_RESTORE="$RAIZ/usr/lib/postgresql/${version%????}/bin/pg_restore"
[[ -x $PG_RESTORE ]] || PG_RESTORE=pg_restore

# --- Lo que dejó una restauración anterior ------------------------------------------------------------
# Una base «jennymakeup_nueva_…» solo existe mientras dura una restauración sobre la real: si hay una de hace
# más de un día, es de una corrida que se cortó, y se borra. Las demás se guardaron a propósito: se listan.
ahora=$(date +%s)
while IFS= read -r otra; do
  if [[ $otra =~ ^${BASE}_nueva_([0-9]{8})_([0-9]{6})$ ]]; then
    de_cuando=$(date -d "${BASH_REMATCH[1]} ${BASH_REMATCH[2]:0:2}:${BASH_REMATCH[2]:2:2}:${BASH_REMATCH[2]:4:2}" +%s 2>/dev/null || echo "$ahora")
    if (( ahora - de_cuando > UN_DIA )); then
      decir "Se borra la base «$otra», que quedó de una restauración interrumpida."
      admin -d postgres -c "DROP DATABASE IF EXISTS $otra WITH (FORCE)" || decir "ATENCIÓN: no se pudo borrar «$otra»." >&2
    fi
  elif [[ $otra =~ ^${BASE}_(restaurada|anterior)_[0-9_]+$ ]]; then
    decir "De una restauración anterior sigue guardada la base «$otra» (para borrarla: sudo -u postgres psql -c 'DROP DATABASE $otra')."
  fi
done < <(admin -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE '${BASE}\_%' AND pg_get_userbyid(datdba) = '$DUENO' ORDER BY 1")

# --- ¿Hay lugar? --------------------------------------------------------------------------------------
# La base restaurada ocupa más o menos lo que la que está en uso (o, si no hay, varias veces el volcado
# comprimido), y las fotos se copian enteras.
en_mb() { echo $(( ($1 + 1048575) / 1048576 )); }
libre_mb() { df -Pm "$1" | awk 'NR==2 {print $4}'; }
disco_de() { df -P "$1" | awk 'NR==2 {print $1}'; }
bytes_base=$(admin -d postgres -c "SELECT coalesce((SELECT pg_database_size(oid) FROM pg_database WHERE datname = '$BASE'), 0)")
bytes_volcado=$(( $(stat -c %s "$copia/base.dump") * 5 ))
(( ${bytes_base:-0} > bytes_volcado )) && bytes_volcado=$bytes_base
pide_base=$(( $(en_mb "$bytes_volcado") + 16 ))
pide_fotos=0
(( con_fotos )) && pide_fotos=$(en_mb "$(sed -n 's/^bytes=//p' "$copia/fotos.txt")")
donde_pg="$RAIZ$(admin -d postgres -c 'SHOW data_directory')"
[[ $donde_pg != "$RAIZ" && -d $donde_pg ]] || donde_pg=$DATOS
sin_lugar() { detener "no hay lugar en el disco para restaurar. Hacen falta $pide_base MB para la base y $pide_fotos MB para las fotos, y además tienen que quedar $MARGEN_MB MB libres (el disco es compartido con los otros sitios). $1 No se cambió nada."; }
if [[ $(disco_de "$donde_pg") == "$(disco_de "$DATOS")" ]]; then
  hay=$(libre_mb "$DATOS")
  (( hay >= pide_base + pide_fotos + MARGEN_MB )) || sin_lugar "Hay $hay MB libres."
else
  hay=$(libre_mb "$donde_pg")
  (( hay >= pide_base + MARGEN_MB )) || sin_lugar "En el disco de PostgreSQL hay $hay MB libres."
  hay=$(libre_mb "$DATOS")
  (( hay >= pide_fotos + MARGEN_MB )) || sin_lugar "En el disco de las fotos hay $hay MB libres."
fi

# --- Lo que hay que deshacer si algo falla --------------------------------------------------------------
nueva="" anterior="" fotos_nuevas="" fotos_anteriores=""
apagado=0 base_cambiada=0 fotos_guardadas=0 fotos_puestas=0

# El sitio tiene que estar andando si hay una versión publicada y el servicio está habilitado (lo mismo que mira
# el control de salud). En un servidor recién instalado, sin versión publicada, no hay nada que prender.
tiene_que_andar() { [[ -e $APP/current/server.js && $(systemctl is-enabled jennymakeup.service 2>/dev/null) == enabled ]]; }
prender_y_esperar() {
  systemctl reset-failed jennymakeup.service 2> /dev/null || true
  systemctl start jennymakeup.service || return 1
  local limite=$(( $(date +%s) + ESPERA_SALUD ))
  while true; do
    if curl -fsS -o /dev/null --max-time 3 "http://127.0.0.1:$PUERTO/api/salud/" 2> /dev/null; then return 0; fi
    (( $(date +%s) < limite )) || return 1
    sleep 2
  done
}
# Lo que se preparó en esta corrida y no llegó a usarse. Solo con los nombres exactos que arma este script.
borrar_lo_preparado() {
  if [[ $nueva =~ ^${BASE}_(nueva|restaurada)_[0-9]{8}_[0-9]{6}$ ]]; then
    admin -d postgres -c "DROP DATABASE IF EXISTS $nueva WITH (FORCE)" || decir "ATENCIÓN: no se pudo borrar la base «$nueva»." >&2
  fi
  if [[ $fotos_nuevas =~ ^$DATOS/(uploads\.nueva|restauradas)-[0-9]{8}_[0-9]{6}$ && -d $fotos_nuevas ]]; then
    rm -rf -- "$fotos_nuevas" || decir "ATENCIÓN: no se pudo borrar $fotos_nuevas." >&2
  fi
}
# Vuelve atrás, en orden inverso, lo que se haya llegado a cambiar. Cada cosa que logra deshacer la da de baja:
# lo que al final siga anotado es lo que quedó cambiado.
deshacer() {
  decir ""
  decir "La restauración falló con el sitio apagado. Se vuelve a dejar todo como estaba…"
  systemctl stop jennymakeup.service 2> /dev/null || true
  if (( fotos_puestas )) && mv -T "$DATOS/uploads" "$fotos_nuevas"; then fotos_puestas=0; fi
  if (( fotos_guardadas && ! fotos_puestas )) && mv -T "$fotos_anteriores" "$DATOS/uploads"; then fotos_guardadas=0; fi
  if (( base_cambiada )); then
    admin -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('$BASE', '$anterior') AND pid <> pg_backend_pid()" > /dev/null || true
    if admin -d postgres -1 -c "ALTER DATABASE $BASE RENAME TO $nueva" -c "ALTER DATABASE $anterior RENAME TO $BASE"; then base_cambiada=0; fi
  fi
  if (( ! fotos_puestas && ! fotos_guardadas && ! base_cambiada )); then
    borrar_lo_preparado
    if ! tiene_que_andar; then
      decir "Quedó todo como antes de empezar: la base y las fotos son las que estaban (el sitio ya estaba apagado y así sigue)."
      return 0
    fi
    if prender_y_esperar; then
      apagado=0
      decir "Quedó todo como antes de empezar: la base y las fotos son las que estaban, y el sitio volvió a responder."
      return 0
    fi
  fi
  como_quedo
}
# No se pudo deshacer del todo: qué hay y cómo seguir a mano.
como_quedo() {
  {
    decir ""
    decir "ATENCIÓN: NO SE PUDO DEJAR TODO COMO ESTABA. Así quedó:"
    decir "  · El sitio: jennymakeup.service está «$(systemctl is-active jennymakeup.service 2> /dev/null || true)»."
    if (( base_cambiada )); then
      decir "  · La base «$BASE» es la de la copia. La que estaba en uso se llama «$anterior»."
    else
      decir "  · La base «$BASE» es la que estaba en uso antes de empezar."
    fi
    if (( fotos_puestas )); then
      decir "  · $DATOS/uploads tiene las fotos de la copia. Las que estaban en uso están en $fotos_anteriores."
    elif (( fotos_guardadas )); then
      decir "  · $DATOS/uploads NO existe. Las fotos que estaban en uso están en $fotos_anteriores."
    else
      decir "  · $DATOS/uploads tiene las fotos que estaban en uso antes de empezar."
    fi
    decir "Para volver a como estaba antes de la restauración, en este orden:"
    decir "    sudo systemctl stop jennymakeup.service"
    (( fotos_puestas )) && decir "    sudo mv -T $DATOS/uploads $fotos_nuevas"
    (( fotos_guardadas )) && decir "    sudo mv -T $fotos_anteriores $DATOS/uploads"
    (( base_cambiada )) && decir "    sudo -u postgres psql -1 -c 'ALTER DATABASE $BASE RENAME TO $nueva' -c 'ALTER DATABASE $anterior RENAME TO $BASE'"
    decir "    sudo systemctl start jennymakeup.service"
    decir "    sudo journalctl -u jennymakeup.service -n 100 --no-pager     (si no arranca, acá dice por qué)"
  } >&2
  logger -t jennymakeup-restaurar -p user.err "La restauración sobre la real falló y no se pudo deshacer del todo: el sitio puede estar apagado" 2> /dev/null || true
}
al_salir() {
  local codigo=$?
  trap - EXIT
  set +e
  if (( codigo != 0 )); then
    if (( apagado )); then
      deshacer
    elif [[ -n $nueva || -n $fotos_nuevas ]]; then
      borrar_lo_preparado
      decir "La restauración falló antes de tocar nada de lo que está en uso: la base y las fotos del sitio quedaron como estaban." >&2
    fi
  fi
  exit "$codigo"
}
trap al_salir EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

crear_y_restaurar() {
  local destino=$1
  admin -d postgres -c "CREATE DATABASE $destino OWNER $DUENO TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'"
  admin -d postgres -c "REVOKE CONNECT ON DATABASE $destino FROM PUBLIC"
  como_dueno "$PG_RESTORE" -U "$DUENO" --no-owner --exit-on-error -d "$destino" < "$copia/base.dump"
}

if (( ! real )); then
  nueva="${BASE}_restaurada_$sello"
  (( con_fotos )) && fotos_nuevas="$DATOS/restauradas-$sello"
  crear_y_restaurar "$nueva"
  decir "Base restaurada en «$nueva». La base del sitio no se tocó."
  decir "  Para mirarla:  sudo -u $DUENO psql -d $nueva"
  decir "  Para borrarla: sudo -u postgres psql -c 'DROP DATABASE $nueva'"
  if (( con_fotos )); then
    rsync -a "$copia/fotos/" "$fotos_nuevas/"
    decir "Fotos copiadas en $fotos_nuevas (solo root puede leerlas)."
  fi
  exit 0
fi

# --- Sobre la base real -----------------------------------------------------------------------------
decir ""
decir "Esto REEMPLAZA la base y las fotos del sitio por las de la copia ${copia##*/}."
decir "Todo lo cargado después de esa copia deja de verse (queda guardado aparte, no se borra)."
decir "El sitio va a estar apagado unos segundos, mientras se hace el cambio."
decir ""
printf 'Para seguir escribí exactamente:  RESTAURAR %s\n> ' "$BASE"
read -r respuesta < "${JEN_TTY:-/dev/tty}" || respuesta=""
[[ $respuesta == "RESTAURAR $BASE" ]] || detener "confirmación no recibida. No se cambió nada."

# Mientras dura, ni copias (borrarían o cambiarían lo que se está leyendo) ni publicaciones (reinician el sitio).
if [[ -f $COPIAS/.candado && ! -L $COPIAS/.candado ]]; then
  exec 9< "$COPIAS/.candado"
  flock -n 9 || detener "hay una copia de seguridad en curso. Esperá a que termine y repetí. No se cambió nada."
fi
if [[ -f $APP/.candado && ! -L $APP/.candado ]]; then
  exec 8< "$APP/.candado"
  flock -n 8 || detener "hay una publicación en curso. Esperá a que termine (bash ops/estado.sh) y repetí. No se cambió nada."
fi

# Primero todo se prepara aparte: si la copia falla a mitad de camino, lo que está en uso sigue intacto.
nueva="${BASE}_nueva_$sello"
anterior="${BASE}_anterior_$sello"
fotos_nuevas="$DATOS/uploads.nueva-$sello"
fotos_anteriores="$DATOS/uploads.anterior-$sello"
crear_y_restaurar "$nueva"
decir "Base de la copia restaurada aparte."
mkdir "$fotos_nuevas"
rsync -a "$copia/fotos/" "$fotos_nuevas/"
mkdir -p "$fotos_nuevas/publicas" "$fotos_nuevas/privadas"
# Mismos permisos que deja la instalación: las fotos son solo de la aplicación.
chown -R "$DUENO:$DUENO" "$fotos_nuevas"
chmod -R u=rwX,go= "$fotos_nuevas"
decir "Fotos de la copia preparadas aparte. Apagando el sitio para hacer el cambio…"

# Desde acá no se corta por cerrar la terminal o perder la conexión: son segundos y tiene que terminar.
trap '' HUP INT TERM
apagado=1
systemctl stop jennymakeup.service
admin -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ('$BASE', '$nueva') AND pid <> pg_backend_pid()" > /dev/null
# Las conexiones tardan un instante en cerrarse, y con una abierta no se puede cambiar el nombre.
for _ in 1 2 3 4 5 6 7 8 9 10; do
  [[ $(admin -d postgres -c "SELECT count(*) FROM pg_stat_activity WHERE datname IN ('$BASE', '$nueva') AND pid <> pg_backend_pid()") == 0 ]] && break
  sleep 0.5
done
# Una sola transacción: o cambian los dos nombres, o ninguno.
admin -d postgres -1 \
  -c "ALTER DATABASE $BASE RENAME TO $anterior" \
  -c "ALTER DATABASE $nueva RENAME TO $BASE" \
  -c "ALTER DATABASE $BASE CONNECTION LIMIT 15" \
  -c "REVOKE CONNECT ON DATABASE $BASE FROM PUBLIC"
base_cambiada=1
decir "Base cambiada. La anterior quedó como «$anterior»."

if [[ -d $DATOS/uploads ]]; then
  mv -T "$DATOS/uploads" "$fotos_anteriores"
  fotos_guardadas=1
fi
mv -T "$fotos_nuevas" "$DATOS/uploads"
fotos_puestas=1
decir "Fotos cambiadas. Las anteriores quedaron en $fotos_anteriores."

if tiene_que_andar; then
  prender_y_esperar || detener "el sitio no respondió con los datos restaurados."
  decir "El sitio volvió a responder con los datos restaurados."
else
  decir "No hay ninguna versión publicada (o el servicio está deshabilitado): el sitio queda apagado, como estaba."
fi
apagado=0
decir "Cuando confirmes que está bien, se puede borrar lo de antes:"
decir "  sudo -u postgres psql -c 'DROP DATABASE $anterior'"
decir "  sudo rm -rf $fotos_anteriores"
