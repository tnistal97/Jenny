#!/usr/bin/env bash
# Prepara el servidor para Jenny Rojas Makeup, aislado de todo lo demás que corre ahí.
#
# Lo corre quien administra el servidor, con sudo (pide su contraseña):
#
#   sudo bash instalar.sh --simular     muestra cada paso sin cambiar nada
#   sudo bash instalar.sh               instala
#   sudo bash instalar.sh --sin-certificado   deja todo listo menos el certificado y el sitio HTTPS
#
# Se puede repetir: lo que ya está bien se deja como está. Nunca sobrescribe un archivo distinto sin
# guardar antes una copia en /etc/jennymakeup/respaldos/<fecha>/.
#
# REGLA: en este servidor funcionan los sitios de otros negocios. Este script no instala paquetes, no toca
# el firewall, PM2, sshd, la configuración general de nginx ni la de PostgreSQL, y no reinicia nada que no
# sea jennymakeup.service. Ante cualquier duda se detiene y explica.
# Cuáles son esos sitios no se escribe acá, porque este repositorio es público: el script los encuentra en la
# configuración de nginx y comprueba, después de cada recarga, que respondan igual que antes de empezar.
#
# Este sitio se publica con una cuenta propia, `jennymakeup-deploy`, que entra solo con las claves SSH que ya tiene
# la cuenta con la que se corre este script. Desde las cuentas de los otros sitios, sin la contraseña de sudo, no
# se puede leer ni cambiar nada de Jenny Rojas Makeup.
set -Eeuo pipefail
umask 022

# --- Dónde va cada cosa -------------------------------------------------------------------------------
RAIZ="${JEN_RAIZ:-}"                      # solo para las pruebas: prefijo de una raíz de mentira
AQUI="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DOMINIO=jennymakeup.com
USUARIO=jennymakeup             # con este corre la aplicación: sin shell, sin clave
DEPLOY="${SUDO_USER:-$(id -un)}" # la cuenta con la que se entró: de acá salen las claves SSH de la que publica
[[ $DEPLOY == root ]] && DEPLOY=deploy
PUBLICA=jennymakeup-deploy      # la cuenta que publica este sitio
CASA_PUBLICA=/home/$PUBLICA
BASE=jennymakeup
PUERTO=3300
APP=/var/www/jennymakeup
DATOS=/var/lib/jennymakeup
COPIAS=/var/backups/jennymakeup
ETC=/etc/jennymakeup
LIB=/usr/local/lib/jennymakeup
ACME=/var/www/letsencrypt
UNIDADES=/etc/systemd/system
SUDOERS=/etc/sudoers.d/jennymakeup
NGINX_DISPONIBLE=/etc/nginx/sites-available/$DOMINIO
NGINX_ACTIVO=/etc/nginx/sites-enabled/$DOMINIO
SOCKET_PG=/var/run/postgresql
SERVICIO_PG=postgresql@16-main
MINIMO_MEMORIA_MB=600
MINIMO_DISCO_MB=3072
SELLO=$(date '+%Y%m%d-%H%M%S')

SIMULAR=0 CON_CERTIFICADO=1
for opcion in "$@"; do
  case $opcion in
    --simular) SIMULAR=1 ;;
    --sin-certificado) CON_CERTIFICADO=0 ;;
    -h | --ayuda) sed -n '2,24p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "Opción desconocida: $opcion" >&2; exit 2 ;;
  esac
done

