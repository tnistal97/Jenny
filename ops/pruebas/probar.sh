#!/usr/bin/env bash
# Prueba la lógica de los scripts de ops/ sin ningún servidor: una raíz de archivos temporal y, en el
# PATH, comandos de mentira (ops/pruebas/falsos) en lugar de sudo, systemctl, nginx, psql, certbot, ssh…
#
#   bash ops/pruebas/probar.sh                      todo
#   bash ops/pruebas/probar.sh instalacion fallas   solo esos grupos: instalacion · fallas · despliegue · copias
#
# Corre en Git Bash (los enlaces se imitan con uniones de Windows) y en Linux. No hace falta haber compilado: el paquete
# también es de mentira. El de verdad se prueba con ops/pruebas/probar-paquete.mjs.
# shellcheck disable=SC2016
#
# No prueba systemd, nginx ni PostgreSQL de verdad: eso solo se ve en el servidor.
set -uo pipefail

OPS="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_TMP=$(mktemp -d)
trap 'rm -rf "$BASE_TMP"' EXIT
# La clave con la que «se entra como deploy» en la raíz de prueba. No sirve para entrar a ningún lado.
ssh-keygen -q -t ed25519 -N '' -C clave-ficticia -f "$BASE_TMP/clave"
CLAVE_PUBLICA=$(cat "$BASE_TMP/clave.pub")
HUELLA=$(ssh-keygen -lf "$BASE_TMP/clave.pub" | cut -d' ' -f2)
export PATH="$OPS/pruebas/falsos:$PATH"
BIEN=0 MAL=0
SOLO=" $* "
quiere() { [[ $SOLO == "  " || $SOLO == *" $1 "* ]]; }

comprobar() {
  # comprobar "descripción" comando…
  local que=$1; shift
  if "$@" > /dev/null 2>&1; then BIEN=$(( BIEN + 1 )); printf '   bien  %s\n' "$que"
  else MAL=$(( MAL + 1 )); printf '   MAL   %s\n' "$que"; fi
}
contiene() { grep -qF -- "$2" "$1"; }
no_contiene() { ! grep -qF -- "$2" "$1"; }
veces() { [[ $(grep -cF -- "$2" "$1" || true) == "$3" ]]; }
sale_con() { local esperado=$1; shift; "$@" > "$SALIDA" 2>&1; local c=$?; [[ $c == "$esperado" ]]; }

# Un sitio de otro, como en el servidor: el archivo está en sites-available y en sites-enabled hay un enlace.
sitio_ajeno() {
  # shellcheck disable=SC2059
  printf "$2" > "$JEN_RAIZ/etc/nginx/sites-available/$1"
  ln -sfn "/etc/nginx/sites-available/$1" "$JEN_RAIZ/etc/nginx/sites-enabled/$1"
}
# Una raíz nueva que se parece al servidor antes de instalar.
raiz_nueva() {
  export JEN_RAIZ="$BASE_TMP/$1" JEN_E="$BASE_TMP/$1.estado"
  SALIDA="$BASE_TMP/$1.salida"
  mkdir -p "$JEN_E" "$JEN_RAIZ"/{etc/nginx/sites-enabled,etc/nginx/sites-available,etc/systemd/system,etc/sudoers.d,etc/letsencrypt/accounts/x,var/www/letsencrypt,var/lib,var/backups,usr/local/lib,run,home/deploy/.ssh}
  printf '# las claves de deploy\n%s\n' "$CLAVE_PUBLICA" > "$JEN_RAIZ/home/deploy/.ssh/authorized_keys"
  printf 'user www-data;\nhttp { include /etc/nginx/sites-enabled/*; }\n' > "$JEN_RAIZ/etc/nginx/nginx.conf"
  sitio_ajeno vecino.example 'server {\n    listen 443 ssl;\n    server_name vecino.example # el de siempre\n        www.vecino.example;\n}\nserver {\n    # server_name viejo.vecino.example;\n    server_name _;\n}\n'
  mkdir -p "$JEN_RAIZ/var/www/vecino" "$JEN_RAIZ/var/www/html"
  echo '{}' > "$JEN_RAIZ/etc/letsencrypt/accounts/x/regr.json"
  printf 'MemAvailable:    2700000 kB\n' > "$JEN_E/meminfo"
  export JEN_MEMINFO="$JEN_E/meminfo"
  printf 'public.clientas\t3\npublic.reservas\t7\n' > "$JEN_E/conteos.tsv"
  : > "$JEN_E/llamadas.log"
}
instalar() { bash "$OPS/instalar.sh" "$@"; }
# Deja la raíz como después de instalar, sin correr instalar.sh (para los grupos que prueban otra cosa).
preparar_instalado() {
  mkdir -p "$JEN_RAIZ"/var/www/jennymakeup/{releases,entrada,registro} "$JEN_RAIZ"/usr/local/lib/jennymakeup "$JEN_RAIZ"/var/backups/jennymakeup \
           "$JEN_RAIZ"/etc/jennymakeup "$JEN_RAIZ"/var/lib/jennymakeup/{uploads,estado}
  cp "$OPS"/backup.sh "$OPS"/restaurar.sh "$OPS"/probar-restauracion.sh "$OPS"/servidor/salud.sh "$OPS"/servidor/anotar-estado.sh "$OPS"/servidor/exportar-backup.sh "$JEN_RAIZ/usr/local/lib/jennymakeup/"
  printf 'server { listen 443 ssl; server_name jennymakeup.com; }\n' > "$JEN_RAIZ/etc/nginx/sites-enabled/jennymakeup.com"
  cp "$JEN_RAIZ/etc/nginx/sites-enabled/jennymakeup.com" "$JEN_RAIZ/etc/nginx/sites-available/"
  touch "$JEN_RAIZ/etc/sudoers.d/jennymakeup" "$JEN_RAIZ/etc/systemd/system/jennymakeup.service"
  echo "APP_ENV=produccion" > "$JEN_RAIZ/etc/jennymakeup/app.env"
  echo jennymakeup > "$JEN_E/bases"; echo jennymakeup > "$JEN_E/roles"; printf 'jennymakeup\njennymakeup-deploy\n' > "$JEN_E/usuarios"
}
sitio() { printf '%s' "$JEN_RAIZ/etc/nginx/sites-enabled/jennymakeup.com"; }
# Un aviso para el panel bien formado: una sola línea de JSON con el resultado pedido.
aviso_es() { [[ $(wc -l < "$1") == 1 ]] && grep -Eq "^\{\"resultado\":\"$2\",\"cuando\":\"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z\",\"detalle\":\"[^\"\\]+\"\}\$" "$1"; }

if quiere instalacion; then
echo "== Instalación: simulación sobre un servidor limpio"
raiz_nueva simular
comprobar "termina bien" sale_con 0 instalar --simular
comprobar "no crea la configuración" test ! -e "$JEN_RAIZ/etc/jennymakeup"
comprobar "no crea usuario ni rol" test ! -s "$JEN_E/usuarios" -a ! -s "$JEN_E/roles"
comprobar "no toca nginx" test ! -e "$(sitio)"
comprobar "no recarga nginx ni pide certificado" no_contiene "$JEN_E/llamadas.log" "reload"
comprobar "no llama a certbot" no_contiene "$JEN_E/llamadas.log" "certbot"
comprobar "no crea la cuenta que publica" bash -c "! grep -q jennymakeup-deploy '$JEN_E/usuarios' && [[ ! -e '$JEN_RAIZ/home/jennymakeup-deploy' ]]"
comprobar "igual muestra la huella de la clave que va a poder entrar" bash -c "grep -F 'clave habilitada' '$SALIDA' | grep -qF '$HUELLA'"

