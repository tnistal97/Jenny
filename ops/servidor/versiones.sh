#!/usr/bin/env bash
# Parte del despliegue que corre EN el servidor, como el usuario `jennymakeup-deploy`. No se instala:
# ops/desplegar.sh, ops/volver.sh y ops/estado.sh la mandan por ssh cada vez, así siempre es la del repositorio.
#
#   versiones.sh lanzar <trabajo> publicar <archivo.tar.gz> <sha256> <id> [--sin-backup]
#   versiones.sh lanzar <trabajo> volver [<id>]     sin id: la versión que estaba antes de la actual
#   versiones.sh en-curso                           sale con 7 si hay una publicación o una vuelta atrás en marcha
#   versiones.sh contenido                          de dónde sale lo que muestra el sitio: «panel» o «repositorio»
#   versiones.sh estado
#
# `lanzar` deja el trabajo corriendo en una sesión propia, desprendido de la conexión SSH, y va mostrando su
# registro (registro/<trabajo>.log). Si la conexión se corta, el trabajo sigue hasta terminar, incluida la
# vuelta a la versión anterior si la nueva no anda; `estado` muestra después cómo terminó. De a uno: mientras
# hay un trabajo en marcha, el siguiente se niega sin tocar nada (código 7).
#
# Solo toca /var/www/jennymakeup y el servicio jennymakeup.service (con los permisos mínimos de sudo que
# dejó la instalación). Nada de nginx, PostgreSQL ni de los otros sitios.
set -Eeuo pipefail
umask 022

RAIZ="${JEN_RAIZ:-}"
APP="$RAIZ/var/www/jennymakeup"
REGISTRO="$APP/registro"
CANDADO="$APP/.candado"
GUION="${BASH_SOURCE[0]:-}"
LIB=/usr/local/lib/jennymakeup
DOMINIO=jennymakeup.com
PUERTO=3300
RUTA_SALUD="${JEN_RUTA_SALUD:-/api/salud/}"
ESPERA_SALUD="${JEN_ESPERA_SALUD:-90}"
CONSERVAR=5
CONSERVAR_REGISTROS=20
MINIMO_DISCO_MB=1024
MINIMO_MEMORIA_MB=400
# shellcheck source=/dev/null
[[ -r $RAIZ/etc/jennymakeup/instalacion.conf ]] && . "$RAIZ/etc/jennymakeup/instalacion.conf"

decir() { printf '%s\n' "$*"; }
detener() { decir "DETENIDO: $1" >&2; exit "${2:-1}"; }
anotar() { printf '%s %s\n' "$(date '+%F %T')" "$*" >> "$APP/historial.log"; }
actual() { local destino; destino=$(readlink "$APP/current" 2>/dev/null) || return 0; basename "$destino"; }
id_valido() { [[ $1 =~ ^[0-9]{8}-[0-9]{6}-[0-9a-z-]+$ ]]; }

# Cambio atómico: el enlace nuevo se arma aparte y reemplaza al anterior con un solo rename.
activar() {
  ln -sfn "releases/$1" "$APP/current.nuevo"
  mv -Tf "$APP/current.nuevo" "$APP/current"
}

sana() { curl -fsS -o /dev/null --max-time 5 "http://127.0.0.1:$PUERTO$RUTA_SALUD" 2>/dev/null; }

# Reinicia y espera a que responda. Devuelve 1 si no lo logra.
reiniciar_y_esperar() {
  # systemd deja de arrancar un servicio que arrancó 5 veces en 10 minutos (StartLimitBurst) y cuenta también los
  # reinicios a propósito: sin poner la cuenta en cero, publicar varias veces seguidas dejaría el sitio apagado.
  sudo -n systemctl reset-failed jennymakeup.service || true
  sudo -n systemctl restart jennymakeup.service || return 1
  local limite=$(( $(date +%s) + ESPERA_SALUD )) estado
  while true; do
    estado=$(systemctl is-active jennymakeup.service 2>/dev/null || true)
    # `failed`: las migraciones o el arranque fallaron; no tiene sentido seguir esperando.
    [[ $estado == failed ]] && return 1
    if [[ $estado == active ]] && sana; then return 0; fi
    # El límite se mira después de probar: siempre hay al menos un intento.
    (( $(date +%s) < limite )) || return 1
    sleep 2
  done
}