# --- Utilidades ---------------------------------------------------------------------------------------
AVISOS=()
N=0
paso() { N=$(( N + 1 )); printf '\n[%s] %s\n' "$N" "$*"; }
bien() { printf '    OK  %s\n' "$*"; }
nota() { printf '    ..  %s\n' "$*"; }
aviso() { printf '    !!  %s\n' "$*"; AVISOS+=("$*"); }
detener() {
  printf '\nDETENIDO en el paso %s: %s\n' "$N" "$*" >&2
  printf 'No se siguió adelante. Lo ya hecho es inofensivo y se puede repetir el script cuando esté resuelto.\n' >&2
  exit 1
}
trap 'detener "error inesperado en la línea $LINENO (comando: $BASH_COMMAND)"' ERR
# Todo lo que cambia algo pasa por acá: con --simular solo se muestra.
hacer() {
  if (( SIMULAR )); then printf '    [simular] %s\n' "$*"; else "$@"; fi
}
existe() { command -v "$1" > /dev/null 2>&1; }
codigo_de() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$1:$2:127.0.0.1" "$3" 2>/dev/null || true; }
admin() { runuser -u postgres -- psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
TEMPORAL=$(mktemp -d)
trap 'rm -rf "$TEMPORAL"' EXIT

# Reemplaza las @VARIABLES@ de una plantilla.
generar() {
  sed -e "s|@DOMINIO@|$DOMINIO|g" -e "s|@USUARIO@|$USUARIO|g" -e "s|@DEPLOY@|$PUBLICA|g" -e "s|@PUERTO@|$PUERTO|g" \
      -e "s|@APP@|$APP|g" -e "s|@DATOS@|$DATOS|g" -e "s|@COPIAS@|$COPIAS|g" -e "s|@ETC@|$ETC|g" -e "s|@LIB@|$LIB|g" \
      -e "s|@ACME@|$ACME|g" -e "s|@NODE@|$NODE|g" -e "s|@SYSTEMCTL@|$SYSTEMCTL|g" -e "s|@JOURNALCTL@|$JOURNALCTL|g" \
      -e "s|@ESCUCHA6_80@|$ESCUCHA6_80|g" -e "s|@ESCUCHA6_443@|$ESCUCHA6_443|g" -e "s|@AJENAS@|$AJENAS|g" "$1"
}

# instalar_archivo <origen> <destino> <modo> <dueño:grupo>
# Deja CAMBIO=1 si el archivo es nuevo o cambió. Si había uno distinto, primero lo guarda.
CAMBIO=0
instalar_archivo() {
  local origen=$1 destino=$2 modo=$3 dueno=$4 respaldo
  CAMBIO=0
  if [[ -e $RAIZ$destino ]] && cmp -s "$origen" "$RAIZ$destino"; then
    bien "$destino (sin cambios)"
  else
    if [[ -e $RAIZ$destino ]]; then
      respaldo="$ETC/respaldos/$SELLO/$(printf '%s' "$destino" | tr '/' '_')"
      aviso "$destino ya existía y era distinto: copia guardada en $respaldo"
      hacer mkdir -p "$RAIZ$ETC/respaldos/$SELLO"
      hacer cp -p "$RAIZ$destino" "$RAIZ$respaldo"
    fi
    hacer cp "$origen" "$RAIZ$destino"
    CAMBIO=1
    (( SIMULAR )) || bien "$destino"
  fi
  hacer chown "$dueno" "$RAIZ$destino"
  hacer chmod "$modo" "$RAIZ$destino"
}

# carpeta <ruta> <modo> <dueño:grupo>
carpeta() {
  [[ -d $RAIZ$1 ]] || hacer mkdir -p "$RAIZ$1"
  hacer chown "$3" "$RAIZ$1"
  hacer chmod "$2" "$RAIZ$1"
  (( SIMULAR )) || bien "$1 ($3, $2)"
}

# Los otros sitios del servidor: los nombres que atiende nginx y no son el nuestro.
VECINOS=()
otros_sitios() {
  local archivo
  for archivo in "$RAIZ"/etc/nginx/sites-enabled/* "$RAIZ"/etc/nginx/conf.d/*.conf; do
    [[ -f $archivo && $(basename "$archivo") != "$DOMINIO" ]] || continue
    { sed 's/#.*//' "$archivo" | tr '\n' ' ' | grep -oE 'server_name[[:space:]]+[^;]+' | sed 's/^server_name//'; } || true
  done | tr -s '[:space:]' '\n' | { grep -E '^[A-Za-z0-9-]+([.][A-Za-z0-9-]+)+$' || true; } | sort -u
}
# Cómo responden. Se mira antes de empezar y después de cada cambio que podría afectarlos. Que uno responda 000 (por
# ejemplo, sin certificado) no molesta: lo que importa es que después siga igual.
foto_vecinos() {
  local nombre
  for nombre in "${VECINOS[@]}"; do
    printf '%s https=%s http=%s · ' "$nombre" "$(codigo_de "$nombre" 443 "https://$nombre/")" "$(codigo_de "$nombre" 80 "http://$nombre/")"
  done
  printf 'nginx=%s postgresql=%s' "$(systemctl is-active nginx 2>/dev/null || true)" "$(systemctl is-active "$SERVICIO_PG" 2>/dev/null || true)"
}
vecinos_igual() {
  local ahora
  ahora=$(foto_vecinos)
  if [[ $ahora != "$VECINOS_ANTES" ]]; then
    # Una diferencia puede ser un pedido lento: se mira una vez más antes de dar la alarma.
    sleep 3
    ahora=$(foto_vecinos)
  fi
  VECINOS_AHORA=$ahora
  [[ $ahora == "$VECINOS_ANTES" ]]
}
# Las carpetas de los otros sitios, para que el servicio ni siquiera las vea (InaccessiblePaths de la unidad).
carpetas_ajenas() {
  local ruta nombre
  for ruta in "$RAIZ"/var/www/*/; do
    nombre=$(basename "$ruta")
    [[ $nombre =~ ^[A-Za-z0-9._-]+$ && $nombre != "$(basename "$APP")" && $nombre != "$(basename "$ACME")" && $nombre != html ]] || continue
    printf -- '-/var/www/%s -/var/lib/%s -/etc/%s ' "$nombre" "$nombre" "$nombre"
  done
}

# Activa una configuración de nginx para nuestro sitio. Si `nginx -t` falla, o si algún otro sitio deja de
# responder igual, vuelve a dejar lo que había y se detiene.
# `systemctl reload nginx` vuelve enseguida, pero por un instante siguen contestando los procesos anteriores: sin
# esperar, se estaría mirando la configuración vieja. Se espera a que http://$DOMINIO/ dé el código de la nueva.
nginx_al_dia() {
  local limite=$(( SECONDS + 15 ))
  until [[ $(codigo_de "$DOMINIO" 80 "http://$DOMINIO/") == "$1" ]]; do
    (( SECONDS < limite )) || return 1
    sleep 0.2
  done
  sleep 1   # lo que tardan los anteriores en dejar de aceptar pedidos
}

# aplicar_nginx <archivo> <descripción> <código que da http://$DOMINIO/ con esa configuración>
aplicar_nginx() {
  local nueva=$1 descripcion=$2 codigo=$3 previa="$TEMPORAL/nginx-previa" habia=0 enlace=0
  if [[ -e $RAIZ$NGINX_DISPONIBLE ]] && cmp -s "$nueva" "$RAIZ$NGINX_DISPONIBLE" && [[ -e $RAIZ$NGINX_ACTIVO ]]; then
    bien "nginx: $descripcion (sin cambios)"
    return 0
  fi
  if (( SIMULAR )); then
    printf '    [simular] nginx -t · escribir %s (%s) · enlazarlo en sites-enabled · nginx -t · systemctl reload nginx\n' "$NGINX_DISPONIBLE" "$descripcion"
    printf '    [simular] comprobar que los otros sitios respondan igual que antes; si no, deshacer y recargar\n'
    return 0
  fi
  nginx -t > /dev/null 2>&1 || detener "nginx -t ya falla ANTES de tocar nada. No se cambia nada: hay que revisar la configuración existente."
  if [[ -e $RAIZ$NGINX_DISPONIBLE ]]; then cp -p "$RAIZ$NGINX_DISPONIBLE" "$previa"; habia=1; fi
  [[ -e $RAIZ$NGINX_ACTIVO ]] && enlace=1
  deshacer_nginx() {
    if (( habia )); then cp -p "$previa" "$RAIZ$NGINX_DISPONIBLE"; else rm -f "$RAIZ$NGINX_DISPONIBLE"; fi
    if (( enlace )); then ln -sfn "$NGINX_DISPONIBLE" "$RAIZ$NGINX_ACTIVO"; else rm -f "$RAIZ$NGINX_ACTIVO"; fi
  }
  cp "$nueva" "$RAIZ$NGINX_DISPONIBLE"
  chmod 644 "$RAIZ$NGINX_DISPONIBLE"
  ln -sfn "$NGINX_DISPONIBLE" "$RAIZ$NGINX_ACTIVO"
  if ! nginx -t > "$TEMPORAL/nginx-t.txt" 2>&1; then
    deshacer_nginx
    sed 's/^/        /' "$TEMPORAL/nginx-t.txt" >&2
    if nginx -t > /dev/null 2>&1; then
      detener "nginx rechazó la configuración nueva ($descripcion). Se restauró la anterior y NO se recargó nginx: ningún sitio se vio afectado."
    fi
    detener "nginx rechazó la configuración nueva y, después de restaurar la anterior, nginx -t sigue fallando. NO se recargó nginx. Revisar a mano /etc/nginx."
  fi
  systemctl reload nginx
  if ! nginx_al_dia "$codigo"; then
    deshacer_nginx
    if nginx -t > /dev/null 2>&1; then systemctl reload nginx; fi
    detener "nginx no tomó la configuración nueva ($descripcion) después de recargar. Se quitó y se recargó. Mirar: journalctl -u nginx y /var/log/nginx/error.log"
  fi
  if ! vecinos_igual; then
    deshacer_nginx
    if nginx -t > /dev/null 2>&1; then systemctl reload nginx; fi
    detener "después de recargar nginx, los otros sitios no respondieron igual (antes: $VECINOS_ANTES · después: $VECINOS_AHORA). Se quitó nuestra configuración y se recargó."
  fi
  bien "nginx: $descripcion (nginx -t bien, recargado, los otros sitios responden igual)"
}

# =======================================================================================================
printf 'Instalación de Jenny Rojas Makeup%s\n' "$( (( SIMULAR )) && printf ' — SIMULACIÓN: no se cambia nada')"

paso "Comprobaciones previas (solo lectura)"
ES_ROOT=0
[[ $(id -u) == 0 ]] && ES_ROOT=1
if (( ! ES_ROOT && ! SIMULAR )); then detener "hay que correrlo con sudo."; fi
(( ES_ROOT )) || nota "sin sudo: algunas comprobaciones de la simulación se saltean"
for comando in systemctl nginx psql pg_dump pg_restore node certbot curl openssl rsync visudo runuser sha256sum getent useradd usermod flock setsid ssh-keygen; do
  existe "$comando" || detener "falta el comando «$comando». Este script no instala paquetes."
done
getent passwd "$DEPLOY" > /dev/null || detener "no existe el usuario «$DEPLOY»."

# Las claves públicas con las que hoy se entra como `deploy`: son las que van a poder publicar. A cada una se
# le antepone `restrict` (sin reenvíos ni terminal) y se respetan las opciones que ya tuviera. Solo pasan
# claves de personas: ni comentarios, ni líneas que no se entienden, ni autoridades de certificados, ni las que
# están atadas a un comando (`command="…"`), que son de la automatización de otro proyecto.
CLAVES_DEPLOY="$RAIZ$(getent passwd "$DEPLOY" | cut -d: -f6)/.ssh/authorized_keys"
TIPO_DE_CLAVE='^(ssh-(ed25519|rsa|dss)|ecdsa-sha2-nistp(256|384|521)|sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com)[[:space:]]'
: > "$TEMPORAL/authorized_keys"
: > "$TEMPORAL/claves.txt"
if [[ -r $CLAVES_DEPLOY ]]; then
  while IFS= read -r linea || [[ -n $linea ]]; do
    linea=${linea%$'\r'}
    [[ $linea =~ ^[[:space:]]*(#|$) ]] && continue
    opciones="" clave=$linea
    if [[ ! $linea =~ $TIPO_DE_CLAVE ]]; then
      # Las opciones son el primer tramo, hasta el primer espacio que no esté entre comillas.
      i=0 comillas=0
      while (( i < ${#linea} )); do
        c=${linea:i:1}
        if [[ $c == "\\" ]]; then i=$(( i + 2 )); continue; fi
        [[ $c == '"' ]] && comillas=$(( 1 - comillas ))
        if (( ! comillas )) && [[ $c == [[:space:]] ]]; then break; fi
        i=$(( i + 1 ))
      done
      opciones=${linea:0:i}
      clave=${linea:i}
      clave=${clave#"${clave%%[![:space:]]*}"}
    fi
    # Los nombres de las opciones, sin lo que va entre comillas: un valor puede contener cualquier palabra.
    nombres=$(sed -E 's/"([^"\\]|\\.)*"//g' <<< ",${opciones,,},")
    huella=""
    if [[ $clave =~ $TIPO_DE_CLAVE ]]; then huella=$(printf '%s\n' "$clave" | ssh-keygen -lf - 2>/dev/null || true); fi
    if [[ -z $huella ]]; then
      nota "en el authorized_keys de «$DEPLOY» hay una línea que no es una clave pública: no se copia"
    elif [[ $nombres == *,cert-authority,* ]]; then
      nota "no se copia una autoridad de certificados ($huella): a la cuenta nueva se entra solo con claves"
    elif [[ $nombres == *,command=* ]]; then
      nota "no se copia una clave atada a un comando, que es de otra automatización: $huella"
    else
      [[ $nombres == *,restrict,* ]] || opciones="restrict${opciones:+,$opciones}"
      printf '%s %s\n' "$opciones" "$clave" >> "$TEMPORAL/authorized_keys"
      printf '%s%s\n' "$huella" "$( [[ $opciones == restrict ]] || printf ' · opciones: %s' "$opciones" )" >> "$TEMPORAL/claves.txt"
    fi
  done < "$CLAVES_DEPLOY"
  [[ -s $TEMPORAL/authorized_keys ]] || detener "«$DEPLOY» no tiene ninguna clave pública que sirva para publicar en ${CLAVES_DEPLOY#"$RAIZ"}. A la cuenta que publica («$PUBLICA») se entra solo con clave: sin ninguna, nadie podría publicar. Primero hay que agregar ahí la clave pública de la PC desde la que se publica."
  bien "«$DEPLOY» tiene $(wc -l < "$TEMPORAL/authorized_keys" | tr -d ' ') clave(s) pública(s): van a ser las de «$PUBLICA»"
elif (( ES_ROOT )); then
  detener "no se puede leer ${CLAVES_DEPLOY#"$RAIZ"}. A la cuenta que publica («$PUBLICA») se entra solo con las claves públicas de «$DEPLOY»: sin ese archivo, nadie podría publicar."
else
  nota "sin sudo no se pudieron leer las claves de «$DEPLOY»"
fi
NODE=$(readlink -f "$(command -v node)")
SYSTEMCTL=$(readlink -f "$(command -v systemctl)")
JOURNALCTL=$(readlink -f "$(command -v journalctl)")
version_node=$("$NODE" -p 'process.versions.node.split(".")[0]')
(( version_node >= 22 )) || detener "hace falta Node 22 o más nuevo; está el $version_node."
case $NODE in
  /home/* | /root/*) detener "node está en $NODE: el servicio no ve las carpetas personales. Hace falta el Node del sistema." ;;
esac
bien "node $("$NODE" -v) en $NODE"

[[ $(systemctl is-active nginx 2>/dev/null || true) == active ]] || detener "nginx no está activo. No se toca nada."
[[ $(systemctl is-active "$SERVICIO_PG" 2>/dev/null || true) == active ]] || detener "$SERVICIO_PG no está activo. No se toca nada."
grep -Eq 'include[[:space:]]+/etc/nginx/sites-enabled/' "$RAIZ/etc/nginx/nginx.conf" || detener "nginx.conf no incluye sites-enabled: la convención del servidor no es la esperada."
# -R y no -r: lo que hay en sites-enabled son enlaces, y -r no los sigue.
if otros=$(grep -RlsE "server_name[^;]*[[:space:]](www\.)?${DOMINIO//./\\.}" "$RAIZ/etc/nginx/sites-enabled/" 2>/dev/null | grep -v "/$DOMINIO\$"); then
  detener "otro archivo de nginx ya nombra a $DOMINIO: $otros"
fi
escuchas_fijas=$(grep -RhsE '^[[:space:]]*listen[[:space:]]+[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+:(80|443)' "$RAIZ/etc/nginx/sites-enabled/" 2>/dev/null | grep -v '127\.0\.0\.1' || true)
if [[ -n $escuchas_fijas ]]; then
  detener "los sitios existentes escuchan en una IP fija; nuestra plantilla usa 'listen 80/443' y podría no recibir pedidos. Ajustar la plantilla antes de seguir."
fi
# IPv6 solo si los demás sitios ya lo usan (si el servidor no tiene IPv6, esa línea haría fallar a nginx).
ESCUCHA6_80="" ESCUCHA6_443=""
if grep -RqsE '^[[:space:]]*listen[[:space:]]+\[::\]' "$RAIZ/etc/nginx/sites-enabled/" 2>/dev/null; then
  ESCUCHA6_80="    listen [::]:80;" ESCUCHA6_443="    listen [::]:443 ssl;"
fi
NGINX_USUARIO=$(sed -nE 's/^[[:space:]]*user[[:space:]]+([^;[:space:]]+).*/\1/p' "$RAIZ/etc/nginx/nginx.conf" | head -n 1)
NGINX_USUARIO=${NGINX_USUARIO:-www-data}
getent passwd "$NGINX_USUARIO" > /dev/null || detener "no existe el usuario de nginx «$NGINX_USUARIO»."
bien "nginx y PostgreSQL activos; nginx corre como $NGINX_USUARIO"

memoria=$(awk '/^MemAvailable:/ {print int($2/1024)}' "${JEN_MEMINFO:-/proc/meminfo}")
(( memoria >= MINIMO_MEMORIA_MB )) || detener "hay ${memoria} MB de memoria disponible (mínimo ${MINIMO_MEMORIA_MB}). No se instala para no afectar a los otros sitios."
disco=$(df -Pm "$RAIZ/var" | awk 'NR==2 {print $4}')
(( disco >= MINIMO_DISCO_MB )) || detener "quedan ${disco} MB de disco (mínimo ${MINIMO_DISCO_MB})."
bien "memoria disponible ${memoria} MB, disco libre ${disco} MB"

if [[ -n $(ss -ltnH "sport = :$PUERTO" 2>/dev/null || true) ]]; then
  [[ $(systemctl is-active jennymakeup.service 2>/dev/null || true) == active ]] || detener "el puerto $PUERTO ya está en uso por otro programa."
  bien "puerto $PUERTO: lo usa jennymakeup.service"
else
  bien "puerto $PUERTO libre"
fi

# Las publicaciones corren desprendidas de la conexión SSH para terminar solas aunque se corte.
if existe systemd-analyze && systemd-analyze cat-config systemd/logind.conf 2>/dev/null | grep -Eiq '^[[:space:]]*KillUserProcesses[[:space:]]*=[[:space:]]*(yes|true|on|1)'; then
  aviso "este servidor mata los procesos de un usuario cuando cierra su sesión (KillUserProcesses en logind.conf): una publicación a la que se le corte la conexión no terminaría sola. No se cambió nada ahí."
fi

mapfile -t VECINOS < <(otros_sitios)
AJENAS=$(carpetas_ajenas)
VECINOS_ANTES=$(foto_vecinos)
VECINOS_AHORA=$VECINOS_ANTES
bien "cómo responden los otros sitios antes de empezar (${#VECINOS[@]} nombres): $VECINOS_ANTES"
# Un 5xx de antes no lo causó esto, y conviene saberlo: se sigue, porque lo que se cuida es que nada cambie.
if [[ $VECINOS_ANTES =~ https=5[0-9][0-9] ]]; then
  aviso "algún otro sitio ya responde con error antes de empezar ($VECINOS_ANTES). Se sigue, pero conviene mirarlo."
fi

# -------------------------------------------------------------------------------------------------------
paso "Usuario del sistema «$USUARIO» (sin shell ni contraseña)"
if getent passwd "$USUARIO" > /dev/null; then
  bien "ya existe"
else
  hacer useradd --system --user-group --home-dir "$DATOS" --no-create-home --shell /usr/sbin/nologin "$USUARIO"
  (( SIMULAR )) || bien "creado"
fi

# -------------------------------------------------------------------------------------------------------
paso "Cuenta «$PUBLICA» para publicar (entra solo con clave SSH; sin contraseña, sin grupos, sin sudo general)"
if getent passwd "$PUBLICA" > /dev/null; then
  bien "ya existe"
  grupos=$(id -Gn "$PUBLICA" 2>/dev/null || true)
  [[ $grupos == "$PUBLICA" ]] || aviso "«$PUBLICA» pertenece a otros grupos ($grupos). No se cambió: revisar si alguno le da permisos de más."
else
  hacer useradd --create-home --home-dir "$CASA_PUBLICA" --user-group --shell /bin/bash "$PUBLICA"
  (( SIMULAR )) || bien "creada"
fi
# Sin contraseña utilizable. Con «*» y no con el «!» que deja useradd: hay configuraciones de sshd que a una
# cuenta marcada con «!» no la dejan entrar ni con clave.
if [[ $(getent shadow "$PUBLICA" 2>/dev/null | cut -d: -f2) != '*' ]]; then
  hacer usermod --password '*' "$PUBLICA"
fi
hacer chmod 700 "$RAIZ$CASA_PUBLICA"
if [[ -s $RAIZ$CASA_PUBLICA/.ssh/authorized_keys ]] && ! cmp -s "$TEMPORAL/authorized_keys" "$RAIZ$CASA_PUBLICA/.ssh/authorized_keys"; then
  nota "$CASA_PUBLICA/.ssh/authorized_keys ya existía con otro contenido y NO se toca. Hoy entran estas claves:"
  ssh-keygen -lf "$RAIZ$CASA_PUBLICA/.ssh/authorized_keys" 2>/dev/null | sed 's/^/    ..    /' || true
  nota "(para volver a armarlo con las claves de «$DEPLOY»: borrar ese archivo y repetir este script)"
elif [[ -s $TEMPORAL/authorized_keys ]]; then
  carpeta "$CASA_PUBLICA/.ssh" 700 "$PUBLICA:$PUBLICA"
  cmp -s "$TEMPORAL/authorized_keys" "$RAIZ$CASA_PUBLICA/.ssh/authorized_keys" 2>/dev/null || hacer cp "$TEMPORAL/authorized_keys" "$RAIZ$CASA_PUBLICA/.ssh/authorized_keys"
  hacer chown "$PUBLICA:$PUBLICA" "$RAIZ$CASA_PUBLICA/.ssh/authorized_keys"
  hacer chmod 600 "$RAIZ$CASA_PUBLICA/.ssh/authorized_keys"
  while IFS= read -r linea; do bien "clave habilitada para entrar como «$PUBLICA»: $linea"; done < "$TEMPORAL/claves.txt"
fi
# sshd no se toca: solo se mira si, con su configuración de hoy, dejaría entrar a la cuenta nueva.
if (( ES_ROOT )) && existe sshd && efectiva=$(sshd -T -C "user=$PUBLICA,host=localhost,addr=127.0.0.1" 2>/dev/null); then
  lista() { sed -n "s/^$1 //p" <<< "$efectiva" | tr '\n' ' '; }
  # ¿Alguno de los patrones de la lista (como los escribe sshd_config: «usuario», «usuario@máquina», «dep*») es este nombre?
  nombra() {
    local patron
    local -a patrones
    read -ra patrones <<< "$1"
    for patron in "${patrones[@]}"; do
      # shellcheck disable=SC2053
      [[ $2 == ${patron%%@*} ]] && return 0
    done
    return 1
  }
  traba=""
  permitidos=$(lista allowusers) negados=$(lista denyusers) grupos_permitidos=$(lista allowgroups) grupos_negados=$(lista denygroups)
  if [[ -n ${permitidos// /} ]] && ! nombra "$permitidos" "$PUBLICA"; then traba+=" AllowUsers no lo nombra (hoy: ${permitidos% })."; fi
  if nombra "$negados" "$PUBLICA"; then traba+=" DenyUsers lo nombra."; fi
  if [[ -n ${grupos_permitidos// /} ]] && ! nombra "$grupos_permitidos" "$PUBLICA"; then traba+=" AllowGroups no nombra a su grupo (hoy: ${grupos_permitidos% })."; fi
  if nombra "$grupos_negados" "$PUBLICA"; then traba+=" DenyGroups nombra a su grupo."; fi
  [[ $(lista pubkeyauthentication) == "yes " ]] || traba+=" La entrada con clave pública está apagada (PubkeyAuthentication)."
  [[ " $(lista authorizedkeysfile)" == *" .ssh/authorized_keys "* || " $(lista authorizedkeysfile)" == *"/.ssh/authorized_keys "* ]] || traba+=" Las claves no se leen de ~/.ssh/authorized_keys (AuthorizedKeysFile: $(lista authorizedkeysfile))."
  if [[ -n $traba ]]; then
    aviso "sshd, como está configurado hoy, NO dejaría entrar a «$PUBLICA»:$traba Este script no toca sshd. Hasta que quien administra el servidor lo habilite en /etc/ssh/sshd_config (y recargue ssh), no se va a poder publicar."
  else
    bien "sshd deja entrar a «$PUBLICA» con clave (según su configuración efectiva; no se tocó)"
  fi
else
  nota "no se pudo consultar la configuración efectiva de sshd (hace falta sudo): se ve al publicar"
fi

# -------------------------------------------------------------------------------------------------------
paso "Carpetas"
# Publica «$PUBLICA»; la aplicación y nginx solo leen. Las cuentas de los otros sitios no pueden escribir acá.
carpeta "$APP" 755 "$PUBLICA:$PUBLICA"
carpeta "$APP/releases" 755 "$PUBLICA:$PUBLICA"
carpeta "$APP/entrada" 700 "$PUBLICA:$PUBLICA"
carpeta "$APP/registro" 700 "$PUBLICA:$PUBLICA"
# Fotos: las escribe y las lee solo la aplicación. nginx no entra: una foto se pide siempre a la aplicación, que mira si
# tiene permiso. Así, al retirarla, su dirección deja de abrir en ese momento.
carpeta "$DATOS" 750 "$USUARIO:$USUARIO"
carpeta "$DATOS/uploads" 700 "$USUARIO:$USUARIO"
carpeta "$DATOS/uploads/publicas" 700 "$USUARIO:$USUARIO"
carpeta "$DATOS/uploads/privadas" 700 "$USUARIO:$USUARIO"
# Cómo salieron las copias, la prueba de restauración, la tarea diaria y el control de salud: lo lee el panel.
carpeta "$DATOS/estado" 750 "$USUARIO:$USUARIO"
carpeta "$COPIAS" 700 "$USUARIO:$USUARIO"
carpeta "$ETC" 750 "root:$USUARIO"
carpeta "$LIB" 755 "root:root"

# -------------------------------------------------------------------------------------------------------
paso "Configuración y secretos en $ETC/app.env (no se muestran)"
nuevo_env="$TEMPORAL/app.env"
( umask 077; : > "$nuevo_env" )
agregar_si_falta() {
  # $1 clave, $2 valor. Lo que ya está en app.env no se toca nunca.
  if [[ -e $RAIZ$ETC/app.env ]] && grep -q "^$1=" "$RAIZ$ETC/app.env"; then return 0; fi
  printf '%s=%s\n' "$1" "$2" >> "$nuevo_env"
}
agregar_si_falta APP_ENV produccion
agregar_si_falta SITE_URL "https://$DOMINIO"
# Por el socket local y sin contraseña: PostgreSQL reconoce al usuario del sistema (autenticación peer).
agregar_si_falta DATABASE_URL "postgresql://$USUARIO@/$BASE?host=$SOCKET_PG"
agregar_si_falta UPLOADS_DIR "$DATOS/uploads"
agregar_si_falta ESTADO_DIR "$DATOS/estado"
agregar_si_falta APP_SECRET "$(openssl rand -hex 32)"
if ! { [[ -e $RAIZ$ETC/app.env ]] && grep -q '^VAPID_PUBLIC_KEY=.' "$RAIZ$ETC/app.env"; }; then
  # Par de claves para los avisos al celular (curva P-256, en el formato que usa web-push).
  par=$("$NODE" -e '
    const { generateKeyPairSync } = require("node:crypto");
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const j = privateKey.export({ format: "jwk" });
    const publica = Buffer.concat([Buffer.from([4]), Buffer.from(j.x, "base64url"), Buffer.from(j.y, "base64url")]);
    console.log(publica.toString("base64url") + " " + j.d);')
  agregar_si_falta VAPID_PUBLIC_KEY "${par%% *}"
  agregar_si_falta VAPID_PRIVATE_KEY "${par##* }"
  unset par
fi
if [[ ! -s $nuevo_env ]]; then
  bien "app.env ya tiene todo (no se tocó)"
elif [[ -e $RAIZ$ETC/app.env ]]; then
  nota "app.env ya existía: se agregan solo las claves que faltaban ($(cut -d= -f1 "$nuevo_env" | tr '\n' ' '))"
  if (( ! SIMULAR )); then cat "$nuevo_env" >> "$RAIZ$ETC/app.env"; fi
else
  nota "se crea con: $(cut -d= -f1 "$nuevo_env" | tr '\n' ' ')"
  if (( ! SIMULAR )); then
    { printf '# Jenny Rojas Makeup: configuración del servidor. Solo root y el servicio pueden leerlo.\n'; cat "$nuevo_env"; } > "$TEMPORAL/app.env.final"
    ( umask 077; cp "$TEMPORAL/app.env.final" "$RAIZ$ETC/app.env" )
  fi
fi
rm -f "$nuevo_env" "$TEMPORAL/app.env.final"
hacer chown "root:$USUARIO" "$RAIZ$ETC/app.env"
hacer chmod 640 "$RAIZ$ETC/app.env"

cat > "$TEMPORAL/instalacion.conf" <<CONF
# Datos de la instalación que usan los scripts de $LIB. Sin secretos.
DOMINIO=$DOMINIO
PUERTO=$PUERTO
CONF
instalar_archivo "$TEMPORAL/instalacion.conf" "$ETC/instalacion.conf" 644 root:root

# -------------------------------------------------------------------------------------------------------
paso "PostgreSQL: rol y base «$BASE» propios (sin cambiar la configuración del servidor ni reiniciarlo)"
if (( ! ES_ROOT )); then
  nota "sin sudo no se puede consultar PostgreSQL: en la instalación real se crean el rol y la base si faltan"
else
  cd /
  if [[ $(admin -d postgres -c "SELECT 1 FROM pg_roles WHERE rolname = '$USUARIO'") == 1 ]]; then
    bien "el rol ya existe"
  else
    hacer admin -d postgres -c "CREATE ROLE $USUARIO LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 12"
    (( SIMULAR )) || bien "rol creado (sin contraseña: solo entra por el socket local)"
  fi
  # Límites que valen solo para este rol: una consulta colgada no retiene recursos del PostgreSQL compartido.
  hacer admin -d postgres -c "ALTER ROLE $USUARIO SET statement_timeout = '60s'" -c "ALTER ROLE $USUARIO SET idle_in_transaction_session_timeout = '5min'"
  if [[ $(admin -d postgres -c "SELECT 1 FROM pg_database WHERE datname = '$BASE'") == 1 ]]; then
    bien "la base ya existe"
  else
    # Misma codificación y orden que la base de desarrollo y de las pruebas.
    hacer admin -d postgres -c "CREATE DATABASE $BASE OWNER $USUARIO TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'"
    (( SIMULAR )) || bien "base creada"
  fi
  hacer admin -d postgres -c "REVOKE CONNECT ON DATABASE $BASE FROM PUBLIC" -c "GRANT CONNECT ON DATABASE $BASE TO $USUARIO" -c "ALTER DATABASE $BASE CONNECTION LIMIT 15"

  if (( ! SIMULAR )); then
    # La prueba que importa: el usuario del sistema entra a su base por el socket, sin contraseña.
    quien=$(runuser -u "$USUARIO" -- psql -X -q -At -h "$SOCKET_PG" -d "$BASE" -c 'SELECT current_user' 2> "$TEMPORAL/peer.txt" || true)
    if [[ $quien != "$USUARIO" ]]; then
      sed 's/^/        /' "$TEMPORAL/peer.txt" >&2
      detener "el usuario «$USUARIO» no pudo entrar a su base por el socket. PostgreSQL no tiene habilitada la autenticación «peer» para conexiones locales. Este script NO edita pg_hba.conf ($(admin -d postgres -c 'SHOW hba_file')). Haría falta una línea como «local  $BASE  $USUARIO  peer» antes de las reglas generales y recargar PostgreSQL: decidirlo con quien administra el servidor."
    fi
    bien "«$USUARIO» entra a su base por el socket sin contraseña (peer)"
    if runuser -u "$USUARIO" -- psql -X -q -At -h "$SOCKET_PG" -d "$BASE" -c 'CREATE DATABASE jennymakeup_no_deberia' > /dev/null 2>&1; then
      admin -d postgres -c 'DROP DATABASE IF EXISTS jennymakeup_no_deberia' || true
      detener "el rol «$USUARIO» pudo crear una base: tiene más permisos de los que debería."
    fi
    bien "el rol no puede crear bases ni roles"
    # Las bases ajenas no se tocan; solo se mira si este rol podría leer algo en ellas.
    while IFS= read -r otra; do
      [[ -n $otra ]] || continue
      visibles=$(admin -d "$otra" -c "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relkind IN ('r','p','v','m') AND n.nspname NOT IN ('pg_catalog','information_schema') AND has_table_privilege('$USUARIO', c.oid, 'SELECT')" 2>/dev/null || echo '?')
      if [[ $visibles == 0 ]]; then
        bien "base ajena «$otra»: el rol no puede leer ninguna tabla"
      else
        aviso "base ajena «$otra»: el rol «$USUARIO» podría leer $visibles tablas (permisos dados a PUBLIC por esa base). No se cambió nada ahí; conviene que quien la administra revoque CONNECT a PUBLIC."
      fi
    # (Las que dejó una restauración, «jennymakeup_anterior_…», son nuestras.)
    done < <(admin -d postgres -c "SELECT datname FROM pg_database WHERE NOT datistemplate AND datname <> 'postgres' AND pg_get_userbyid(datdba) <> '$USUARIO'")
  fi
fi

# -------------------------------------------------------------------------------------------------------
paso "Scripts del servidor en $LIB"
for script in backup.sh restaurar.sh probar-restauracion.sh servidor/salud.sh servidor/anotar-estado.sh servidor/exportar-backup.sh servidor/invitar.sh servidor/certbot-recargar.sh servidor/tarea.mjs; do
  [[ -f $AQUI/$script ]] || detener "falta $script junto a instalar.sh: hay que copiar la carpeta ops completa."
  instalar_archivo "$AQUI/$script" "$LIB/$(basename "$script")" 755 root:root
done

# -------------------------------------------------------------------------------------------------------
paso "Servicio y tareas programadas (systemd)"
cambio_servicio=0
for unidad in jennymakeup.service jennymakeup-diaria.service jennymakeup-diaria.timer jennymakeup-backup.service jennymakeup-backup.timer jennymakeup-salud.service jennymakeup-salud.timer jennymakeup-prueba-restauracion.service jennymakeup-prueba-restauracion.timer jennymakeup-aviso@.service; do
  generar "$AQUI/plantillas/$unidad" > "$TEMPORAL/$unidad"
  instalar_archivo "$TEMPORAL/$unidad" "$UNIDADES/$unidad" 644 root:root
  [[ $unidad == jennymakeup.service ]] && cambio_servicio=$CAMBIO
done
if (( ! SIMULAR )) && existe systemd-analyze; then
  if ! systemd-analyze verify "$RAIZ$UNIDADES/jennymakeup.service" > "$TEMPORAL/verificar.txt" 2>&1; then
    grep -i jennymakeup "$TEMPORAL/verificar.txt" | sed 's/^/        /' || true
    aviso "systemd-analyze verify hizo observaciones sobre la unidad (arriba, si las hay)."
  fi
fi
# Vuelve a leer las unidades. No reinicia ni afecta a ningún servicio.
hacer systemctl daemon-reload
hacer systemctl enable jennymakeup.service
hacer systemctl enable --now jennymakeup-backup.timer jennymakeup-salud.timer jennymakeup-diaria.timer jennymakeup-prueba-restauracion.timer
if (( cambio_servicio )) && [[ $(systemctl is-active jennymakeup.service 2>/dev/null || true) == active ]]; then
  nota "la unidad cambió y el sitio está corriendo: se reinicia SOLO jennymakeup.service"
  hacer systemctl restart jennymakeup.service
fi
(( SIMULAR )) || bien "servicio habilitado (arranca con la primera publicación); copia diaria, tarea diaria a las 00:10 de Buenos Aires, salud cada 5 min, prueba de restauración los domingos"

# -------------------------------------------------------------------------------------------------------
paso "Permiso mínimo para que «$PUBLICA» maneje SOLO este servicio (a ninguna otra cuenta se le da nada)"
generar "$AQUI/plantillas/sudoers" > "$TEMPORAL/sudoers"
if ! visudo -cf "$TEMPORAL/sudoers" > /dev/null 2>&1; then
  (( ES_ROOT )) && detener "la regla de sudoers no pasó la validación de visudo. No se instaló."
  nota "sin sudo no se pudo validar la regla con visudo"
fi
instalar_archivo "$TEMPORAL/sudoers" "$SUDOERS" 440 root:root
if (( ! SIMULAR )) && ! visudo -c > /dev/null 2>&1; then
  rm -f "$RAIZ$SUDOERS"
  detener "con la regla nueva, la configuración completa de sudo no validaba. Se quitó la regla: sudo quedó como estaba."
fi
(( SIMULAR )) || bien "validado con visudo"
# Lo que sudo le deja hacer a la cuenta nueva tiene que ser esa lista y nada más.
if (( ES_ROOT && ! SIMULAR )) && permisos=$(sudo -l -U "$PUBLICA" 2>/dev/null) && grep -Eq '\)[[:space:]]*([A-Z]+:[[:space:]]*)*ALL[[:space:]]*$' <<< "$permisos"; then
  aviso "otra regla de sudo de este servidor le da a «$PUBLICA» permiso para correr cualquier comando. No se cambió: revisar /etc/sudoers y /etc/sudoers.d."
fi

# -------------------------------------------------------------------------------------------------------
paso "nginx y certificado"
certificado="/etc/letsencrypt/live/$DOMINIO/fullchain.pem"
generar "$AQUI/plantillas/nginx-acme.conf" > "$TEMPORAL/nginx-acme.conf"
generar "$AQUI/plantillas/nginx-sitio.conf" > "$TEMPORAL/nginx-sitio.conf"
[[ -d $RAIZ$ACME ]] || detener "no existe $ACME (la carpeta de retos de Let's Encrypt que usa este servidor)."

if [[ -e $RAIZ$certificado ]]; then
  bien "el certificado ya existe"
elif (( ! CON_CERTIFICADO )); then
  nota "a pedido (--sin-certificado) no se pide el certificado"
else
  nota "primero solo HTTP, para que Let's Encrypt pueda validar el dominio"
  aplicar_nginx "$TEMPORAL/nginx-acme.conf" "solo HTTP para el reto" 503
  if (( SIMULAR )); then
    printf '    [simular] probar el reto localmente · certbot certonly --webroot -w %s -d %s -d www.%s (primero --dry-run)\n' "$ACME" "$DOMINIO" "$DOMINIO"
  else
    # Antes de pedirle nada a Let's Encrypt (tiene cupos), se comprueba acá mismo que el reto se sirve.
    reto="jen-prueba-$SELLO"
    mkdir -p "$RAIZ$ACME/.well-known/acme-challenge"
    printf 'jennymakeup-%s' "$SELLO" > "$RAIZ$ACME/.well-known/acme-challenge/$reto"
    chmod 644 "$RAIZ$ACME/.well-known/acme-challenge/$reto"
    for nombre in "$DOMINIO" "www.$DOMINIO"; do
      servido=$(curl -s --max-time 10 --resolve "$nombre:80:127.0.0.1" "http://$nombre/.well-known/acme-challenge/$reto" 2>/dev/null || true)
      if [[ $servido != "jennymakeup-$SELLO" ]]; then
        rm -f "$RAIZ$ACME/.well-known/acme-challenge/$reto"
        detener "nginx no sirve el reto de Let's Encrypt para $nombre. No se pidió el certificado."
      fi
    done
    rm -f "$RAIZ$ACME/.well-known/acme-challenge/$reto"
    bien "el reto se sirve bien para $DOMINIO y www.$DOMINIO"
    [[ -n $(find "$RAIZ/etc/letsencrypt/accounts" -name regr.json 2>/dev/null || true) ]] || detener "certbot no tiene una cuenta registrada en este servidor. No se aceptan términos en nombre de nadie: registrarla a mano y repetir."
    pedido=(certbot certonly --webroot -w "$ACME" --cert-name "$DOMINIO" -d "$DOMINIO" -d "www.$DOMINIO" --non-interactive --keep-until-expiring --deploy-hook "$LIB/certbot-recargar.sh")
    "${pedido[@]}" --dry-run > "$TEMPORAL/certbot.txt" 2>&1 || { sed 's/^/        /' "$TEMPORAL/certbot.txt" >&2; detener "el ensayo de certbot (--dry-run) falló. No se pidió el certificado real. El sitio quedó solo con HTTP para el reto, sin afectar a nadie."; }
    bien "ensayo de certbot: bien"
    "${pedido[@]}" > "$TEMPORAL/certbot.txt" 2>&1 || { sed 's/^/        /' "$TEMPORAL/certbot.txt" >&2; detener "certbot no pudo emitir el certificado."; }
    [[ -e $RAIZ$certificado ]] || detener "certbot terminó pero no está $certificado."
    bien "certificado emitido para $DOMINIO y www.$DOMINIO (se renueva solo; al renovarse recarga nginx)"
  fi
fi

if [[ -e $RAIZ$certificado ]] || (( SIMULAR && CON_CERTIFICADO )); then
  aplicar_nginx "$TEMPORAL/nginx-sitio.conf" "sitio completo con HTTPS" 301
  if (( ! SIMULAR )); then
    salto() { curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 10 --resolve "$1:$2:127.0.0.1" "$3" 2>/dev/null || true; }
    [[ $(salto "$DOMINIO" 80 "http://$DOMINIO/x") == "301 https://$DOMINIO/x" ]] || aviso "http://$DOMINIO no redirige como se esperaba: $(salto "$DOMINIO" 80 "http://$DOMINIO/x")"
    [[ $(salto "www.$DOMINIO" 80 "http://www.$DOMINIO/x") == "301 https://$DOMINIO/x" ]] || aviso "http://www.$DOMINIO no redirige en un solo salto: $(salto "www.$DOMINIO" 80 "http://www.$DOMINIO/x")"
    [[ $(salto "www.$DOMINIO" 443 "https://www.$DOMINIO/x") == "301 https://$DOMINIO/x" ]] || aviso "https://www.$DOMINIO no redirige como se esperaba: $(salto "www.$DOMINIO" 443 "https://www.$DOMINIO/x")"
    principal=$(salto "$DOMINIO" 443 "https://$DOMINIO/")
    case ${principal%% *} in
      200) bien "https://$DOMINIO/ responde 200" ;;
      503) bien "https://$DOMINIO/ muestra el aviso de «actualizando» (todavía no hay versión publicada): es lo esperado" ;;
      *) aviso "https://$DOMINIO/ respondió «$principal»" ;;
    esac
  fi
else
  aviso "el sitio quedó sin HTTPS. Cuando se pueda, repetir el script sin --sin-certificado."
fi

# -------------------------------------------------------------------------------------------------------
paso "Comprobación final de los otros sitios"
if vecinos_igual; then
  bien "responden igual que antes: $VECINOS_AHORA"
else
  aviso "LOS OTROS SITIOS NO RESPONDEN IGUAL QUE ANTES. Antes: $VECINOS_ANTES · Ahora: $VECINOS_AHORA. Revisarlos ya; para quitar lo nuestro: sudo bash desinstalar.sh"
fi

printf '\n'
if (( SIMULAR )); then
  printf 'Simulación terminada: no se cambió nada.\n'
else
  printf 'Instalación terminada.\n'
fi
if (( ${#AVISOS[@]} )); then
  printf '\nAvisos para revisar:\n'
  printf '  - %s\n' "${AVISOS[@]}"
fi
printf '\nPara publicar se entra como «%s» con la misma clave SSH con la que hoy se entra como «%s».\n' "$PUBLICA" "$DEPLOY"
printf 'Lo que sigue (desde la PC, en Git Bash, parado en el repositorio):\n'
printf '  bash ops/desplegar.sh      publica la primera versión\n'
printf '  bash ops/estado.sh         muestra cómo quedó todo\n'