echo "== Instalación limpia"
raiz_nueva limpia
comprobar "termina bien" sale_con 0 instalar
comprobar "sin avisos" no_contiene "$SALIDA" "!!"
comprobar "crea el usuario del sistema sin shell" contiene "$JEN_E/llamadas.log" "--shell /usr/sbin/nologin jennymakeup"
comprobar "la cuenta que publica: común, con shell y carpeta propia" contiene "$JEN_E/llamadas.log" "useradd --create-home --home-dir /home/jennymakeup-deploy --user-group --shell /bin/bash jennymakeup-deploy"
comprobar "sin contraseña utilizable" contiene "$JEN_E/llamadas.log" "usermod --password * jennymakeup-deploy"
comprobar "entra con la clave de deploy, con restrict adelante, y nada más" test "$(cat "$JEN_RAIZ/home/jennymakeup-deploy/.ssh/authorized_keys")" = "restrict $CLAVE_PUBLICA"
comprobar "muestra la huella y el comentario de la clave habilitada" bash -c "grep -F 'clave habilitada' '$SALIDA' | grep -F '$HUELLA' | grep -qF clave-ficticia"
comprobar "mira la configuración efectiva de sshd para esa cuenta, sin tocar sshd" bash -c "grep -q 'sshd -T -C user=jennymakeup-deploy' '$JEN_E/llamadas.log' && ! grep -Eq 'systemctl (reload|restart|try-restart) (ssh|sshd)' '$JEN_E/llamadas.log'"
comprobar "las carpetas de publicación son de esa cuenta y no de deploy" bash -c "grep -qF 'chown jennymakeup-deploy:jennymakeup-deploy $JEN_RAIZ/var/www/jennymakeup/releases' '$JEN_E/llamadas.log' && ! grep -q 'chown deploy' '$JEN_E/llamadas.log'"
comprobar "el permiso de sudo es para esa cuenta y no para deploy" bash -c "grep -q '^jennymakeup-deploy ALL=(root) NOPASSWD: JENNYMAKEUP' '$JEN_RAIZ/etc/sudoers.d/jennymakeup' && ! grep -q '^deploy' '$JEN_RAIZ/etc/sudoers.d/jennymakeup'"
comprobar "las fotos y los avisos para el panel son solo de la aplicación" bash -c "for c in uploads uploads/publicas uploads/privadas estado; do [[ -d '$JEN_RAIZ/var/lib/jennymakeup/'\$c ]] && grep -qxF \"chown jennymakeup:jennymakeup $JEN_RAIZ/var/lib/jennymakeup/\$c\" '$JEN_E/llamadas.log' || exit 1; done"
comprobar "encuentra solo los otros sitios, sin que nadie los escriba acá" bash -c "grep -qF '(2 nombres): vecino.example https=200 http=200 · www.vecino.example https=200 http=200 · nginx=active' '$SALIDA' && ! grep -q viejo.vecino '$SALIDA'"
comprobar "el servicio no ve las carpetas de los otros, y sí las suyas" bash -c "grep -q '^InaccessiblePaths=-/var/www/vecino -/var/lib/vecino -/etc/vecino -/var/lib/postgresql' '$JEN_RAIZ/etc/systemd/system/jennymakeup.service' && ! grep -E '^InaccessiblePaths=.*(www/jennymakeup|letsencrypt -/var/lib|www/html)' '$JEN_RAIZ/etc/systemd/system/jennymakeup.service'"
comprobar "app.env con las claves" bash -c "for k in APP_ENV SITE_URL DATABASE_URL UPLOADS_DIR ESTADO_DIR APP_SECRET VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY; do grep -q \"^\$k=.\" '$JEN_RAIZ/etc/jennymakeup/app.env' || exit 1; done"
comprobar "APP_SECRET de 64 caracteres" grep -Eq '^APP_SECRET=[0-9a-f]{64}$' "$JEN_RAIZ/etc/jennymakeup/app.env"
comprobar "los secretos no aparecen en la salida" bash -c "! grep -qF \"\$(sed -n 's/^APP_SECRET=//p' '$JEN_RAIZ/etc/jennymakeup/app.env')\" '$SALIDA' && ! grep -qF \"\$(sed -n 's/^VAPID_PRIVATE_KEY=//p' '$JEN_RAIZ/etc/jennymakeup/app.env')\" '$SALIDA'"
comprobar "app.env queda root:jennymakeup 640" contiene "$JEN_E/llamadas.log" "chown root:jennymakeup $JEN_RAIZ/etc/jennymakeup/app.env"
comprobar "rol y base creados" bash -c "grep -qx jennymakeup '$JEN_E/roles' && grep -qx jennymakeup '$JEN_E/bases'"
comprobar "quita CONNECT a PUBLIC" contiene "$JEN_E/llamadas.log" "REVOKE CONNECT ON DATABASE jennymakeup FROM PUBLIC"
comprobar "prueba la entrada por socket como jennymakeup" contiene "$JEN_E/llamadas.log" "psql[jennymakeup]"
comprobar "unidad del servicio sin @VARIABLES@" bash -c "! grep -q '@[A-Z0-9_]*@' '$JEN_RAIZ'/etc/systemd/system/jennymakeup* '$JEN_RAIZ/etc/sudoers.d/jennymakeup' '$(sitio)'"
comprobar "temporizadores habilitados" contiene "$JEN_E/llamadas.log" "systemctl enable --now jennymakeup-backup.timer jennymakeup-salud.timer jennymakeup-diaria.timer jennymakeup-prueba-restauracion.timer"
comprobar "la tarea diaria corre a la hora de Buenos Aires, con la configuración del sitio" bash -c "grep -qx 'OnCalendar=\*-\*-\* 00:10:00 America/Argentina/Buenos_Aires' '$JEN_RAIZ/etc/systemd/system/jennymakeup-diaria.timer' && grep -qx 'EnvironmentFile=/etc/jennymakeup/app.env' '$JEN_RAIZ/etc/systemd/system/jennymakeup-diaria.service' && [[ -x '$JEN_RAIZ/usr/local/lib/jennymakeup/tarea.mjs' ]]"
comprobar "sudoers validado antes de instalarse" contiene "$JEN_E/llamadas.log" "visudo -cf"
comprobar "certbot: ensayo y pedido real" veces "$JEN_E/llamadas.log" "certbot certonly" 2
comprobar "sitio completo activo" contiene "$(sitio)" "listen 443 ssl"
comprobar "nginx recargado dos veces (reto y sitio)" veces "$JEN_E/llamadas.log" "systemctl reload nginx" 2
comprobar "ningún reinicio ni cambio global" bash -c "! grep -Eq 'systemctl (restart|stop) (nginx|postgresql|pm2)|apt|ufw' '$JEN_E/llamadas.log'"
comprobar "scripts instalados" test -x "$JEN_RAIZ/usr/local/lib/jennymakeup/backup.sh" -a -x "$JEN_RAIZ/usr/local/lib/jennymakeup/salud.sh" -a -x "$JEN_RAIZ/usr/local/lib/jennymakeup/anotar-estado.sh"
comprobar "las tareas avisan si no terminan bien" bash -c "grep -q '^OnFailure=jennymakeup-aviso@' '$JEN_RAIZ/etc/systemd/system/jennymakeup-backup.service' '$JEN_RAIZ/etc/systemd/system/jennymakeup-salud.service' '$JEN_RAIZ/etc/systemd/system/jennymakeup-prueba-restauracion.service' '$JEN_RAIZ/etc/systemd/system/jennymakeup-diaria.service' && [[ -f '$JEN_RAIZ/etc/systemd/system/jennymakeup-aviso@.service' ]]"