# El sitio completo, pasando por nginx, sin depender del DNS: se le habla a este mismo servidor.
https_ok() {
  [[ -e $RAIZ/etc/nginx/sites-enabled/$DOMINIO ]] || { decir "   (nginx todavía no tiene el sitio: se omite la prueba por HTTPS)"; return 0; }
  grep -q 'listen 443' "$RAIZ/etc/nginx/sites-enabled/$DOMINIO" || { decir "   (el sitio todavía no tiene HTTPS: se omite esa prueba)"; return 0; }
  local codigo
  codigo=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$DOMINIO:443:127.0.0.1" "https://$DOMINIO/" 2>/dev/null || true)
  [[ $codigo == 200 ]] || { decir "   https://$DOMINIO/ respondió «$codigo»"; return 1; }
}

podar() {
  local ahora anterior n=0 carpeta nombre
  ahora=$(actual)
  anterior=$(cat "$APP/.anterior" 2>/dev/null || true)
  while IFS= read -r carpeta; do
    nombre=$(basename "$carpeta")
    id_valido "$nombre" || continue
    n=$(( n + 1 ))
    if (( n > CONSERVAR )) && [[ $nombre != "$ahora" && $nombre != "$anterior" ]]; then
      decir "   se borra la versión vieja $nombre"
      rm -rf -- "$carpeta"
    fi
  done < <(find "$APP/releases" -mindepth 1 -maxdepth 1 -type d | sort -r)
  # Restos de extracciones interrumpidas y paquetes ya usados.
  find "$APP/releases" -mindepth 1 -maxdepth 1 -type d -name '*.parcial' -mmin +60 -exec rm -rf -- {} +
  find "$APP/entrada" -type f -mmin +1440 -delete 2>/dev/null || true
  local registro
  while IFS= read -r registro; do
    rm -f -- "$registro" "${registro%.log}.codigo"
  done < <(find "$REGISTRO" -maxdepth 1 -name '*.log' 2>/dev/null | sort | head -n "-$CONSERVAR_REGISTROS")
}

publicar() {
  local archivo=$RAIZ$1 huella=$2 id=$3 sin_backup=${4:-}
  id_valido "$id" || detener "identificador de versión no válido: $id"
  [[ $archivo == "$APP/entrada/"* && -f $archivo ]] || detener "no está el paquete en $APP/entrada."
  [[ ! -e $APP/releases/$id ]] || detener "la versión $id ya existe."

  decir "1. Comprobando la huella del paquete…"
  local real
  real=$(sha256sum "$archivo" | cut -d' ' -f1)
  if [[ $real != "$huella" ]]; then
    rm -f -- "$archivo"
    detener "la huella no coincide (esperada $huella, llegó $real). El paquete se descartó y no se cambió nada." 3
  fi

  local disco memoria
  disco=$(df -Pm "$APP" | awk 'NR==2 {print $4}')
  (( disco >= MINIMO_DISCO_MB )) || detener "quedan ${disco} MB de disco (mínimo ${MINIMO_DISCO_MB}). No se publica."
  memoria=$(awk '/^MemAvailable:/ {print int($2/1024)}' "${JEN_MEMINFO:-/proc/meminfo}")
  (( memoria >= MINIMO_MEMORIA_MB )) || detener "hay ${memoria} MB de memoria disponible (mínimo ${MINIMO_MEMORIA_MB}): publicar ahora podría afectar a los otros sitios."

  decir "2. Extrayendo en releases/$id…"
  local contenido
  contenido=$(tar -tzf "$archivo") || detener "el paquete no se puede leer."
  if grep -Eq '^/|(^|/)\.\.(/|$)' <<< "$contenido"; then detener "el paquete trae rutas fuera de su carpeta."; fi
  local parcial="$APP/releases/$id.parcial"
  rm -rf -- "$parcial"
  mkdir -p "$parcial"
  tar -xzf "$archivo" -C "$parcial" --no-same-owner
  [[ -f $parcial/server.js && -f $parcial/VERSION.json && -f $parcial/scripts/migrate.mjs ]] || { rm -rf -- "$parcial"; detener "el paquete está incompleto."; }
  # La aplicación y nginx solo leen.
  chmod -R u=rwX,go=rX "$parcial"
  mv "$parcial" "$APP/releases/$id"
  rm -f -- "$archivo"

  local anterior
  anterior=$(actual)
  touch "$APP/.desplegando"

  decir "3. Copia de seguridad previa…"
  if [[ -z $anterior ]]; then
    decir "   (primera publicación: todavía no hay datos que copiar)"
  elif [[ $sin_backup == --sin-backup ]]; then
    decir "   omitida a pedido (--sin-backup)"
  elif ! sudo -n systemctl start jennymakeup-backup.service; then
    rm -rf -- "${APP:?}/releases/$id"
    detener "la copia de seguridad previa falló: no se publica. (journalctl -u jennymakeup-backup.service)"
  else
    decir "   hecha"
  fi

  decir "4. Activando $id (antes: ${anterior:-ninguna})…"
  activar "$id"
  anotar "publicar $id (antes: ${anterior:-ninguna})"

  decir "5. Reiniciando y esperando que responda (hasta ${ESPERA_SALUD}s; acá corren las migraciones)…"
  if reiniciar_y_esperar && https_ok; then
    [[ -n $anterior ]] && printf '%s\n' "$anterior" > "$APP/.anterior"
    anotar "publicada $id"
    podar
    decir "PUBLICADA: $id"
    return 0
  fi

  decir "   La versión nueva no respondió bien. Últimas líneas del servicio:"
  sudo -n journalctl -u jennymakeup.service -n 200 --no-pager 2>/dev/null | tail -n 25 || true
  if [[ -n $anterior ]]; then
    decir "6. Volviendo a $anterior…"
    activar "$anterior"
    anotar "falló $id: se vuelve a $anterior"
    if reiniciar_y_esperar; then
      detener "la versión $id no arrancó; el sitio quedó funcionando con la anterior ($anterior). Si la versión nueva llegó a aplicar migraciones, siguen aplicadas." 4
    fi
    detener "la versión $id no arrancó y la anterior ($anterior) TAMPOCO responde. Hay que mirar el servidor ya: journalctl -u jennymakeup.service -n 100" 5
  fi
  sudo -n systemctl stop jennymakeup.service || true
  rm -f "$APP/current"
  anotar "falló $id (primera publicación)"
  detener "la primera versión no arrancó. El servicio quedó apagado y no hay sitio publicado." 4
}