echo "== Segunda corrida sobre lo ya instalado"
huella_env=$(sha256sum "$JEN_RAIZ/etc/jennymakeup/app.env")
: > "$JEN_E/llamadas.log"
comprobar "termina bien" sale_con 0 instalar
comprobar "sin avisos ni respaldos" bash -c "! grep -qF '!!' '$SALIDA' && [[ ! -e '$JEN_RAIZ/etc/jennymakeup/respaldos' ]]"
comprobar "app.env intacto" test "$huella_env" = "$(sha256sum "$JEN_RAIZ/etc/jennymakeup/app.env")"
comprobar "no vuelve a crear usuario, rol ni base" bash -c "! grep -Eq 'useradd|CREATE ROLE|CREATE DATABASE jennymakeup ' '$JEN_E/llamadas.log'"
comprobar "no pide certificado ni recarga nginx" bash -c "! grep -Eq '^certbot |reload nginx' '$JEN_E/llamadas.log'"

echo "== Un archivo nuestro modificado a mano se respalda antes de reemplazarse"
echo "# cambio manual" >> "$JEN_RAIZ/etc/systemd/system/jennymakeup-salud.timer"
comprobar "termina bien" sale_con 0 instalar
comprobar "avisa y guarda copia" bash -c "grep -qF 'ya existía y era distinto' '$SALIDA' && grep -rq 'cambio manual' '$JEN_RAIZ/etc/jennymakeup/respaldos'"

echo "== Las claves de la cuenta que publica, si alguien las cambió a mano, no se pisan"
echo "# solo la clave de la PC nueva" >> "$JEN_RAIZ/home/jennymakeup-deploy/.ssh/authorized_keys"
comprobar "termina bien" sale_con 0 instalar
comprobar "lo dice y deja el archivo como estaba" bash -c "grep -qF 'NO se toca' '$SALIDA' && grep -q 'solo la clave de la PC nueva' '$JEN_RAIZ/home/jennymakeup-deploy/.ssh/authorized_keys'"

fi
if quiere fallas; then
mkdir -p "$BASE_TMP/envoltorio"
echo "== nginx -t rechaza el sitio completo"
raiz_nueva nginxmal
echo "listen 443" > "$JEN_E/nginx_rechaza"
comprobar "se detiene con error" sale_con 1 instalar
comprobar "explica que restauró y no recargó" contiene "$SALIDA" "Se restauró la anterior y NO se recargó nginx"
comprobar "queda la configuración anterior (solo HTTP)" bash -c "grep -q 'return 503' '$(sitio)' && ! grep -q 'listen 443' '$(sitio)'"
comprobar "una sola recarga (la del paso de HTTP)" veces "$JEN_E/llamadas.log" "systemctl reload nginx" 1

echo "== nginx -t ya fallaba antes de tocar nada"
raiz_nueva nginxroto
echo "return 503" > "$JEN_E/nginx_rechaza"
comprobar "se detiene" sale_con 1 instalar
comprobar "no deja nuestro sitio ni recarga" bash -c "[[ ! -e '$(sitio)' ]] && ! grep -q 'reload nginx' '$JEN_E/llamadas.log'"

echo "== Los sitios que ya existen se leen a través de los enlaces de sites-enabled"
raiz_nueva repetido
sitio_ajeno otro.conf 'server {\n    listen 80;\n    server_name otra.com www.jennymakeup.com;\n}\n'
comprobar "otro archivo ya nombra a nuestro dominio: se detiene" sale_con 1 instalar
comprobar "dice cuál" contiene "$SALIDA" "sites-enabled/otro.conf"
comprobar "no cambió nada" bash -c "[[ ! -e '$(sitio)' && ! -e '$JEN_RAIZ/etc/jennymakeup' ]]"
raiz_nueva ipfija
sitio_ajeno otro.conf 'server {\n    listen 203.0.113.7:443 ssl;\n    server_name otra.com;\n}\n'
comprobar "un sitio escucha en una IP fija: se detiene" sale_con 1 instalar
comprobar "lo explica" contiene "$SALIDA" "escuchan en una IP fija"
raiz_nueva ipv6
sitio_ajeno otro.conf 'server {\n    listen 443 ssl;\n    listen [::]:443 ssl;\n    server_name otra.com;\n}\n'
comprobar "si los demás usan IPv6, el nuestro también" bash -c "bash '$OPS/instalar.sh' > '$SALIDA' 2>&1 && grep -qF 'listen [::]:443 ssl;' '$(sitio)'"

echo "== deploy no tiene ninguna clave pública"
raiz_nueva sinclaves
printf '# nada\n\n' > "$JEN_RAIZ/home/deploy/.ssh/authorized_keys"
comprobar "se detiene" sale_con 1 instalar
comprobar "explica por qué" contiene "$SALIDA" "no tiene ninguna clave pública que sirva para publicar"
comprobar "no creó nada" bash -c "[[ ! -e '$JEN_RAIZ/etc/jennymakeup' && ! -s '$JEN_E/usuarios' ]]"
comprobar "con --simular también se detiene" sale_con 1 instalar --simular
printf 'restrict,command="/var/www/tienda/bin/deploy.sh" %s\n' "$CLAVE_PUBLICA" > "$JEN_RAIZ/home/deploy/.ssh/authorized_keys"
comprobar "si la única que hay está atada a un comando, también" sale_con 1 instalar

echo "== Claves con opciones, comentarios y líneas que no son claves"
raiz_nueva opciones
{ printf '# comentario\n'
  printf 'from="10.0.0.1,10.0.0.2",environment="AVISO=hola mundo,command=nada" %s\n' "$CLAVE_PUBLICA"
  printf 'esto no es una clave\n'
  printf 'cert-authority %s\n' "$CLAVE_PUBLICA"
  printf 'restrict,command="/var/www/tienda/bin/deploy.sh" %s\n' "$CLAVE_PUBLICA"
  printf 'COMMAND="bash -c \\"exit 0\\"",no-pty %s\n' "$CLAVE_PUBLICA"
} > "$JEN_RAIZ/home/deploy/.ssh/authorized_keys"
comprobar "termina bien" sale_con 0 instalar
comprobar "pasa solo la clave, con restrict delante de sus opciones" test "$(cat "$JEN_RAIZ/home/jennymakeup-deploy/.ssh/authorized_keys")" = "restrict,from=\"10.0.0.1,10.0.0.2\",environment=\"AVISO=hola mundo,command=nada\" $CLAVE_PUBLICA"
comprobar "las dos que están atadas a un comando no pasan, y lo dice" test "$(grep -c 'no se copia una clave atada a un comando' "$SALIDA")" = 2
comprobar "muestra las opciones con que queda" contiene "$SALIDA" 'opciones: restrict,from="10.0.0.1,10.0.0.2"'

echo "== sshd no dejaría entrar a la cuenta que publica"
raiz_nueva sshd
printf 'allowusers deploy\nallowusers root\npubkeyauthentication yes\nauthorizedkeysfile .ssh/authorized_keys\n' > "$JEN_E/sshd.txt"
comprobar "instala igual" sale_con 0 instalar
comprobar "avisa claramente" bash -c "grep -F '!!' '$SALIDA' | grep -F 'NO dejaría entrar' | grep -qF 'AllowUsers no lo nombra'"
comprobar "no toca sshd" bash -c "! grep -Eq 'systemctl (reload|restart|try-restart) (ssh|sshd)' '$JEN_E/llamadas.log' && [[ ! -e '$JEN_RAIZ/etc/ssh' ]]"
printf 'allowusers dep* jennymakeup-*@10.0.0.*\npubkeyauthentication yes\nauthorizedkeysfile .ssh/authorized_keys\n' > "$JEN_E/sshd.txt"
comprobar "si AllowUsers lo nombra con un patrón, no avisa" bash -c "bash '$OPS/instalar.sh' > '$SALIDA' 2>&1 && ! grep -qF 'NO dejaría entrar' '$SALIDA'"

echo "== PostgreSQL no permite peer"
raiz_nueva peer
touch "$JEN_E/peer_falla"
comprobar "se detiene" sale_con 1 instalar
comprobar "explica pg_hba sin editarlo" contiene "$SALIDA" "NO edita pg_hba.conf"
comprobar "no llegó a nginx" test ! -e "$(sitio)"

echo "== El rol podría leer tablas de la base ajena"
raiz_nueva ajena
echo 4 > "$JEN_E/tablas_visibles"
comprobar "termina, con aviso" bash -c "bash '$OPS/instalar.sh' > '$SALIDA' 2>&1 && grep -q 'podría leer 4 tablas' '$SALIDA'"

echo "== Otro sitio deja de responder después de recargar"
raiz_nueva vecino
# El otro sitio «se cae» en cuanto nginx recarga: lo simula un systemctl que envuelve al de mentira.
mkdir -p "$BASE_TMP/envoltorio"
printf '#!/usr/bin/env bash\n[[ "$*" == "reload nginx" ]] && touch "$JEN_E/vecino_caido"\nexec "%s/pruebas/falsos/systemctl" "$@"\n' "$OPS" > "$BASE_TMP/envoltorio/systemctl"
chmod +x "$BASE_TMP/envoltorio/systemctl"
comprobar "se detiene" sale_con 1 env PATH="$BASE_TMP/envoltorio:$PATH" bash "$OPS/instalar.sh"
comprobar "quita nuestra configuración" bash -c "grep -q 'Se quitó nuestra configuración' '$SALIDA' && [[ ! -e '$(sitio)' ]]"

echo "== nginx recarga pero sigue con la configuración anterior"
raiz_nueva viejo
touch "$JEN_E/nginx_viejo"
comprobar "se detiene" sale_con 1 instalar
comprobar "lo explica y quita nuestra configuración" bash -c "grep -q 'no tomó la configuración nueva' '$SALIDA' && [[ ! -e '$(sitio)' ]]"
comprobar "no llegó a pedir el certificado" bash -c "! grep -q certonly '$JEN_E/llamadas.log'"

echo "== Poca memoria disponible"
raiz_nueva memoria
printf 'MemAvailable:    350000 kB\n' > "$JEN_E/meminfo"
comprobar "se detiene sin cambiar nada" bash -c "! bash '$OPS/instalar.sh' > '$SALIDA' 2>&1 && [[ ! -e '$JEN_RAIZ/etc/jennymakeup' ]]"

# ---------------------------------------------------------------------------------------------------------
fi
if quiere despliegue; then
mkdir -p "$BASE_TMP/envoltorio"
echo "== Despliegue"
raiz_nueva despliegue
preparar_instalado
APP="$JEN_RAIZ/var/www/jennymakeup"
export JEN_SSH=ssh JEN_SCP=scp JEN_CURL=curl JEN_ESPERA_SALUD=4 JEN_EMPAQUETAR=empaquetar JEN_PAQUETES="$BASE_TMP/paquetes" JEN_IDENTIDAD=identidad
actual() { basename "$(readlink "$APP/current")"; }
desplegar() { sleep 1; bash "$OPS/desplegar.sh" --permitir-cambios; }

comprobar "simulación no se conecta" bash -c "bash '$OPS/desplegar.sh' --simular > '$SALIDA' 2>&1 && ! grep -q ssh '$JEN_E/llamadas.log'"
comprobar "primera publicación" sale_con 0 desplegar
primera=$(actual)
comprobar "current apunta a la versión y el servicio corre" bash -c "[[ -f '$APP/current/server.js' && \$(cat '$JEN_E/servicio') == active ]]"
comprobar "primera vez: sin copia previa" no_contiene "$JEN_E/llamadas.log" "start jennymakeup-backup.service"
comprobar "segunda publicación" sale_con 0 desplegar
segunda=$(actual)
comprobar "cambió de versión y recuerda la anterior" bash -c "[[ '$primera' != '$segunda' && \$(cat '$APP/.anterior') == '$primera' ]]"
comprobar "hizo la copia previa" contiene "$JEN_E/llamadas.log" "start jennymakeup-backup.service"
comprobar "no quedó la marca de publicación en curso" test ! -e "$APP/.desplegando"
comprobar "el trabajo dejó su registro y su código, y no dejó el guion ni el paquete" bash -c "[[ \$(ls '$APP/registro/'*.log | wc -l) == 2 && \$(cat '$APP/registro/'*.codigo | tr -d '\n') == 00 && -z \$(ls '$APP/entrada') ]]"
comprobar "se ve el registro del servidor mientras publica" contiene "$SALIDA" "PUBLICADA: $segunda"

echo "== Despliegue: de a uno"
touch "$JEN_E/candado_tomado"
: > "$JEN_E/llamadas.log"
comprobar "con otra publicación en marcha se niega (código 7)" sale_con 7 desplegar
comprobar "lo explica" contiene "$SALIDA" "ya hay una publicación o una vuelta atrás en marcha"
comprobar "no subió el paquete ni tocó nada" bash -c "[[ \$(basename \"\$(readlink '$APP/current')\") == '$segunda' && -z \$(ls '$APP/entrada') ]] && ! grep -Eq '^scp |restart jennymakeup' '$JEN_E/llamadas.log'"
comprobar "volver atrás también se niega (código 7)" sale_con 7 bash "$OPS/volver.sh"
comprobar "y sigue la misma versión" test "$(actual)" = "$segunda"
comprobar "estado.sh no confunde la última publicación con los intentos que se negaron" bash -c "bash '$OPS/estado.sh' > '$SALIDA' 2>&1; grep -q 'terminó bien' '$SALIDA' && ! grep -q 'DETENIDO: ya hay' '$SALIDA'"
rm -f "$JEN_E/candado_tomado"