volver() {
  local destino=${1:-} origen
  origen=$(actual)
  [[ -n $origen ]] || detener "no hay ninguna versión publicada."
  [[ -n $destino ]] || destino=$(cat "$APP/.anterior" 2>/dev/null || true)
  [[ -n $destino ]] || detener "no hay registro de una versión anterior. Elegí una de: $(find "$APP/releases" -mindepth 1 -maxdepth 1 -type d -printf '%f ' | sort)"
  if ! id_valido "$destino" || [[ ! -f $APP/releases/$destino/server.js ]]; then detener "no existe la versión «$destino»."; fi
  [[ $destino != "$origen" ]] || detener "«$destino» ya es la versión publicada."

  touch "$APP/.desplegando"
  decir "Volviendo de $origen a $destino…"
  decir "(La base no cambia: las migraciones que aplicó $origen siguen aplicadas.)"
  activar "$destino"
  anotar "volver a $destino (desde $origen)"
  if reiniciar_y_esperar && https_ok; then
    printf '%s\n' "$origen" > "$APP/.anterior"
    anotar "vuelta a $destino: lista"
    decir "LISTO: el sitio corre con $destino."
    return 0
  fi
  decir "La versión $destino no respondió. Se deja la que estaba ($origen)."
  activar "$origen"
  anotar "falló volver a $destino: sigue $origen"
  reiniciar_y_esperar || detener "tampoco responde $origen. Hay que mirar el servidor ya: journalctl -u jennymakeup.service -n 100" 5
  detener "no se pudo volver a $destino; el sitio sigue con $origen." 4
}

# Una vez hecha la carga inicial, el contenido y los permisos de las fotos viven en la base. Lo dice la aplicación, y solo desde
# acá adentro. Si está publicada y no contesta, no se adivina: se detiene.
contenido() {
  [[ -n $(actual) ]] || { decir repositorio; return 0; }
  local respuesta
  respuesta=$(curl -fsS --max-time 10 "http://127.0.0.1:$PUERTO$RUTA_SALUD" 2>/dev/null || true)
  case $respuesta in
    *'"contenido":"panel"'*) decir panel ;;
    *'"contenido":"repositorio"'*) decir repositorio ;;
    *) detener "el sitio publicado no contesta, y sin eso no se sabe si el contenido ya se maneja desde el panel. Mirá cómo está: bash ops/estado.sh" 9 ;;
  esac
}