echo "== Despliegue: la versión nueva no responde → vuelve sola"
echo la-proxima > "$JEN_E/salud_falla"
# Solo la versión que se está por publicar falla: las anteriores siguen sanas.
printf '#!/usr/bin/env bash\nif [[ "$*" == "restart jennymakeup.service" && -e "$JEN_E/salud_falla" ]] && grep -qx la-proxima "$JEN_E/salud_falla"; then basename "$(readlink "$JEN_RAIZ/var/www/jennymakeup/current")" > "$JEN_E/salud_falla"; fi\nexec "%s/pruebas/falsos/systemctl" "$@"\n' "$OPS" > "$BASE_TMP/envoltorio/systemctl"
comprobar "sale con código 4" sale_con 4 env PATH="$BASE_TMP/envoltorio:$PATH" bash -c "sleep 1; bash '$OPS/desplegar.sh' --permitir-cambios"
comprobar "el sitio quedó con la versión anterior, corriendo" bash -c "[[ \$(basename \"\$(readlink '$APP/current')\") == '$segunda' && \$(cat '$JEN_E/servicio') == active ]]"
comprobar "lo explica" contiene "$SALIDA" "quedó funcionando con la anterior"
rm -f "$JEN_E/salud_falla"
comprobar "estado.sh cuenta cómo terminó esa publicación" bash -c "bash '$OPS/estado.sh' > '$SALIDA' 2>&1 && grep -q 'FALLÓ, y el sitio quedó con la versión anterior' '$SALIDA'"

echo "== Despliegue: las migraciones o el arranque fallan → vuelve sola"
printf '#!/usr/bin/env bash\nif [[ "$*" == "restart jennymakeup.service" && ! -s "$JEN_E/arranque_falla" ]]; then basename "$(readlink "$JEN_RAIZ/var/www/jennymakeup/current")" > "$JEN_E/arranque_falla"; fi\nexec "%s/pruebas/falsos/systemctl" "$@"\n' "$OPS" > "$BASE_TMP/envoltorio/systemctl"
comprobar "sale con código 4" sale_con 4 env PATH="$BASE_TMP/envoltorio:$PATH" bash -c "sleep 1; bash '$OPS/desplegar.sh' --permitir-cambios"
comprobar "sigue la versión anterior" test "$(actual)" = "$segunda"
rm -f "$JEN_E/arranque_falla"

echo "== Despliegue: la huella no coincide"
touch "$JEN_E/subida_corrupta"
versiones_antes=$(find "$APP/releases" -mindepth 1 -maxdepth 1 | wc -l)
comprobar "sale con código 3" sale_con 3 desplegar
comprobar "no cambia la versión ni deja restos" bash -c "[[ \$(basename \"\$(readlink '$APP/current')\") == '$segunda' && \$(find '$APP/releases' -mindepth 1 -maxdepth 1 | wc -l) == '$versiones_antes' && -z \$(ls '$APP/entrada') ]]"
rm -f "$JEN_E/subida_corrupta"

echo "== Despliegue: la copia previa falla → no publica"
touch "$JEN_E/backup_falla"
comprobar "se detiene" sale_con 1 desplegar
comprobar "sigue la versión anterior" test "$(actual)" = "$segunda"
rm -f "$JEN_E/backup_falla"

echo "== Despliegue: sin conexión"
touch "$JEN_E/ssh_falla"
comprobar "se detiene sin publicar" sale_con 1 desplegar
comprobar "dice qué puede faltar" contiene "$SALIDA" "la crea ops/instalar.sh en el servidor"
rm -f "$JEN_E/ssh_falla"

echo "== Despliegue: de dónde sale el contenido"
: > "$JEN_E/llamadas.log"
echo '*' > "$JEN_E/salud_falla"
comprobar "si el sitio publicado no contesta, no se adivina (código 9)" sale_con 9 desplegar
comprobar "no llegó a empaquetar" no_contiene "$JEN_E/llamadas.log" "empaquetar"
rm -f "$JEN_E/salud_falla"
echo panel > "$JEN_E/contenido"
comprobar "hecha la carga inicial, publica" sale_con 0 desplegar
comprobar "y el paquete se arma sin fotos" contiene "$JEN_E/llamadas.log" "empaquetar CONTENIDO=base"
rm -f "$JEN_E/contenido"
comprobar "antes de la carga, con el contenido del repositorio" bash -c "bash '$OPS/volver.sh' > /dev/null 2>&1; : > '$JEN_E/llamadas.log'; sleep 1; bash '$OPS/desplegar.sh' --permitir-cambios > '$SALIDA' 2>&1 && grep -qx 'empaquetar CONTENIDO=' '$JEN_E/llamadas.log'"
primera=$(cat "$APP/.anterior")

echo "== Volver atrás a mano"
comprobar "vuelve a la anterior" sale_con 0 bash "$OPS/volver.sh"
comprobar "current es la que estaba antes" test "$(actual)" = "$primera"
comprobar "una versión inexistente se rechaza" sale_con 1 bash "$OPS/volver.sh" 20200101-000000-noexiste
comprobar "estado funciona" bash -c "bash '$OPS/estado.sh' > '$SALIDA' 2>&1 && grep -q '$primera' '$SALIDA'"

echo "== Publicar antes de instalar"
raiz_nueva sininstalar
comprobar "se detiene" sale_con 1 desplegar
comprobar "dice qué falta" contiene "$SALIDA" "falta correr ops/instalar.sh en el servidor"
export JEN_RAIZ="$BASE_TMP/despliegue" JEN_E="$BASE_TMP/despliegue.estado"
SALIDA="$BASE_TMP/despliegue.salida"

echo "== Despliegue: identidad del negocio"
vigente=$(actual)
: > "$JEN_E/llamadas.log"
echo 1 > "$JEN_E/identidad_codigo"
comprobar "con un dato ajeno en el código no publica (código 10)" sale_con 10 desplegar
comprobar "ni se conecta al servidor" no_contiene "$JEN_E/llamadas.log" "ssh"
echo 2 > "$JEN_E/identidad_codigo"
comprobar "si no se pudo comprobar el código, tampoco" sale_con 10 desplegar
rm "$JEN_E/identidad_codigo"
echo 1 > "$JEN_E/identidad_sitio"
comprobar "con un dato ajeno ya en línea no publica (código 10)" sale_con 10 desplegar
comprobar "manda a corregirlo en el panel" contiene "$SALIDA" "corregilos ahí"
comprobar "sigue la misma versión" test "$(actual)" = "$vigente"
printf '0\n1\n' > "$JEN_E/identidad_sitio"
comprobar "si el cruce lo trae la versión nueva, sale con 10" sale_con 10 desplegar
comprobar "y vuelve sola a la anterior" test "$(actual)" = "$vigente"
comprobar "pedida por su nombre" contiene "$SALIDA" "$vigente"
printf '0\n3\n' > "$JEN_E/identidad_sitio"
comprobar "si la versión nueva deja de mostrar el WhatsApp, sale con 10" sale_con 10 desplegar
comprobar "y también vuelve a la anterior" test "$(actual)" = "$vigente"
echo 3 > "$JEN_E/identidad_sitio"
comprobar "si todavía no hay WhatsApp cargado, publica y avisa" sale_con 0 desplegar
comprobar "dice dónde cargarlo" contiene "$SALIDA" "Cargalo en el panel"
printf '1\n0\n' > "$JEN_E/identidad_sitio"
comprobar "--corrige-identidad publica la versión que lo arregla" bash -c "sleep 1; bash '$OPS/desplegar.sh' --permitir-cambios --corrige-identidad > '$SALIDA' 2>&1"
printf '2\n1\n' > "$JEN_E/identidad_sitio"
comprobar "si antes no se pudo revisar y ahora hay un cruce, sale con 10" sale_con 10 desplegar
comprobar "y dice cómo volver" contiene "$SALIDA" "o volvé con: bash ops/volver.sh 2"
printf '2\n0\n' > "$JEN_E/identidad_sitio"
comprobar "sin sitio en línea todavía, publica y revisa después" sale_con 0 desplegar
rm "$JEN_E/identidad_sitio"
echo 1 > "$JEN_E/identidad_rutas"
comprobar "si el dominio ya no lleva a este negocio, no publica (código 10)" sale_con 10 desplegar
printf '0\n1\n' > "$JEN_E/identidad_rutas"
comprobar "si las rutas fallan después de publicar, avisa con 10 y no vuelve atrás" bash -c "sleep 1; bash '$OPS/desplegar.sh' --permitir-cambios --sin-compilar > '$SALIDA' 2>&1; [[ \$? == 10 ]] && grep -q 'CRUCE DE RUTAS' '$SALIDA' && ! grep -q 'se vuelve a ella' '$SALIDA'"
printf '0\n2\n' > "$JEN_E/identidad_rutas"
comprobar "si después no se pudieron probar, lo dice (código 6)" sale_con 6 desplegar
rm "$JEN_E/identidad_rutas"