# Los otros sitios del servidor: los nombres que atiende nginx y no son el nuestro.
otros_sitios() {
  local archivo
  for archivo in "$RAIZ"/etc/nginx/sites-enabled/* "$RAIZ"/etc/nginx/conf.d/*.conf; do
    [[ -r $archivo && $(basename "$archivo") != "$DOMINIO" ]] || continue
    { sed 's/#.*//' "$archivo" | tr '\n' ' ' | grep -oE 'server_name[[:space:]]+[^;]+' | sed 's/^server_name//'; } || true
  done | tr -s '[:space:]' '\n' | { grep -E '^[A-Za-z0-9-]+([.][A-Za-z0-9-]+)+$' || true; } | sort -u
}

estado() {
  local ahora
  ahora=$(actual)
  decir "== Versión publicada"
  if [[ -n $ahora ]]; then
    decir "   $ahora"
    grep -E '"(version|commit|fecha)"' "$APP/current/VERSION.json" 2>/dev/null | sed 's/^ */   /' || true
  else
    decir "   ninguna"
  fi
  decir "== Versiones guardadas (la anterior: $(cat "$APP/.anterior" 2>/dev/null || echo '—'))"
  find "$APP/releases" -mindepth 1 -maxdepth 1 -type d -printf '   %f\n' 2>/dev/null | sort -r
  decir "== Servicio"
  decir "   jennymakeup.service: $(systemctl is-active jennymakeup.service 2>/dev/null || true)"
  systemctl show jennymakeup.service -p ActiveEnterTimestamp -p NRestarts -p MemoryCurrent 2>/dev/null | sed 's/^/   /' || true
  if sana; then decir "   $RUTA_SALUD: responde"; else decir "   $RUTA_SALUD: NO responde"; fi
  if https_ok; then decir "   https://$DOMINIO/ (desde el servidor): bien"; fi
  decir "== Tareas programadas"
  systemctl list-timers 'jennymakeup-*' --no-pager 2>/dev/null | sed 's/^/   /' || true
  decir "== Copias de seguridad"
  sudo -n "$LIB/exportar-backup.sh" lista 2>/dev/null | sed 's/^/   /' || decir "   (no se pudieron consultar)"
  decir "== Última publicación o vuelta atrás"
  local ultimo="" registro trabajo
  # Los intentos que se negaron porque había otra en marcha (código 7) no cuentan: no cambiaron nada.
  while IFS= read -r registro; do
    [[ $(cat "${registro%.log}.codigo" 2>/dev/null) == 7 ]] && continue
    ultimo=$registro
    break
  done < <(find "$REGISTRO" -maxdepth 1 -name '*.log' 2>/dev/null | sort -r)
  if [[ -z $ultimo ]]; then
    decir "   ninguna todavía"
  else
    trabajo=$(basename "$ultimo" .log)
    if [[ -e $REGISTRO/$trabajo.codigo ]]; then
      case $(cat "$REGISTRO/$trabajo.codigo") in
        0) decir "   $trabajo: terminó bien" ;;
        3) decir "   $trabajo: el paquete llegó alterado y se descartó; no se cambió nada" ;;
        4) decir "   $trabajo: FALLÓ, y el sitio quedó con la versión anterior" ;;
        5) decir "   $trabajo: FALLÓ, Y LA VERSIÓN ANTERIOR TAMPOCO RESPONDE" ;;
        *) decir "   $trabajo: se detuvo sin publicar (código $(cat "$REGISTRO/$trabajo.codigo"))" ;;
      esac
    elif en_curso; then
      decir "   $trabajo: EN MARCHA ahora"
    else
      decir "   $trabajo: se interrumpió sin terminar (¿se reinició el servidor?). Conviene mirar la versión publicada, arriba"
    fi
    decir "   Últimas líneas de su registro:"
    tail -n 12 "$ultimo" | sed 's/^/   | /'
  fi
  decir "== Servidor"
  free -m 2>/dev/null | sed -n '1,3p' | sed 's/^/   /' || true
  df -h "$APP" 2>/dev/null | sed 's/^/   /' || true
  decir "== Los otros sitios del servidor (solo se miran)"
  local vecino
  while IFS= read -r vecino; do
    decir "   $vecino → $(curl -s -o /dev/null -w '%{http_code}' --max-time 5 --resolve "$vecino:443:127.0.0.1" "https://$vecino/" 2>/dev/null || echo 'sin respuesta')"
  done < <(otros_sitios)
  decir "== Últimos movimientos"
  tail -n 8 "$APP/historial.log" 2>/dev/null | sed 's/^/   /' || true
}

# ¿Hay una publicación o una vuelta atrás en marcha? (El candado lo tiene el trabajo mientras dura.)
en_curso() {
  [[ -e $CANDADO ]] || return 1
  ! ( exec 8< "$CANDADO"; flock -n 8 )
}
OCUPADO="ya hay una publicación o una vuelta atrás en marcha: esta no cambió nada. Para ver cómo va: bash ops/estado.sh"

# Muestra el registro de un trabajo a medida que se escribe, hasta que termina, y sale con su código.
seguir() {
  local trabajo=$1 pid=$2 registro="$REGISTRO/$1.log" fin="$REGISTRO/$1.codigo" visto=0 total terminado=0
  while true; do
    if [[ -e $fin ]] || ! kill -0 "$pid" 2>/dev/null; then terminado=1; fi
    total=$(wc -c < "$registro")
    if (( total > visto )); then
      tail -c "+$(( visto + 1 ))" "$registro" | head -c "$(( total - visto ))"
      visto=$total
    fi
    (( terminado )) && break
    sleep 1
  done
  [[ -e $fin ]] || { sleep 1; [[ -e $fin ]] || detener "el trabajo $trabajo se interrumpió sin terminar. Mirá cómo quedó: bash ops/estado.sh"; }
  return "$(cat "$fin")"
}

lanzar() {
  local trabajo=${1:-}
  [[ $trabajo =~ ^[0-9]{8}-[0-9]{6}-[0-9a-f]+$ ]] || detener "identificador de trabajo no válido: $trabajo"
  [[ -f $GUION ]] || detener "lanzar necesita que este guion esté guardado en un archivo del servidor."
  shift
  mkdir -p "$REGISTRO"
  chmod 700 "$REGISTRO"
  : > "$REGISTRO/$trabajo.log"
  # Sesión propia, sin terminal y sin nada atado a la conexión: si se corta, el trabajo no se entera.
  setsid bash "$GUION" trabajar "$trabajo" "$@" < /dev/null >> "$REGISTRO/$trabajo.log" 2>&1 &
  seguir "$trabajo" $!
}

# El trabajo en sí. Lo arranca `lanzar`; no se llama a mano.
trabajar() {
  local orden=${2:-}
  FIN="$REGISTRO/$1.codigo"
  shift 2
  trap '' HUP PIPE
  # Pase lo que pase, queda anotado con qué código terminó: lo leen `seguir` y `estado`.
  trap 'codigo=$?; rm -f -- "$APP/.desplegando" "$GUION"; printf "%s\n" "$codigo" > "$FIN.tmp" && mv -f "$FIN.tmp" "$FIN"' EXIT
  exec 8>> "$CANDADO"
  if ! flock -n 8; then
    # El paquete que subió este intento no se usa: se descarta.
    if [[ $orden == publicar && ${1:-} == /* && $RAIZ$1 == "$APP/entrada/"* ]]; then rm -f -- "$RAIZ$1"; fi
    detener "$OCUPADO" 7
  fi
  case $orden in
    publicar) [[ $# -ge 3 ]] || detener "uso: publicar <archivo> <sha256> <id> [--sin-backup]"; publicar "$@" ;;
    volver) volver "$@" ;;
    *) detener "uso: versiones.sh lanzar <trabajo> publicar|volver …" ;;
  esac
}

[[ -d $APP/releases ]] || detener "no existe $APP/releases: falta correr ops/instalar.sh en el servidor."
orden=${1:-}
[[ $# -gt 0 ]] && shift
case $orden in
  lanzar) lanzar "$@" ;;
  trabajar) trabajar "$@" ;;
  en-curso) if en_curso; then detener "$OCUPADO" 7; fi ;;
  contenido) contenido ;;
  estado) estado ;;
  *) detener "uso: versiones.sh lanzar|en-curso|contenido|estado" ;;
esac