echo "== Se conservan las últimas 5 versiones"
for _ in 1 2 3 4 5; do desplegar > /dev/null 2>&1; done
comprobar "quedan 5 (más la anterior, si es más vieja)" bash -c "n=\$(find '$APP/releases' -mindepth 1 -maxdepth 1 -type d | wc -l); (( n >= 5 && n <= 6 ))"
comprobar "la publicada sigue estando" test -f "$APP/current/server.js"

# ---------------------------------------------------------------------------------------------------------
fi
if quiere copias; then
echo "== Copias de seguridad"
raiz_nueva copias
preparar_instalado
mkdir -p "$JEN_RAIZ/var/www/jennymakeup/releases/20260101-000000-abc"
touch "$JEN_RAIZ/var/www/jennymakeup/releases/20260101-000000-abc/server.js"
( cd "$JEN_RAIZ/var/www/jennymakeup" && ln -sfn releases/20260101-000000-abc current )
echo active > "$JEN_E/servicio"
LIB="$JEN_RAIZ/usr/local/lib/jennymakeup"
COPIAS="$JEN_RAIZ/var/backups/jennymakeup"
mkdir -p "$JEN_RAIZ/var/lib/jennymakeup/uploads/"{publicas,privadas/partes/x}
echo foto1 > "$JEN_RAIZ/var/lib/jennymakeup/uploads/publicas/a.avif"
echo base1 > "$JEN_RAIZ/var/lib/jennymakeup/uploads/privadas/a.jpg"
echo parte > "$JEN_RAIZ/var/lib/jennymakeup/uploads/privadas/partes/x/0"
copia() { sleep 1; FALSO_USUARIO=jennymakeup bash "$LIB/backup.sh"; }
comprobar "como root se niega" sale_con 2 bash "$LIB/backup.sh"
comprobar "primera copia" sale_con 0 copia
ultima=$(find "$COPIAS/copias" -mindepth 1 -maxdepth 1 -type d | sort | tail -n 1)
comprobar "trae base, conteos, fotos, huellas y marca" test -s "$ultima/base.dump" -a -s "$ultima/conteos.tsv" -a -f "$ultima/fotos/publicas/a.avif" -a -f "$ultima/fotos/privadas/a.jpg" -a -f "$ultima/SHA256SUMS" -a -f "$ultima/LISTO"
comprobar "lo que se está subiendo no entra en la copia" test ! -e "$ultima/fotos/privadas/partes"
comprobar "huellas correctas" bash -c "cd '$ultima' && sha256sum --quiet -c SHA256SUMS"
ESTADO="$JEN_RAIZ/var/lib/jennymakeup/estado"
comprobar "deja el aviso para el panel: salió bien" aviso_es "$ESTADO/copias.json" bien
echo foto2 > "$JEN_RAIZ/var/lib/jennymakeup/uploads/publicas/b.avif"
comprobar "segunda copia" sale_con 0 copia
comprobar "ULTIMA_OK anotada" contiene "$COPIAS/ULTIMA_OK" "2 copias guardadas"
touch "$JEN_E/pg_dump_falla"
comprobar "si pg_dump falla, la copia falla" sale_con 1 copia
comprobar "queda el aviso y no queda una copia a medias" bash -c "[[ -s '$COPIAS/ULTIMA_FALLA' && \$(find '$COPIAS/copias' -mindepth 1 -maxdepth 1 -type d | wc -l) == 2 ]]"
comprobar "el panel se entera de que falló, y por qué" bash -c "grep -q 'No se pudo hacer la copia de seguridad: pg_dump no terminó bien' '$ESTADO/copias.json'"
comprobar "el aviso de falla está bien formado" aviso_es "$ESTADO/copias.json" mal
rm -f "$JEN_E/pg_dump_falla"

echo "== Avisos para el panel"
anotar() { bash "$LIB/anotar-estado.sh" "$@"; }
anotar salud mal 'con "comillas", una \barra y'$'\n''otra línea'$'\t''con tabulación'
comprobar "un detalle con comillas, barras y saltos de línea no rompe el JSON" aviso_es "$ESTADO/salud.json" mal
comprobar "y se sigue leyendo" contiene "$ESTADO/salud.json" 'con comillas, una barra y otra línea con tabulación'
comprobar "se escribe aparte y se renombra: no quedan temporales" bash -c "[[ -z \$(find '$ESTADO' -name '.*' -type f) ]]"
comprobar "no acepta otra cosa que copias, restauracion, tareas o salud" bash -c "! bash '$LIB/anotar-estado.sh' ../../etc/passwd mal x"
anotar --falla-de jennymakeup-backup
comprobar "systemd avisa que la tarea no terminó, pero no pisa el motivo que la tarea ya anotó" contiene "$ESTADO/copias.json" "pg_dump no terminó bien"
rm -f "$ESTADO/copias.json"
anotar --falla-de jennymakeup-backup
comprobar "si la tarea no llegó a anotar nada, queda el aviso de systemd" bash -c "grep -q 'La copia de seguridad no terminó' '$ESTADO/copias.json'"
rm -f "$ESTADO/salud.json"
anotar --falla-de jennymakeup-prueba-restauracion; anotar --falla-de jennymakeup-salud; anotar --falla-de jennymakeup-diaria
comprobar "lo mismo para la prueba de restauración, la tarea diaria y el control de salud" bash -c "grep -q '\"mal\"' '$ESTADO/restauracion.json' && grep -q 'La tarea diaria no terminó' '$ESTADO/tareas.json' && grep -q 'no pudo correr' '$ESTADO/salud.json'"
rm -f "$ESTADO/salud.json"

echo "== Rotación"
for dia in 2026-01-05 2026-03-10 2026-06-01 2026-06-20 2026-09-09 2026-10-01 2026-11-02 2026-11-20 2026-12-01 2026-12-08 2026-12-15 2026-12-18 2026-12-19 2026-12-20 2026-12-21 2026-12-22 2026-12-23 2026-12-24; do
  for hora in 050700 120000; do mkdir -p "$COPIAS/copias/${dia}_$hora/fotos"; touch "$COPIAS/copias/${dia}_$hora/LISTO"; done
done
mkdir -p "$COPIAS/copias/2026-12-22_030000"   # copia a medias, sin LISTO
comprobar "copia con rotación" sale_con 0 copia
quedan=$(find "$COPIAS/copias" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort)
comprobar "borra las viejas y las repetidas del mismo día" bash -c "! grep -q '2026-01-05\|2026-06-01_120000\|2026-12-23_050700' <<< '$quedan'"
comprobar "conserva la última de cada día reciente" grep -q '2026-12-24_120000' <<< "$quedan"
comprobar "conserva mensuales (una por mes, seis meses)" bash -c "grep -q '2026-11-20_120000' <<< '$quedan' && grep -q '2026-09-09_120000' <<< '$quedan'"
comprobar "borra la copia a medias" bash -c "! grep -q '2026-12-22_030000' <<< '$quedan'"
comprobar "cantidad razonable (entre 8 y 18)" bash -c "n=\$(wc -l <<< '$quedan'); (( n >= 8 && n <= 18 ))"

echo "== Con otra versión de PostgreSQL también instalada"
PG16="$JEN_RAIZ/usr/lib/postgresql/16/bin"
mkdir -p "$PG16"
for comando in pg_dump pg_restore; do
  printf '#!/usr/bin/env bash\necho "del 16: %s" >> "$JEN_E/llamadas.log"\nexec "%s" "$@"\n' "$comando" "$(command -v "$comando")" > "$PG16/$comando"
  chmod +x "$PG16/$comando"
done
usa_solo_las_del_16() { : > "$JEN_E/llamadas.log"; "$@" && ! grep -B 1 -E '^pg_(dump|restore) ' "$JEN_E/llamadas.log" | grep -v '^--$' | grep -vE '^(del 16: |pg_(dump|restore) )' && grep -q '^del 16: ' "$JEN_E/llamadas.log"; }
comprobar "copia y verifica con las herramientas de la versión de la base" usa_solo_las_del_16 copia
comprobar "la prueba de restauración también" usa_solo_las_del_16 bash "$LIB/probar-restauracion.sh"
comprobar "y restaurar" usa_solo_las_del_16 bash "$LIB/restaurar.sh" ultima
rm -rf "$PG16"

echo "== Prueba de restauración y restauración"
comprobar "la prueba pasa" sale_con 0 bash "$LIB/probar-restauracion.sh"
comprobar "borra la base temporal" bash -c "! grep -q jennymakeup_prueba '$JEN_E/bases'"
comprobar "anota el resultado" contiene "$COPIAS/ULTIMA_PRUEBA" "BIEN"
comprobar "y deja el aviso para el panel" aviso_es "$ESTADO/restauracion.json" bien
comprobar "restaura y cuenta como el dueño de la base, no como postgres" bash -c "grep -q '^pg_restore -U jennymakeup' '$JEN_E/llamadas.log' && ! grep -q -- '--role' '$JEN_E/llamadas.log' && grep -Eq '^psql\[jennymakeup\] .*-d jennymakeup_prueba_' '$JEN_E/llamadas.log' && ! grep -Eq '^psql\[postgres\] .*-d jennymakeup_prueba_' '$JEN_E/llamadas.log'"
echo jennymakeup_prueba_1000000000 >> "$JEN_E/bases"; reciente="jennymakeup_prueba_$(( $(date +%s) - 600 ))"; echo "$reciente" >> "$JEN_E/bases"
comprobar "la prueba siguiente pasa" sale_con 0 bash "$LIB/probar-restauracion.sh"
comprobar "borra la base temporal que dejó una prueba cortada hace tiempo" bash -c "! grep -qx jennymakeup_prueba_1000000000 '$JEN_E/bases'"
comprobar "no toca una de hace un rato (puede estar corriendo)" grep -qx "$reciente" "$JEN_E/bases"
sed -i "/^$reciente\$/d" "$JEN_E/bases"
printf 'public.clientas\t3\npublic.reservas\t6\n' > "$JEN_E/conteos_restaurados.tsv"
comprobar "si las cantidades difieren, falla" sale_con 1 bash "$LIB/probar-restauracion.sh"
comprobar "igual borra la base temporal y lo anota" bash -c "! grep -q jennymakeup_prueba '$JEN_E/bases' && grep -q FALLÓ '$COPIAS/ULTIMA_PRUEBA'"
comprobar "el panel se entera, con el motivo" bash -c "grep -q 'no tiene las mismas cantidades' '$ESTADO/restauracion.json'"
comprobar "un nombre de copia mal escrito no deja ningún aviso" bash -c "rm -f '$ESTADO/restauracion.json'; ! bash '$LIB/probar-restauracion.sh' 2020-01-01_000000 > /dev/null 2>&1 && [[ ! -e '$ESTADO/restauracion.json' ]]"
rm -f "$JEN_E/conteos_restaurados.tsv"
comprobar "restaurar deja una base nueva y no toca la real" bash -c "bash '$LIB/restaurar.sh' ultima > '$SALIDA' 2>&1 && grep -q '^jennymakeup_restaurada_' '$JEN_E/bases' && grep -qx jennymakeup '$JEN_E/bases' && ! grep -q 'systemctl stop' '$JEN_E/llamadas.log'"
echo "no" > "$JEN_E/tty"
comprobar "sobre la real, sin la confirmación exacta no hace nada" bash -c "! JEN_TTY='$JEN_E/tty' bash '$LIB/restaurar.sh' ultima --sobre-la-real > '$SALIDA' 2>&1 && ! grep -q jennymakeup_anterior '$JEN_E/bases'"
echo "RESTAURAR jennymakeup" > "$JEN_E/tty"
sobre_la_real() { JEN_TTY="$JEN_E/tty" JEN_ESPERA_SALUD=2 bash "$LIB/restaurar.sh" ultima --sobre-la-real; }
DATOS="$JEN_RAIZ/var/lib/jennymakeup"
# Lo que tiene que seguir igual cuando una restauración falla: las bases, las carpetas de fotos y su contenido.
foto_de_todo() { sort "$JEN_E/bases"; ( cd "$DATOS" && find . -path ./estado -prune -o -print | sort ); cat "$DATOS/uploads/publicas/b.avif" "$JEN_E/servicio"; }
antes=$(foto_de_todo)

echo "== Restauración sobre la real que falla a mitad de camino"
comprobar "sin lugar en el disco no empieza" bash -c "! JEN_MARGEN_MB=999999999 JEN_TTY='$JEN_E/tty' bash '$LIB/restaurar.sh' ultima --sobre-la-real > '$SALIDA' 2>&1 && grep -q 'no hay lugar en el disco' '$SALIDA'"
comprobar "y no cambió nada" test "$antes" = "$(foto_de_todo)"
touch "$JEN_E/rsync_falla"; : > "$JEN_E/llamadas.log"
comprobar "si falla la copia de las fotos, se detiene" sale_con 23 sobre_la_real
comprobar "el sitio no llegó a apagarse" no_contiene "$JEN_E/llamadas.log" "systemctl stop jennymakeup.service"
comprobar "no queda nada a medias: ni la base preparada ni las fotos preparadas" test "$antes" = "$(foto_de_todo)"
comprobar "lo dice" contiene "$SALIDA" "antes de tocar nada de lo que está en uso"
rm -f "$JEN_E/rsync_falla"
touch "$JEN_E/rename_falla"; : > "$JEN_E/llamadas.log"
comprobar "si falla el cambio de nombre de las bases, se detiene" sale_con 3 sobre_la_real
comprobar "apagó el sitio y lo volvió a prender" bash -c "grep -q 'systemctl stop jennymakeup.service' '$JEN_E/llamadas.log' && grep -q 'systemctl start jennymakeup.service' '$JEN_E/llamadas.log'"
comprobar "quedó todo como antes de empezar, y el sitio andando" test "$antes" = "$(foto_de_todo)"
comprobar "lo dice" contiene "$SALIDA" "Quedó todo como antes de empezar"
rm -f "$JEN_E/rename_falla"
# El sitio no arranca con los datos restaurados: mientras estén puestos (existe uploads.anterior-…), no responde.
mkdir -p "$BASE_TMP/envoltorio"
printf '#!/usr/bin/env bash\ncompgen -G "$JEN_RAIZ/var/lib/jennymakeup/uploads.anterior-*" > /dev/null && exit 7\nexec "%s/pruebas/falsos/curl" "$@"\n' "$OPS" > "$BASE_TMP/envoltorio/curl"
chmod +x "$BASE_TMP/envoltorio/curl"
comprobar "si el sitio no responde con lo restaurado, se detiene" sale_con 1 env PATH="$BASE_TMP/envoltorio:$PATH" JEN_TTY="$JEN_E/tty" JEN_ESPERA_SALUD=2 bash "$LIB/restaurar.sh" ultima --sobre-la-real
comprobar "volvieron la base y las fotos de antes, y el sitio responde" test "$antes" = "$(foto_de_todo)"
rm -f "$BASE_TMP/envoltorio/curl"
# Ni deshaciendo vuelve a responder: tiene que decir exactamente cómo quedó.
echo '*' > "$JEN_E/salud_falla"
comprobar "si ni con lo de antes responde, se detiene" sale_con 1 sobre_la_real
comprobar "igual dejó la base y las fotos de antes" test "$antes" = "$(foto_de_todo)"
comprobar "y dice en qué estado quedó y cómo seguir" bash -c "grep -q 'NO SE PUDO DEJAR TODO COMO ESTABA' '$SALIDA' && grep -q 'sudo systemctl start jennymakeup.service' '$SALIDA' && grep -q 'es la que estaba en uso antes de empezar' '$SALIDA'"
rm -f "$JEN_E/salud_falla"
echo active > "$JEN_E/servicio"

echo "== Restauración sobre la real"
comprobar "sobre la real, con confirmación" sale_con 0 sobre_la_real
comprobar "queda la carpeta de fotos sin publicar" test -d "$DATOS/uploads/privadas"
comprobar "restaura como el dueño de la base, no como postgres" bash -c "grep -q '^pg_restore -U jennymakeup' '$JEN_E/llamadas.log' && ! grep -q -- '--role' '$JEN_E/llamadas.log'"
comprobar "la base anterior queda guardada y las fotos anteriores también" bash -c "grep -q '^jennymakeup_anterior_' '$JEN_E/bases' && grep -qx jennymakeup '$JEN_E/bases' && ls -d '$JEN_RAIZ'/var/lib/jennymakeup/uploads.anterior-* && [[ -f '$JEN_RAIZ/var/lib/jennymakeup/uploads/publicas/b.avif' ]]"
comprobar "exportar: lista y nombre inválido" bash -c "bash '$LIB/exportar-backup.sh' lista | grep -q ULTIMA_OK && ! bash '$LIB/exportar-backup.sh' ../../etc/passwd > /dev/null 2>&1"
comprobar "exportar: la copia sale como tar" bash -c "bash '$LIB/exportar-backup.sh' \$(bash '$LIB/exportar-backup.sh' ultima) | tar -tf - | grep -q base.dump"

echo "== Control de salud"
salud() { bash "$LIB/salud.sh"; }
: > "$JEN_E/llamadas.log"
comprobar "sano: no hace nada" bash -c "bash '$LIB/salud.sh' && ! grep -q restart '$JEN_E/llamadas.log'"
echo '*' > "$JEN_E/salud_falla"
salud > /dev/null; salud > /dev/null
comprobar "dos fallas: todavía no reinicia" no_contiene "$JEN_E/llamadas.log" "restart jennymakeup.service"
salud > /dev/null
comprobar "tercera falla: reinicia solo jennymakeup.service" bash -c "grep -q 'restart jennymakeup.service' '$JEN_E/llamadas.log' && ! grep -Eq 'restart (nginx|postgres)' '$JEN_E/llamadas.log'"
comprobar "y deja el aviso para el panel" bash -c "grep -q 'se reinició solo' '$ESTADO/salud.json'"
comprobar "el aviso está bien formado" aviso_es "$ESTADO/salud.json" mal
: > "$JEN_E/llamadas.log"
salud > /dev/null; salud > /dev/null; salud > /dev/null
comprobar "no vuelve a reiniciar antes de 30 minutos" no_contiene "$JEN_E/llamadas.log" "restart jennymakeup.service"
comprobar "pero avisa que reiniciar no alcanzó" bash -c "grep -q 'reiniciarlo no lo arregló' '$ESTADO/salud.json'"
rm -f "$JEN_E/salud_falla"
salud > /dev/null
comprobar "cuando vuelve a responder, lo anota" aviso_es "$ESTADO/salud.json" bien
huella_aviso=$(sha256sum "$ESTADO/salud.json")
sleep 1; salud > /dev/null
comprobar "y no lo reescribe cada cinco minutos" test "$huella_aviso" = "$(sha256sum "$ESTADO/salud.json")"

echo "== Desinstalación"
comprobar "simulación no borra nada" bash -c "bash '$OPS/desinstalar.sh' --simular > '$SALIDA' 2>&1 && [[ -e '$(sitio)' && -e '$JEN_RAIZ/etc/sudoers.d/jennymakeup' ]]"
comprobar "desinstala" sale_con 0 bash "$OPS/desinstalar.sh"
comprobar "quita servicio, sudoers, sitio y scripts" bash -c "[[ ! -e '$(sitio)' && ! -e '$JEN_RAIZ/etc/sudoers.d/jennymakeup' && ! -e '$JEN_RAIZ/etc/systemd/system/jennymakeup.service' && ! -e '$LIB' ]]"
comprobar "avisa que la cuenta que publica queda, y cómo cerrarle la entrada" bash -c "grep -q jennymakeup-deploy '$JEN_E/usuarios' && grep -q 'sudo rm /home/jennymakeup-deploy/.ssh/authorized_keys' '$SALIDA'"
comprobar "deja datos, copias, configuración y el sitio ajeno" bash -c "[[ -d '$COPIAS/copias' && -f '$JEN_RAIZ/etc/jennymakeup/app.env' && -d '$JEN_RAIZ/var/lib/jennymakeup/uploads' && -f '$JEN_RAIZ/etc/nginx/sites-enabled/vecino.example' ]] && grep -qx jennymakeup '$JEN_E/bases'"
echo "BORRAR TODO jennymakeup" > "$JEN_E/tty"
comprobar "borrar todo, también las bases que dejó una restauración" bash -c "grep -q '^jennymakeup_anterior_' '$JEN_E/bases' && JEN_TTY='$JEN_E/tty' bash '$OPS/desinstalar.sh' --borrar-datos > '$SALIDA' 2>&1 && ! grep -q jennymakeup '$JEN_E/bases' && [[ ! -e '$JEN_RAIZ/etc/jennymakeup' && ! -e '$JEN_RAIZ/var/lib/jennymakeup' ]]"
comprobar "las copias siguen" test -d "$COPIAS/copias"
comprobar "borró también la cuenta que publica" bash -c "! grep -q jennymakeup-deploy '$JEN_E/usuarios' && grep -q 'userdel --remove jennymakeup-deploy' '$JEN_E/llamadas.log'"

fi

printf '\n%s comprobaciones bien, %s mal\n' "$BIEN" "$MAL"
(( MAL == 0 ))
