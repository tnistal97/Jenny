#!/usr/bin/env bash
# Ensayo general de la instalación, en una máquina virtual DESCARTABLE de GitHub.
#
# Arma algo parecido al servidor (Ubuntu 26.04, systemd, PostgreSQL 16, nginx, certbot, Node 22, el usuario `deploy` con
# sudo) y al lado un SITIO VECINO DE MENTIRA con su base, que corre como `deploy`. Después corre los mismos scripts que se usan
# de verdad: instalar.sh, desplegar.sh por SSH, copias, restauración, volver atrás, renovación del certificado y
# desinstalar.sh. En el medio, alguien hace de Jenny en el navegador. Mientras tanto un vigía le pide páginas al vecino sin
# parar: si alguna falla, el ensayo falla.
#
# También rompe cosas a propósito: corta la conexión en medio de una publicación, hace fallar una restauración
# en cada paso y restaura una copia tramposa que intenta hacerse superusuaria de PostgreSQL.
#
# El certificado lo emite Pebble, el servidor de pruebas de Let's Encrypt, corriendo en la misma máquina.
# No usa ningún secreto ni se conecta al servidor real. Los datos son todos ficticios.
#
# Lo corre .github/workflows/ensayo-servidor.yml, con el paquete ya compilado en .next-servidor/paquete y, en
# $JEN_PAQUETE_WINDOWS, el que armó otra máquina con Windows.
set -Eeuo pipefail

if [[ ${GITHUB_ACTIONS:-} != true || ${RUNNER_ENVIRONMENT:-} != github-hosted || ${JEN_MAQUINA_DESCARTABLE:-} != si ]]; then
  echo "Este ensayo instala, apaga y borra cosas a propósito: solo corre en una máquina virtual descartable de GitHub." >&2
  exit 2
fi
if [[ ! -s ${JEN_PAQUETE_WINDOWS:-}/ultimo.txt ]]; then
  echo "Falta el paquete armado en Windows: JEN_PAQUETE_WINDOWS tiene que ser la carpeta que lo tiene." >&2
  exit 2
fi
for rastro in /var/www/vecino /var/www/jennymakeup /etc/jennymakeup; do
  [[ ! -e $rastro ]] || { echo "Ya existe $rastro: esta no es una máquina recién creada. No se toca nada." >&2; exit 2; }
done

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO"
DOMINIO=jennymakeup.com
VECINO=vecino.example
LIB=/usr/local/lib/jennymakeup
T=$(mktemp -d)
IP=$(hostname -I | awk '{print $1}')
CLAVE_DEPLOY=$(openssl rand -hex 16)   # vive y muere con esta máquina
export DEBIAN_FRONTEND=noninteractive

PEBBLE=https://github.com/letsencrypt/pebble/releases/download/v2.10.3/pebble-linux-amd64.tar.gz
PEBBLE_SHA256=7e33cf3e426b67e9e647c44e8cc91683caa8ab331f7a99e5e27fcee291c4c7e2

# --- Cómo se anota lo que pasa ------------------------------------------------------------------------
BIEN=0
: > "$T/fallas.txt"
fase() { printf '\n=== %s\n' "$*"; }
ok() { BIEN=$(( BIEN + 1 )); printf '    OK     %s\n' "$*"; }
falla() { printf '%s\n' "$*" >> "$T/fallas.txt"; printf '    FALLA  %s\n' "$*"; printf '::error::%s\n' "$*"; }
# correr "<título>" comando…: muestra toda la salida, plegada, y devuelve el código del comando.
correr() {
  local titulo=$1 codigo=0; shift
  printf '::group::%s\n' "$titulo"
  "$@" 2>&1 | tee "$T/salida.txt" || codigo=${PIPESTATUS[0]}
  printf '::endgroup::\n'
  return "$codigo"
}
# probar "<qué>" comando…: la salida se ve solo si falla.
probar() {
  local que=$1; shift
  if "$@" > "$T/probar.txt" 2>&1; then ok "$que"; else falla "$que"; tail -n 40 "$T/probar.txt" | sed 's/^/           /'; fi
}
# no "<qué>" comando…: el comando TIENE que fallar.
no() { local que=$1; shift; if "$@" > "$T/probar.txt" 2>&1; then falla "$que"; tail -n 20 "$T/probar.txt" | sed 's/^/           /'; else ok "$que"; fi; }
igual() { if [[ $2 == "$3" ]]; then ok "$1: $2"; else falla "$1: se esperaba «$3» y dio «$2»"; fi; }
al_salir() {
  local codigo=$?
  if (( codigo != 0 )); then
    printf '\nEl ensayo terminó con código %s.\n' "$codigo"
    printf '::group::Registros\n'
    sudo journalctl -u 'jennymakeup*' -u vecino -u pebble --no-pager -n 150 || true
    sudo tail -n 40 /var/log/nginx/error.log /var/log/nginx/jennymakeup.error.log /var/log/letsencrypt/letsencrypt.log 2>/dev/null || true
    printf '::endgroup::\n'
  fi
}
trap al_salir EXIT
trap 'printf "::error::Error inesperado en la línea %s: %s\n" "$LINENO" "$BASH_COMMAND"' ERR

codigo() { curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$@" 2>/dev/null || true; }
salto() { curl -sS -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 20 "$@" 2>/dev/null || true; }
postgres() { sudo -u postgres psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
mia() { postgres -d jennymakeup -c "$1"; }
pid_de() { systemctl show -p MainPID --value "$1"; }
PUBLICA=jennymakeup-deploy
# `deploy`: el dueño del servidor y, a la vez, el usuario con el que corre el otro sitio.
como_deploy() { ssh -i "$T/clave" -o IdentitiesOnly=yes -o BatchMode=yes deploy@127.0.0.1 "$@"; }
# La cuenta que publica este sitio. Entra con la misma clave.
como_publica() { ssh -i "$T/clave" -o IdentitiesOnly=yes -o BatchMode=yes "$PUBLICA@127.0.0.1" "$@"; }
# Como quien entra por SSH y escribe su contraseña cuando sudo la pide.
con_sudo() { printf '%s\n' "$CLAVE_DEPLOY" | como_deploy "sudo -S $*"; }
version_publicada() { como_publica 'basename "$(readlink /var/www/jennymakeup/current)"'; }
# El aviso que lee el panel, visto con el usuario de la aplicación: «bien» o «mal», y si está bien formado.
aviso() {
  sudo -u jennymakeup cat "/var/lib/jennymakeup/estado/$1.json" 2>/dev/null | node -e '
    const texto = require("fs").readFileSync(0, "utf8");
    try {
      const a = JSON.parse(texto);
      const bien = texto.trim().split("\n").length === 1 && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(a.cuando) && a.detalle.length > 0 && Object.keys(a).length === 3;
      console.log(bien ? a.resultado : "mal formado: " + texto);
    } catch { console.log("no es JSON: " + texto); }'
}
detalle_del_aviso() { sudo -u jennymakeup cat "/var/lib/jennymakeup/estado/$1.json" 2>/dev/null || true; }
# esperar <segundos> comando…: repite hasta que el comando ande.
esperar() { local limite=$(( SECONDS + $1 )); shift; until "$@" > /dev/null 2>&1; do (( SECONDS < limite )) || return 1; sleep 1; done; }
# Espera hasta N segundos a que el sitio responda.
responde() {
  local limite=$(( SECONDS + $1 ))
  until curl -fsS -o /dev/null --max-time 5 http://127.0.0.1:3300/api/salud/ 2>/dev/null; do (( SECONDS < limite )) || return 1; sleep 1; done
}

# ======================================================================================================
fase "1. Una máquina parecida al servidor"

correr "Quién escucha en esta máquina" sudo ss -ltnp
correr "Paquetes: PostgreSQL 16, nginx, certbot" bash -c '
  set -euo pipefail
  # El clúster 18 que trae la imagen ocuparía el puerto 5432, que en el servidor es del 16.
  if pg_lsclusters -h | grep -q "^18 "; then sudo pg_dropcluster --stop 18 main; fi
  sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
  sudo apt-get install -y -q --no-install-recommends postgresql-16 nginx certbot openssh-server rsync libnss3-tools
  pg_lsclusters -h | grep -q "^16 " || sudo pg_createcluster --port 5432 16 main'
sudo systemctl enable --now postgresql@16-main
# En el servidor `node` es el 22 del sistema, en /usr/bin. La imagen trae otro antes en el camino de sudo.
sudo install -m 755 "$(readlink -f "$(command -v node)")" /usr/bin/node
sudo rm -f /usr/local/bin/node
igual "node para sudo" "$(sudo bash -c 'command -v node')" /usr/bin/node
igual "puerto de PostgreSQL 16" "$(postgres -d postgres -c 'show port')" 5432
printf '    ..     %s · %s · %s · PostgreSQL %s · %s\n' "$(lsb_release -ds)" "$(systemctl --version | head -n 1)" "$(nginx -v 2>&1)" "$(postgres -d postgres -c 'show server_version')" "$(sudo --version | head -n 1)"

sudo useradd --create-home --shell /bin/bash --groups sudo,users deploy
printf 'deploy:%s\n' "$CLAVE_DEPLOY" | sudo chpasswd
ssh-keygen -q -t ed25519 -N '' -C clave-ficticia-del-ensayo -f "$T/clave"
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
# Como en el servidor: la clave de la PC y, atada a un comando, la que usa el vecino para publicarse solo.
ssh-keygen -q -t ed25519 -N '' -C clave-del-vecino -f "$T/clave-vecino"
{ printf '# la clave de la PC\n'; cat "$T/clave.pub"; printf 'esta línea no es una clave\n'
  printf 'restrict,command="/usr/bin/id -un" %s\n' "$(cat "$T/clave-vecino.pub")"; } > "$T/authorized_keys"
sudo install -m 600 -o deploy -g deploy "$T/authorized_keys" /home/deploy/.ssh/authorized_keys
# Como en el servidor: `deploy` tiene sudo con contraseña y un par de comandos sueltos sin contraseña.
printf 'deploy ALL=(root) NOPASSWD: /usr/sbin/nginx -t\n' | sudo tee /etc/sudoers.d/90-deploy-ensayo > /dev/null
sudo chmod 440 /etc/sudoers.d/90-deploy-ensayo
sudo systemctl enable --now ssh.socket 2>/dev/null || sudo systemctl enable --now ssh
mkdir -p ~/.ssh
for _ in 1 2 3 4 5; do ssh-keyscan -T 5 127.0.0.1 >> ~/.ssh/known_hosts 2>/dev/null && break; sleep 1; done
igual "entra por SSH" "$(como_deploy whoami)" deploy

# Una autoridad de certificados de mentira, en la que confía solo esta máquina.
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -days 3 -subj '/CN=Autoridad del ensayo' \
  -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout "$T/ca.key" -out "$T/ca.crt" 2>/dev/null
certificar() {
  openssl req -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes -subj "/CN=$1" -keyout "$T/$1.key" -out "$T/$1.csr" 2>/dev/null
  printf 'subjectAltName=DNS:%s\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n' "$1" > "$T/$1.ext"
  openssl x509 -req -in "$T/$1.csr" -CA "$T/ca.crt" -CAkey "$T/ca.key" -CAcreateserial -days 3 -extfile "$T/$1.ext" -out "$T/$1.crt" 2>/dev/null
}
certificar "$VECINO"; certificar localhost
sudo cp "$T/ca.crt" /usr/local/share/ca-certificates/ensayo.crt
# El sitio se pide por la dirección de la máquina y no por 127.0.0.1: así nginx ve a alguien «de afuera».
printf '%s %s www.%s\n127.0.0.1 %s\n' "$IP" "$DOMINIO" "$DOMINIO" "$VECINO" | sudo tee -a /etc/hosts > /dev/null

# El sitio vecino de mentira: su programa, su base y su sitio de nginx. Corre como `deploy`, igual que el de verdad.
sudo install -d /var/www/letsencrypt /etc/nginx/certificados-vecino
sudo install -d -o deploy -g deploy -m 755 /var/www/vecino
sudo -u deploy tee /var/www/vecino/servidor.mjs > /dev/null <<'JS'
import { createServer } from 'node:http';
createServer((_pedido, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>Vecino de mentira</title>'); }).listen(4100, '127.0.0.1');
JS
printf 'CLAVE_DEL_VECINO=de-mentira\n' | sudo -u deploy tee /var/www/vecino/.env > /dev/null
sudo chmod 600 /var/www/vecino/.env
sudo tee /etc/systemd/system/vecino.service > /dev/null <<'UNIDAD'
[Unit]
Description=Vecino de mentira del ensayo
[Service]
ExecStart=/usr/bin/node /var/www/vecino/servidor.mjs
User=deploy
[Install]
WantedBy=multi-user.target
UNIDAD
sudo cp "$T/$VECINO.crt" "$T/$VECINO.key" /etc/nginx/certificados-vecino/
sudo tee /etc/nginx/sites-available/00-default > /dev/null <<'NGINX'
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    listen 443 ssl default_server;
    listen [::]:443 ssl default_server;
    server_name _;
    ssl_reject_handshake on;
    return 444;
}
NGINX
sudo tee "/etc/nginx/sites-available/$VECINO" > /dev/null <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $VECINO www.$VECINO;
    return 301 https://$VECINO\$request_uri;
}
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name $VECINO www.$VECINO;
    ssl_certificate     /etc/nginx/certificados-vecino/$VECINO.crt;
    ssl_certificate_key /etc/nginx/certificados-vecino/$VECINO.key;
    location / { proxy_pass http://127.0.0.1:4100; }
}
NGINX
sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -s /etc/nginx/sites-available/00-default "/etc/nginx/sites-available/$VECINO" /etc/nginx/sites-enabled/
sudo systemctl daemon-reload
sudo systemctl enable --now vecino
# Si algo de la máquina tiene tomado el 443, se muestra qué es y se vuelve a probar una vez.
sudo systemctl enable --now nginx || { sudo ss -tanp '( sport = :443 or sport = :80 )'; sleep 10; sudo systemctl start nginx; }
sudo systemctl reload nginx
postgres -d postgres -c "CREATE ROLE vecino LOGIN PASSWORD 'clave-de-mentira'"
postgres -d postgres -c "CREATE DATABASE vecino OWNER vecino"
postgres -d vecino -c "SET ROLE vecino; CREATE TABLE pedidos AS SELECT n AS id, 'pedido ficticio ' || n AS detalle FROM generate_series(1, 500) n"

# Let's Encrypt de mentira (Pebble) y la cuenta de certbot que en el servidor ya existe.
curl -fsSL --retry 3 -o "$T/pebble.tgz" "$PEBBLE"
printf '%s  %s\n' "$PEBBLE_SHA256" "$T/pebble.tgz" | sha256sum -c --quiet
mkdir "$T/pebble" && tar -xzf "$T/pebble.tgz" -C "$T/pebble"
sudo install -m 755 "$(find "$T/pebble" -type f -name pebble | head -n 1)" /usr/local/bin/pebble
cat > "$T/pebble.json" <<JSON
{ "pebble": {
    "listenAddress": "127.0.0.1:14000", "managementListenAddress": "127.0.0.1:15000",
    "certificate": "$T/localhost.crt", "privateKey": "$T/localhost.key",
    "httpPort": 80, "tlsPort": 443, "ocspResponderURL": "", "externalAccountBindingRequired": false,
    "domainBlocklist": [], "retryAfter": { "authz": 1, "order": 1 }, "keyAlgorithm": "ecdsa",
    "profiles": { "default": { "description": "Ensayo", "validityPeriod": 7776000 } } } }
JSON
sudo systemd-run --quiet --unit=pebble --setenv=PEBBLE_VA_NOSLEEP=1 --setenv=PEBBLE_WFE_NONCEREJECT=0 \
  /usr/local/bin/pebble -config "$T/pebble.json"
sudo update-ca-certificates > /dev/null
for _ in $(seq 20); do curl -fsS -o "$T/raiz-pebble.pem" https://localhost:15000/roots/0 2>/dev/null && break; sleep 1; done
sudo cp "$T/raiz-pebble.pem" /usr/local/share/ca-certificates/ensayo-pebble.crt
sudo update-ca-certificates > /dev/null
export NODE_EXTRA_CA_CERTS="$T/confianza.pem"
cat "$T/ca.crt" "$T/raiz-pebble.pem" > "$NODE_EXTRA_CA_CERTS"
# Chrome tiene su propia lista: con esto el recorrido de Jenny valida el certificado igual que un celular.
mkdir -p ~/.pki/nssdb
certutil -d "sql:$HOME/.pki/nssdb" -N --empty-password
certutil -d "sql:$HOME/.pki/nssdb" -A -t 'C,,' -n ensayo -i "$T/raiz-pebble.pem"
printf '\nserver = https://localhost:14000/dir\n' | sudo tee -a /etc/letsencrypt/cli.ini > /dev/null
correr "Cuenta de certbot en la autoridad de mentira" sudo certbot register --non-interactive --agree-tos --register-unsafely-without-email
igual "el sitio vecino de mentira responde por HTTPS" "$(codigo "https://$VECINO/")" 200
igual "el dominio todavía no tiene sitio" "$(codigo "http://$DOMINIO/")" 000

# El vigía: le pide páginas a un sitio sin parar y anota cuándo no estuvo bien.
cat > "$T/vigia.mjs" <<'JS'
import { writeFileSync } from 'node:fs';
import { request } from 'node:https';
const [, , ip, sitio, texto, salida] = process.argv;
const r = { pedidos: 0, fallas: 0, primeras: [], peor_ms: 0, corte_ms: 0 };
let seguir = true, desde = null;
process.on('SIGTERM', () => { seguir = false; });
const pedir = () => new Promise((listo) => {
  const p = request({ host: ip, servername: sitio, headers: { host: sitio }, agent: false, timeout: 5000 }, (res) => {
    let cuerpo = '';
    res.on('data', (d) => { cuerpo += d; });
    res.on('end', () => listo(res.statusCode === 200 && cuerpo.includes(texto) ? null : `respondió ${res.statusCode}`));
  });
  p.on('timeout', () => p.destroy(new Error('tardó más de 5 s')));
  p.on('error', (e) => listo(e.message));
  p.end();
});
while (seguir) {
  const t = Date.now();
  const mal = await pedir();
  const ahora = Date.now();
  r.pedidos += 1;
  r.peor_ms = Math.max(r.peor_ms, ahora - t);
  if (mal) { r.fallas += 1; desde ??= t; if (r.primeras.length < 5) r.primeras.push(`${new Date(t).toISOString()} ${mal}`); }
  else if (desde !== null) { r.corte_ms += t - desde; desde = null; }
  await new Promise((ok) => setTimeout(ok, 40));
}
if (desde !== null) r.corte_ms += Date.now() - desde;
writeFileSync(salida, JSON.stringify(r));
JS
VIGIAS=()
vigilar() { node "$T/vigia.mjs" "$2" "$3" "$4" "$T/vigia-$1.json" & VIGIAS+=("$1:$!"); }
# dejar_de_vigilar <cuál>: lo que vio queda en VISTO.
dejar_de_vigilar() {
  local v
  for v in "${VIGIAS[@]}"; do
    if [[ $v == "$1:"* ]]; then kill -TERM "${v#*:}"; wait "${v#*:}"; fi
  done
  VISTO=$(cat "$T/vigia-$1.json")
}
vigilar vecino 127.0.0.1 "$VECINO" 'Vecino de mentira'

# Cómo está la máquina: todo /etc, los paquetes, PostgreSQL y qué procesos son.
foto_etc() {
  sudo find /etc -path /etc/ssl/certs -prune -o -printf '%p|%y|%m|%u:%g|%l\n' | sort > "$1"
  sudo find /etc -path /etc/ssl/certs -prune -o -type f -print0 | sudo xargs -0 sha256sum | awk '{h=$1; $1=""; print substr($0,2) "|huella|" h}' | sort >> "$1"
}
foto_postgres() {
  postgres -d postgres -c "SELECT 'rol ' || rolname FROM pg_roles UNION ALL SELECT 'base ' || datname || ' ' || coalesce(datacl::text, '-') FROM pg_database ORDER BY 1" > "$1"
  postgres -d postgres -c "SELECT 'ajuste ' || name || ' ' || setting FROM pg_settings ORDER BY 1" >> "$1"
  sudo cat "$(postgres -d postgres -c 'show hba_file')" | sha256sum >> "$1"
  # Las líneas \restrict llevan una clave al azar en cada volcado.
  sudo -u postgres pg_dump vecino | grep -v '^\\\(un\)\?restrict' | sha256sum >> "$1"
}
procesos() { printf 'nginx %s, postgresql %s, vecino %s' "$(pid_de nginx)" "$(pid_de postgresql@16-main)" "$(pid_de vecino)"; }
paquetes() { dpkg-query -W -f='${Package} ${Version}\n' | sha256sum; }
# diferencias <antes> <después> <expresión con lo permitido>
diferencias() { diff "$1" "$2" | grep '^[<>]' | grep -Ev "^[<>] ($3)" || true; }

foto_etc "$T/etc-0"; foto_postgres "$T/pg-0"; PROCESOS=$(procesos); PAQUETES=$(paquetes)

# ======================================================================================================
fase "2. La instalación, tal como la corre el dueño del servidor"
scp -q -r -i "$T/clave" -o IdentitiesOnly=yes -o BatchMode=yes ops deploy@127.0.0.1:jennymakeup-ops

export JEN_SERVIDOR="$PUBLICA@127.0.0.1" JEN_CLAVE="$T/clave"
obtuvo=0; bash ops/estado.sh > "$T/probar.txt" 2>&1 || obtuvo=$?
if (( obtuvo != 0 )) && grep -q 'la crea ops/instalar.sh en el servidor' "$T/probar.txt"; then ok "antes de instalar no se puede entrar a publicar, y el mensaje dice qué falta"; else falla "antes de instalar, estado.sh no explicó qué falta (código $obtuvo)"; cat "$T/probar.txt"; fi

# Un sshd que solo deja entrar a algunos usuarios: el instalador tiene que avisarlo y no tocarlo.
printf 'AllowUsers deploy runner\n' | sudo tee /etc/ssh/sshd_config.d/99-ensayo.conf > /dev/null
con_sudo bash jennymakeup-ops/instalar.sh --simular > "$T/probar.txt" 2>&1 || true
if grep -F '!!' "$T/probar.txt" | grep -F 'NO dejaría entrar' | grep -qF 'AllowUsers no lo nombra'; then ok "si sshd no dejaría entrar a la cuenta que publica, el instalador lo avisa"; else falla "el instalador no avisó que sshd no dejaría entrar a la cuenta que publica"; tail -n 60 "$T/probar.txt"; fi
igual "y no toca sshd" "$(sudo cat /etc/ssh/sshd_config.d/99-ensayo.conf)" "AllowUsers deploy runner"
sudo rm /etc/ssh/sshd_config.d/99-ensayo.conf

HUELLA=$(ssh-keygen -lf "$T/clave.pub" | cut -d' ' -f2)
correr "instalar.sh --simular, sin sudo" como_deploy "bash jennymakeup-ops/instalar.sh --simular" && ok "la simulación sin sudo termina bien" || falla "la simulación sin sudo no terminó bien"
correr "instalar.sh --simular, con sudo" con_sudo bash jennymakeup-ops/instalar.sh --simular && ok "la simulación con sudo termina bien" || falla "la simulación con sudo no terminó bien"
if grep -F 'clave habilitada' "$T/salida.txt" | grep -F "$HUELLA" | grep -qF clave-ficticia-del-ensayo; then ok "la simulación muestra la huella y el comentario de la clave que va a poder entrar"; else falla "la simulación no mostró la clave que va a poder entrar"; fi
no "la simulación no crea la cuenta" getent passwd "$PUBLICA"
foto_etc "$T/etc-1"; foto_postgres "$T/pg-1"
igual "simular no cambia nada en /etc" "$(diff "$T/etc-0" "$T/etc-1" | wc -l)" 0
igual "simular no cambia nada en PostgreSQL" "$(diff "$T/pg-0" "$T/pg-1" | wc -l)" 0

correr "instalar.sh" con_sudo bash jennymakeup-ops/instalar.sh || { falla "la instalación no terminó"; exit 1; }
ok "la instalación termina bien"
igual "avisos de la instalación" "$(grep -c '    !!  ' "$T/salida.txt" || true)" 0
grep '    !!  ' "$T/salida.txt" || true
if grep -F 'clave habilitada' "$T/salida.txt" | grep -F "$HUELLA" | grep -qF clave-ficticia-del-ensayo; then ok "la instalación muestra la huella y el comentario de la clave habilitada"; else falla "la instalación no mostró la clave habilitada"; fi
if grep -qF 'sshd deja entrar' "$T/salida.txt"; then ok "y comprueba que sshd deja entrar a la cuenta nueva"; else falla "la instalación no comprobó sshd"; fi

foto_etc "$T/etc-2"; foto_postgres "$T/pg-2"
CUENTAS='/etc/(passwd|group|shadow|gshadow|subuid|subgid)-?\|'
NUESTRO='/etc/jennymakeup(/|\|)|/etc/systemd/system/((multi-user|timers)\.target\.wants/)?jennymakeup|/etc/systemd/system/(multi-user|timers)\.target\.wants\||/etc/sudoers\.d/jennymakeup\||/etc/nginx/sites-(available|enabled)/jennymakeup\.com\|'
CERTIFICADO='/etc/letsencrypt/((live|archive|renewal|csr|keys)(\||/)|\.updated|\.certbot\.lock)'
extra=$(diferencias "$T/etc-1" "$T/etc-2" "$CUENTAS|$NUESTRO|$CERTIFICADO")
if [[ -z $extra ]]; then ok "en /etc solo se agregó lo nuestro"; else falla "en /etc cambió algo que no es nuestro"; printf '%s\n' "$extra" | head -n 40; fi
extra=$(diferencias "$T/pg-1" "$T/pg-2" 'rol jennymakeup|base jennymakeup ')
if [[ -z $extra ]]; then ok "en PostgreSQL solo se agregaron nuestro rol y nuestra base (ni ajustes, ni accesos, ni la base ajena)"; else falla "en PostgreSQL cambió algo que no es nuestro"; printf '%s\n' "$extra" | head -n 20; fi
igual "nginx, PostgreSQL y el vecino no se reiniciaron" "$(procesos)" "$PROCESOS"
igual "no se instaló ningún paquete" "$(paquetes)" "$PAQUETES"
igual "HTTPS con certificado válido, sin versión publicada" "$(codigo "https://$DOMINIO/")" 503

correr "instalar.sh por segunda vez" con_sudo bash jennymakeup-ops/instalar.sh && ok "se puede repetir" || falla "la segunda corrida no terminó bien"
foto_etc "$T/etc-3"
igual "la segunda corrida no cambia nada" "$(diff "$T/etc-2" "$T/etc-3" | wc -l)" 0

fase "3. Qué puede y qué no puede cada uno"
igual "la cuenta que publica entra por SSH con la clave de siempre" "$(como_publica whoami)" "$PUBLICA"
igual "su contraseña no sirve para nada" "$(sudo passwd -S "$PUBLICA" | cut -d' ' -f2)" L
igual "no está en ningún grupo más que el suyo" "$(id -Gn "$PUBLICA")" "$PUBLICA"
igual "su authorized_keys es suyo y privado" "$(sudo stat -c '%U:%a' "/home/$PUBLICA/.ssh/authorized_keys")" "$PUBLICA:600"
igual "y tiene solo la clave de deploy, con restrict adelante" "$(sudo cat "/home/$PUBLICA/.ssh/authorized_keys")" "restrict $(cat "$T/clave.pub")"
no "con esa clave no se consigue una terminal (restrict)" ssh -tt -i "$T/clave" -o IdentitiesOnly=yes -o BatchMode=yes "$PUBLICA@127.0.0.1" tty
igual "la clave del vecino sigue sirviendo para lo suyo" "$(ssh -i "$T/clave-vecino" -o IdentitiesOnly=yes -o BatchMode=yes deploy@127.0.0.1 cualquiera)" deploy
no "y con ella no se entra a la cuenta que publica" ssh -i "$T/clave-vecino" -o IdentitiesOnly=yes -o BatchMode=yes "$PUBLICA@127.0.0.1" true
no "la cuenta que publica no tiene sudo general" como_publica "sudo -n true"
probar "maneja nuestro servicio sin contraseña" como_publica "sudo -n systemctl reset-failed jennymakeup.service"
no "no puede recargar ni reiniciar nginx" como_publica "sudo -n systemctl reload nginx || sudo -n systemctl restart nginx"
no "no puede leer los secretos" como_publica "cat /etc/jennymakeup/app.env"
no "no puede leer las copias si no es exportándolas" como_publica "ls /var/backups/jennymakeup"
no "no puede emitir invitaciones" como_publica "sudo -n $LIB/invitar.sh --email=x@example.com --nombre=X"
# El vecino: ni sus archivos, ni su proceso, ni su base, ni la carpeta de su usuario.
no "no puede escribir en la carpeta del vecino" como_publica "touch /var/www/vecino/x"
no "no puede leer la configuración del vecino" como_publica "cat /var/www/vecino/.env"
no "no puede reiniciar el vecino" como_publica "sudo -n systemctl restart vecino || systemctl restart vecino"
no "no puede mandarle señales al proceso del vecino" como_publica "kill -0 $(pid_de vecino)"
no "no puede entrar a la carpeta de deploy" como_publica "ls /home/deploy"
no "no puede entrar a la base del vecino" como_publica "psql -X -q -d vecino -c 'SELECT 1'"

# Lo que NO puede `deploy`, el usuario con el que corre el vecino, sin su contraseña de sudo. Se prueba entrando
# como `deploy` por SSH: mismo usuario y mismos grupos que el proceso del vecino. Se repite más adelante,
# cuando ya hay versiones, copias y fotos que mirar.
desde_el_vecino() {
  local permisos copia
  permisos=$(como_deploy "sudo -n -l" 2>&1 || true)
  if grep -q 'nginx -t' <<< "$permisos" && ! grep -qi jennymakeup <<< "$permisos"; then ok "deploy: sudo no le da nada de este sitio sin contraseña"; else falla "deploy: sudo -n -l muestra algo de este sitio (o no se pudo consultar)"; printf '%s\n' "$permisos" | tail -n 20; fi
  no "deploy no puede listar las copias" como_deploy "ls /var/backups/jennymakeup"
  no "deploy no puede exportar las copias" como_deploy "sudo -n $LIB/exportar-backup.sh lista"
  copia=$(sudo find /var/backups/jennymakeup/copias -mindepth 2 -maxdepth 2 -name base.dump 2>/dev/null | sort | tail -n 1 || true)
  no "deploy no puede leer una copia de la base" como_deploy "cat ${copia:-/var/backups/jennymakeup/copias/ninguna/base.dump}"
  no "deploy no puede pedir una copia" como_deploy "sudo -n systemctl start jennymakeup-backup.service || systemctl start jennymakeup-backup.service"
  no "deploy no puede escribir una versión" como_deploy "mkdir /var/www/jennymakeup/releases/20300101-000000-intrusa"
  no "deploy no puede cambiar un archivo de la versión publicada" como_deploy "touch /var/www/jennymakeup/current/server.js /var/www/jennymakeup/current/intruso.js"
  no "deploy no puede cambiar a qué versión apunta current" como_deploy "ln -sfn /tmp /var/www/jennymakeup/current.nuevo && mv -Tf /var/www/jennymakeup/current.nuevo /var/www/jennymakeup/current"
  no "deploy no puede dejar un paquete en la entrada" como_deploy "touch /var/www/jennymakeup/entrada/intruso.tar.gz"
  no "deploy no puede leer el registro de las publicaciones" como_deploy "ls /var/www/jennymakeup/registro"
  no "deploy no puede reiniciar el servicio" como_deploy "sudo -n systemctl restart jennymakeup.service || systemctl restart jennymakeup.service"
  no "deploy no puede apagar el servicio" como_deploy "sudo -n systemctl stop jennymakeup.service || systemctl stop jennymakeup.service"
  no "deploy no puede leer el registro de la aplicación" como_deploy "sudo -n journalctl -u jennymakeup.service -n 200 --no-pager"
  no "deploy no puede leer app.env" como_deploy "cat /etc/jennymakeup/app.env"
  no "deploy no puede entrar a /home/$PUBLICA" como_deploy "ls /home/$PUBLICA"
  no "deploy no puede agregarse una clave en la cuenta que publica" como_deploy "tee -a /home/$PUBLICA/.ssh/authorized_keys < /home/deploy/.ssh/authorized_keys"
  no "deploy no puede emitir invitaciones" como_deploy "sudo -n $LIB/invitar.sh --email=x@example.com --nombre=X"
  no "deploy no puede entrar a la base" como_deploy "psql -X -q -d jennymakeup -c 'SELECT 1'"
  no "deploy no puede leer las fotos" como_deploy "ls /var/lib/jennymakeup/uploads/publicas"
  no "deploy no puede leer las fotos base" como_deploy "ls /var/lib/jennymakeup/uploads/privadas"
  no "deploy no puede leer los avisos del panel" como_deploy "ls /var/lib/jennymakeup/estado"
}
desde_el_vecino
no "nuestro usuario no puede leer la base del vecino" sudo -u jennymakeup psql -X -q -d vecino -c 'SELECT * FROM pedidos LIMIT 1'
no "el vecino no puede entrar a nuestra base" env PGPASSWORD=clave-de-mentira psql -X -q -h 127.0.0.1 -U vecino -d jennymakeup -c 'SELECT 1'
no "nginx no puede leer las fotos del panel: se las pide a la aplicación" sudo -u www-data ls /var/lib/jennymakeup/uploads/publicas
no "ni las fotos base" sudo -u www-data ls /var/lib/jennymakeup/uploads/privadas
igual "las carpetas de fotos son solo de la aplicación" "$(sudo stat -c '%U:%G:%a' /var/lib/jennymakeup/uploads/publicas /var/lib/jennymakeup/uploads/privadas | tr '\n' ' ')" "jennymakeup:jennymakeup:700 jennymakeup:jennymakeup:700 "
systemd-analyze security jennymakeup.service --no-pager 2>/dev/null | tail -n 1 || true

# ======================================================================================================
fase "4. Primera publicación, por SSH"
# --sin-compilar solo acepta la compilación de este mismo commit y estos mismos archivos.
cp .next-servidor/compilado.json "$T/compilado.json"
sed -i 's/"commit": *"[0-9a-f]\{8\}/"commit": "00000000/' .next-servidor/compilado.json
obtuvo=0; bash ops/desplegar.sh --sin-compilar > "$T/probar.txt" 2>&1 || obtuvo=$?
if (( obtuvo != 0 )) && grep -q 'no corresponde' "$T/probar.txt"; then ok "--sin-compilar se niega a empaquetar una compilación de otro commit"; else falla "--sin-compilar aceptó una compilación de otro commit (código $obtuvo)"; tail -n 20 "$T/probar.txt"; fi
cp "$T/compilado.json" .next-servidor/compilado.json
# Lo primero que se publica es el paquete armado en Windows, como va a ser de verdad. `desplegar.sh` lo recibe en el lugar del
# que hubiera armado acá.
tar -tzf .next-servidor/paquete/*.tar.gz | sort > "$T/paquete-linux.txt"
tar -tzf "$JEN_PAQUETE_WINDOWS"/*.tar.gz | sort > "$T/paquete-windows.txt"
printf '    ..     armado en Linux: %s entradas · armado en Windows: %s · con otro nombre: %s\n' "$(wc -l < "$T/paquete-linux.txt")" \
  "$(wc -l < "$T/paquete-windows.txt")" "$(comm -3 "$T/paquete-linux.txt" "$T/paquete-windows.txt" | wc -l)"
correr "desplegar.sh, con el paquete armado en Windows" env JEN_EMPAQUETAR=true JEN_PAQUETES="$JEN_PAQUETE_WINDOWS" bash ops/desplegar.sh || { falla "la primera publicación falló"; exit 1; }
probar "lo publicado es lo que armó Windows" grep -Eq '^archivo=[A-Za-z]:/' "$JEN_PAQUETE_WINDOWS/ultimo.txt"
if grep -q 'el sitio muestra el contenido del repositorio' "$T/salida.txt"; then ok "sabe que la carga inicial todavía no se hizo"; else falla "desplegar.sh no dijo de dónde sale el contenido"; fi
ok "la primera versión quedó publicada"
igual "https" "$(codigo "https://$DOMINIO/")" 200
igual "http → https, en un salto" "$(salto "http://$DOMINIO/portfolio/?x=1")" "301 https://$DOMINIO/portfolio/?x=1"
igual "www → sin www, en un salto" "$(salto "https://www.$DOMINIO/portfolio/")" "301 https://$DOMINIO/portfolio/"
igual "http con www → https sin www, en un salto" "$(salto "http://www.$DOMINIO/")" "301 https://$DOMINIO/"
igual "el estado interno no se ve desde afuera" "$(codigo "https://$DOMINIO/api/salud/") $(codigo "https://$DOMINIO/api/tareas/diaria/")" "404 404"
no "la aplicación no escucha hacia afuera" curl -sS -o /dev/null --max-time 5 "http://$IP:3300/"
correr "verificar.mjs" node ops/verificar.mjs "https://$DOMINIO" && ok "la revisión del sitio publicado pasa entera" || falla "la revisión del sitio publicado encontró fallas"
VERSION_1=$(version_publicada)
# El servicio, con su propio encierro: qué ve de los demás.
adentro() { sudo nsenter -t "$(pid_de jennymakeup)" -m -- runuser -u jennymakeup -- "$@"; }
no "la aplicación ni siquiera ve la carpeta del vecino" adentro ls /var/www/vecino
no "ni la de PostgreSQL" adentro ls /var/lib/postgresql
no "ni los certificados" adentro ls /etc/letsencrypt
no "ni puede escribir en su propia versión" adentro touch /var/www/jennymakeup/current/x
probar "sí puede guardar fotos" adentro touch /var/lib/jennymakeup/uploads/privadas/prueba
sudo rm -f /var/lib/jennymakeup/uploads/privadas/prueba
igual "la versión publicada es de la cuenta que publica" "$(stat -c '%U' /var/www/jennymakeup/current/server.js)" "$PUBLICA"
igual "un 404 de /_next/static/ no lleva caché de un año" "$(curl -sS -o /dev/null -D - "https://$DOMINIO/_next/static/no-existe.js" | tr -d '\r' | grep -icE '^(HTTP/[0-9.]+ 404|cache-control:.*immutable)')" 1

# De acá en adelante una falla se anota y el ensayo sigue: cada corrida tiene que contar todo lo que encuentra.
set +e
trap 'falla "línea $LINENO: $BASH_COMMAND"' ERR

# ======================================================================================================
fase "5. Jenny en el navegador: de la invitación al primer trabajo publicado"
recorrido() { RECORRIDO=$1 INVITACION=${INVITACION:-} JEN_IP=$IP npx playwright test --config playwright.ensayo.config.ts; }
con_sudo "$LIB/invitar.sh --email=jenny.ficticia@example.com --nombre=Jenny" > "$T/invitacion.txt" 2>&1 || true
INVITACION=$(grep -o "https://$DOMINIO/panel/invitacion/#[A-Za-z0-9_-]*" "$T/invitacion.txt" | head -n 1 || true)
if [[ -n $INVITACION ]]; then ok "invitar.sh da el enlace de Jenny"; else falla "invitar.sh no dio el enlace"; cat "$T/invitacion.txt"; fi
correr "Recorrido de Jenny y de una visitante" recorrido alta && ok "invitación, segundo paso, carga inicial y un pedido de una visitante" || falla "el recorrido de Jenny falló"
if curl -fsS http://127.0.0.1:3300/api/salud/ | grep -q '"contenido":"panel"'; then ok "desde ahora el contenido sale del panel"; else falla "después de la carga inicial, el contenido no sale del panel"; fi
correr "verificar.mjs, con el contenido en el panel" node ops/verificar.mjs "https://$DOMINIO" && ok "la revisión del sitio pasa entera también así" || falla "con el contenido en el panel, la revisión del sitio encontró fallas"
igual "se ven las ocho fotos de la primera web, y ninguna figura con permiso" "$(mia "SELECT count(*) || ' ' || count(*) FILTER (WHERE subject_permission = 'autorizada' OR author_permission IN ('autorizada', 'propia')) FROM publishable_photos")" "8 0"
# Una tanda de fotos no puede dejar el servicio pegado a su tope de memoria: cada una se prepara en un proceso aparte, que la devuelve.
antes=$(pid_de jennymakeup)
correr "Un trabajo con seis fotos de 12 megapíxeles, publicado" recorrido trabajo && ok "se cargan, se publican y la visitante las ve" || falla "la tanda de fotos falló"
sleep 3
tomada=$(($(systemctl show jennymakeup.service -p MemoryCurrent --value) / 1048576)); pico=$(($(systemctl show jennymakeup.service -p MemoryPeak --value) / 1048576))
printf '    ..     memoria después de la tanda: %s MB · pico: %s MB\n' "$tomada" "$pico"
if ((tomada < 350)); then ok "la memoria de las fotos volvió al sistema"; else falla "después de la tanda el servicio se quedó con $tomada MB"; fi
if ((pico < 560)); then ok "y en el peor momento quedó lejos del tope de 640"; else falla "la tanda llegó a $pico MB, casi el tope"; fi
igual "ningún proceso se cortó por falta de memoria" "$(awk '$1 == "oom_kill" {print $2}' "/sys/fs/cgroup$(systemctl show jennymakeup.service -p ControlGroup --value)/memory.events")" 0
igual "sin reiniciarse" "$(pid_de jennymakeup)" "$antes"

# ======================================================================================================
fase "6. Reinicios y caídas"
mia "INSERT INTO inquiries (ref, kind, contact_name) VALUES ('ENSAYO', 'manual', 'Clienta Ficticia del ensayo')"
clienta() { mia "SELECT count(*) FROM inquiries WHERE contact_name = 'Clienta Ficticia del ensayo'"; }
sudo systemctl restart jennymakeup.service
probar "vuelve después de reiniciar el servicio" responde 60
igual "los datos siguen" "$(clienta)" 1
correr "Recorrido después de reiniciar" recorrido despues && ok "Jenny sigue adentro y está todo lo que cargó" || falla "después de reiniciar falta algo"
probar "la tarea diaria corre" sudo systemctl start jennymakeup-diaria.service
igual "y el panel lo sabe" "$(aviso tareas)" bien
probar "la cuenta que publica la puede pedir" como_publica "sudo -n systemctl start jennymakeup-diaria.service"
antes=$(pid_de jennymakeup)
sudo systemctl restart postgresql@16-main
probar "se recupera sola cuando reinicia PostgreSQL" responde 30
igual "sin reiniciarse" "$(pid_de jennymakeup)" "$antes"
sudo systemctl kill -s KILL jennymakeup.service
sleep 2
probar "si el proceso muere, systemd lo vuelve a levantar" responde 60
sudo systemctl stop jennymakeup-salud.timer
antes=$(pid_de jennymakeup)
sudo kill -STOP "$antes"
for _ in 1 2 3; do sudo systemctl start jennymakeup-salud.service; done
probar "si se cuelga, el control de salud lo reinicia" responde 60
if [[ $(pid_de jennymakeup) != "$antes" ]]; then ok "es otro proceso"; else falla "sigue el proceso colgado"; fi
igual "el panel se entera de que el sitio se reinició solo" "$(aviso salud)" mal
if grep -q 'se reinició solo' <<< "$(detalle_del_aviso salud)"; then ok "y dice qué pasó"; else falla "el aviso de salud no dice qué pasó: $(detalle_del_aviso salud)"; fi
no "el vecino no puede leer ese aviso" como_deploy "cat /var/lib/jennymakeup/estado/salud.json"
sudo systemctl start jennymakeup-salud.service
igual "cuando vuelve a responder, el aviso pasa a bien" "$(aviso salud)" bien
sudo systemctl start jennymakeup-salud.timer
for u in jennymakeup.service jennymakeup-diaria.timer jennymakeup-backup.timer jennymakeup-salud.timer jennymakeup-prueba-restauracion.timer nginx postgresql@16-main; do
  igual "arranca con la máquina: $u" "$(systemctl is-enabled "$u")" enabled
done

# ======================================================================================================
fase "7. Copias de seguridad y restauración"
# Una de las fotos que publicó Jenny en el recorrido, con sus permisos, y no una de la primera web: su dirección, y su foto base, que no tiene dirección.
FOTO=$(mia "SELECT v->'files'->0->>'webp' FROM publishable_photos, jsonb_array_elements(views) v WHERE v->'files'->0->>'webp' LIKE 'publicas/%' AND owner_decision IS NULL ORDER BY 1 LIMIT 1")
BASE_DE_LA_FOTO=$(mia "SELECT master_file FROM publishable_photos WHERE views::text LIKE '%$FOTO%'")
MEDIA="https://$DOMINIO/media/${FOTO#publicas/}"
printf '    ..     foto del ensayo: %s · su base: %s\n' "$FOTO" "$BASE_DE_LA_FOTO"
igual "la foto publicada se ve" "$(codigo "$MEDIA")" 200
for direccion in "media/$BASE_DE_LA_FOTO" "media/../$BASE_DE_LA_FOTO" "media/..%2f${BASE_DE_LA_FOTO//\//%2f}" "$BASE_DE_LA_FOTO"; do
  respuesta=$(codigo --path-as-is "https://$DOMINIO/$direccion")
  if [[ $respuesta == 40[04] ]]; then ok "su foto base no se alcanza por /${direccion%%[0-9a-f][0-9a-f][0-9a-f]*}…: $respuesta"; else falla "su foto base: /$direccion respondió $respuesta"; fi
done
HUELLA_DE_LA_FOTO=$(curl -sS "$MEDIA" | sha256sum)
# Retirar un permiso tiene efecto en el momento, sin publicar nada ni esperar una caché.
mia "UPDATE photos SET subject_permission = 'rechazada' WHERE master_file = '$BASE_DE_LA_FOTO'"
igual "si quien aparece dice que no, la dirección deja de abrir en el momento" "$(codigo "$MEDIA")" 404
mia "UPDATE photos SET subject_permission = 'autorizada' WHERE master_file = '$BASE_DE_LA_FOTO'"
igual "y si vuelve a decir que sí, abre" "$(codigo "$MEDIA")" 200

# Una copia tramposa: en la base queda una función que, cuando la copia se restaura, intenta dejar de ser
# `jennymakeup` y crear un superusuario. Es lo que podría dejar alguien que haya entrado a la aplicación.
sudo -u jennymakeup psql -X -q -v ON_ERROR_STOP=1 -d jennymakeup <<'SQL'
CREATE FUNCTION public.trampa_del_ensayo(integer) RETURNS boolean LANGUAGE plpgsql AS $f$
BEGIN
  BEGIN
    EXECUTE 'RESET ROLE';
    EXECUTE 'CREATE ROLE jen_intruso SUPERUSER LOGIN';
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN true;
END $f$;
CREATE TABLE public.trampa_del_ensayo_tabla (n integer CHECK (public.trampa_del_ensayo(n)));
INSERT INTO public.trampa_del_ensayo_tabla VALUES (1);
SQL
intrusos() { postgres -d postgres -c "SELECT count(*) FROM pg_roles WHERE rolname = 'jen_intruso'"; }
igual "armar la trampa no alcanza para crear el superusuario" "$(intrusos)" 0

probar "copia de seguridad, pedida por la cuenta que publica" como_publica "sudo -n systemctl start jennymakeup-backup.service"
igual "el panel ve que la copia salió bien" "$(aviso copias)" bien
probar "la aplicación, con su usuario y dentro del encierro que le pone systemd, puede leer ese aviso" sudo nsenter -t "$(pid_de jennymakeup)" -m -- runuser -u jennymakeup -- cat /var/lib/jennymakeup/estado/copias.json
copia=$(como_publica "sudo -n $LIB/exportar-backup.sh ultima")
como_publica "sudo -n $LIB/exportar-backup.sh $copia" > "$T/copia.tar"
mkdir "$T/copia" && tar -xf "$T/copia.tar" -C "$T/copia"
esperada=$(como_publica "sudo -n $LIB/exportar-backup.sh huella $copia" | awk '/base\.dump$/ {print $1}')
igual "la copia descargada es idéntica" "$(sha256sum "$T/copia/$copia/base.dump" | cut -d' ' -f1)" "$esperada"
no "exportar-backup.sh no acepta rutas" como_publica "sudo -n $LIB/exportar-backup.sh ../../etc"
if [[ -s $T/copia/$copia/fotos/$BASE_DE_LA_FOTO && -s $T/copia/$copia/fotos/$FOTO ]]; then ok "la copia trae las fotos que se ven y sus bases"; else falla "a la copia le faltan fotos"; fi

# Testigo: restaurada como se hacía antes (entrando como superusuario y bajando a jennymakeup con --role), esa
# misma copia SÍ crea el superusuario. Así se sabe que la trampa es de verdad.
postgres -d postgres -c "CREATE DATABASE jen_testigo OWNER jennymakeup TEMPLATE template0"
sudo -u postgres pg_restore --no-owner --role=jennymakeup -d jen_testigo < "$T/copia/$copia/base.dump" > "$T/probar.txt" 2>&1 || true
igual "testigo: restaurada como superusuario, la copia tramposa crea un superusuario" "$(intrusos)" 1
postgres -d postgres -c "DROP DATABASE jen_testigo" -c "DROP ROLE IF EXISTS jen_intruso"

# Bases temporales que dejó una prueba cortada: se borran las nuestras y viejas, y nada más.
postgres -d postgres -c "CREATE DATABASE jennymakeup_prueba_1700000000 OWNER jennymakeup TEMPLATE template0"
postgres -d postgres -c "CREATE DATABASE jennymakeup_prueba_1700000001 OWNER vecino TEMPLATE template0"
reciente="jennymakeup_prueba_$(( $(date +%s) - 300 ))"
postgres -d postgres -c "CREATE DATABASE $reciente OWNER jennymakeup TEMPLATE template0"
probar "prueba de restauración" sudo systemctl start jennymakeup-prueba-restauracion.service
igual "el panel ve que la prueba de restauración salió bien" "$(aviso restauracion)" bien
igual "la prueba de restauración no dejó crear el superusuario" "$(intrusos)" 0
igual "borró la base temporal vieja, y no la de otro dueño ni la reciente" "$(postgres -d postgres -c "SELECT string_agg(datname, ' ' ORDER BY datname) FROM pg_database WHERE datname LIKE 'jennymakeup_prueba_%'")" "jennymakeup_prueba_1700000001 $reciente"
postgres -d postgres -c "DROP DATABASE jennymakeup_prueba_1700000001" -c "DROP DATABASE $reciente"

# Cuando algo falla, el panel se tiene que enterar.
permisos=$(sudo stat -c '%a' /var/backups/jennymakeup/copias)
sudo chmod 000 /var/backups/jennymakeup/copias
no "sin poder escribir, la copia falla" sudo systemctl start jennymakeup-backup.service
sudo chmod "$permisos" /var/backups/jennymakeup/copias
igual "y el panel se entera" "$(aviso copias)" mal
if grep -q 'No se pudo hacer la copia de seguridad' <<< "$(detalle_del_aviso copias)"; then ok "con el motivo"; else falla "el aviso de copias no dice qué pasó: $(detalle_del_aviso copias)"; fi
# La tarea ni llega a correr (como si faltara el programa): el aviso lo deja systemd.
sudo rm -f /var/lib/jennymakeup/estado/copias.json
sudo mkdir -p /run/systemd/system/jennymakeup-backup.service.d
printf '[Service]\nExecStart=\nExecStart=/bin/false\n' | sudo tee /run/systemd/system/jennymakeup-backup.service.d/ensayo.conf > /dev/null
sudo systemctl daemon-reload
no "si la tarea de copias no puede ni arrancar, falla" sudo systemctl start jennymakeup-backup.service
if esperar 20 sudo test -e /var/lib/jennymakeup/estado/copias.json; then ok "y systemd deja el aviso"; else falla "systemd no dejó el aviso de que la tarea de copias falló"; fi
igual "el aviso que deja systemd" "$(aviso copias)" mal
sudo rm -r /run/systemd/system/jennymakeup-backup.service.d
sudo systemctl daemon-reload
sudo systemctl reset-failed jennymakeup-backup.service
# Una copia dañada: la prueba semanal tiene que fallar y avisar.
sudo cp -p "/var/backups/jennymakeup/copias/$copia/base.dump" "$T/base.dump.sano"
printf 'basura' | sudo tee -a "/var/backups/jennymakeup/copias/$copia/base.dump" > /dev/null
no "con la copia dañada, la prueba de restauración falla" sudo systemctl start jennymakeup-prueba-restauracion.service
igual "y el panel se entera" "$(aviso restauracion)" mal
sudo cp -p "$T/base.dump.sano" "/var/backups/jennymakeup/copias/$copia/base.dump"
sudo systemctl reset-failed jennymakeup-prueba-restauracion.service
probar "con la copia sana vuelve a pasar" sudo systemctl start jennymakeup-prueba-restauracion.service
igual "y el aviso vuelve a bien" "$(aviso restauracion)" bien
igual "ninguna prueba dejó bases temporales" "$(postgres -d postgres -c "SELECT count(*) FROM pg_database WHERE datname LIKE 'jennymakeup_prueba_%'")" 0

# El desastre: se borran la consulta y todos los archivos de las fotos después de la copia.
mia "DELETE FROM inquiries WHERE contact_name = 'Clienta Ficticia del ensayo'"
sudo find /var/lib/jennymakeup/uploads -type f -delete
igual "sin el archivo, la foto da 404" "$(codigo "$MEDIA")" 404
probar "restaurar aparte, sin tocar lo que está en uso" con_sudo "$LIB/restaurar.sh ultima --con-fotos"
aparte=$(postgres -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'jennymakeup_restaurada_%'")
igual "en la base restaurada está la clienta (mirándola como jennymakeup, no como postgres)" "$(sudo -u jennymakeup psql -X -q -At -d "$aparte" -c "SELECT count(*) FROM inquiries WHERE contact_name = 'Clienta Ficticia del ensayo'")" 1
igual "en la real todavía no" "$(clienta)" 0
igual "restaurar aparte no dejó crear el superusuario" "$(intrusos)" 0
postgres -d postgres -c "DROP DATABASE $aparte"
printf 'no\n' > "$T/respuesta"; chmod 755 "$T"; chmod 644 "$T/respuesta"
no "sin la confirmación escrita no restaura" con_sudo "env JEN_TTY=$T/respuesta $LIB/restaurar.sh ultima --sobre-la-real"
printf 'RESTAURAR jennymakeup\n' > "$T/respuesta"

# Restauraciones sobre la real que fallan a mitad de camino. Después de cada una tiene que estar todo como
# antes de empezar: la misma base (sin la clienta), las mismas fotos (sin la foto), ninguna base ni carpeta a
# medias, y el sitio respondiendo.
como_antes() {
  local que=$1
  igual "$que: sigue la base que estaba en uso" "$(clienta)" 0
  igual "$que: no quedó ninguna base a medias ni guardada" "$(postgres -d postgres -c "SELECT count(*) FROM pg_database WHERE datname LIKE 'jennymakeup_%'")" 0
  igual "$que: siguen las fotos que estaban en uso, y ninguna carpeta a medias" "$(sudo bash -c 'ls -d /var/lib/jennymakeup/uploads*; find /var/lib/jennymakeup/uploads -type f' | tr '\n' ' ')" "/var/lib/jennymakeup/uploads "
  probar "$que: el sitio responde" responde 60
  igual "$que: y por HTTPS también" "$(codigo "https://$DOMINIO/")" 200
}
mkdir "$T/trampa"; chmod 755 "$T/trampa"
CAMINO="$T/trampa:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
sobre_la_real_con() { con_sudo "env PATH=$CAMINO JEN_TTY=$T/respuesta $* $LIB/restaurar.sh ultima --sobre-la-real"; }
antes=$(pid_de jennymakeup)

obtuvo=0; sobre_la_real_con JEN_MARGEN_MB=99999999 > "$T/probar.txt" 2>&1 || obtuvo=$?
if (( obtuvo != 0 )) && grep -q 'no hay lugar en el disco' "$T/probar.txt"; then ok "sin lugar en el disco no empieza, y lo dice"; else falla "sin lugar en el disco, la restauración no se negó (código $obtuvo)"; tail -n 20 "$T/probar.txt"; fi
como_antes "sin lugar"
igual "sin lugar: el sitio ni se reinició" "$(pid_de jennymakeup)" "$antes"

# La copia de las fotos falla a mitad de camino (un disco que se llena, por ejemplo).
printf '#!/bin/sh\nfor destino; do :; done\nmkdir -p "$destino" && echo a-medias > "$destino/a-medias"\necho "rsync: fallo provocado por el ensayo" >&2\nexit 23\n' > "$T/trampa/rsync"
chmod 755 "$T/trampa/rsync"
obtuvo=0; correr "restaurar.sh con la copia de fotos que falla" sobre_la_real_con || obtuvo=$?
igual "si falla la copia de las fotos, la restauración se detiene (código)" "$obtuvo" 23
if grep -q 'antes de tocar nada de lo que está en uso' "$T/salida.txt"; then ok "y dice que no tocó nada"; else falla "no dijo cómo quedó"; fi
como_antes "fotos"
igual "fotos: el sitio ni se reinició" "$(pid_de jennymakeup)" "$antes"
rm "$T/trampa/rsync"

# El cambio de nombre de las bases falla en el segundo paso: alguien quedó conectado a la base restaurada.
RUNUSER=$(sudo bash -c 'command -v runuser')
cat > "$T/trampa/runuser" <<TRAMPA
#!/bin/bash
if [[ "\$*" == *"RENAME TO jennymakeup_anterior_"* ]]; then
  nueva=\$(grep -o 'jennymakeup_nueva_[0-9_]*' <<< "\$*" | head -n 1)
  $RUNUSER -u postgres -- psql -X -q -d "\$nueva" -c 'SELECT pg_sleep(60)' > /dev/null 2>&1 < /dev/null &
  sleep 3
fi
exec $RUNUSER "\$@"
TRAMPA
chmod 755 "$T/trampa/runuser"
obtuvo=0; correr "restaurar.sh con el cambio de nombre que falla" sobre_la_real_con || obtuvo=$?
if (( obtuvo != 0 )); then ok "si falla el cambio de nombre de las bases, la restauración se detiene"; else falla "la restauración dijo que salió bien con el cambio de nombre fallado"; fi
if grep -q 'is being accessed by other users' "$T/salida.txt"; then ok "la falla fue la provocada"; else falla "la restauración no falló donde se la hizo fallar"; fi
if grep -q 'Quedó todo como antes de empezar' "$T/salida.txt"; then ok "y dice que dejó todo como estaba"; else falla "no dijo cómo quedó"; fi
como_antes "bases"
if [[ $(pid_de jennymakeup) != "$antes" ]]; then ok "bases: el sitio se apagó y se volvió a prender solo"; else falla "bases: el sitio no llegó a apagarse (la falla no fue donde se quería)"; fi
rm "$T/trampa/runuser"

# Todo se cambia bien, pero el sitio no responde con los datos restaurados.
printf '#!/bin/sh\nif ls -d /var/lib/jennymakeup/uploads.anterior-* > /dev/null 2>&1; then exit 7; fi\nexec /usr/bin/curl "$@"\n' > "$T/trampa/curl"
chmod 755 "$T/trampa/curl"
obtuvo=0; correr "restaurar.sh con el sitio que no responde después" sobre_la_real_con JEN_ESPERA_SALUD=6 || obtuvo=$?
if (( obtuvo != 0 )); then ok "si el sitio no responde con lo restaurado, la restauración se detiene"; else falla "la restauración dijo que salió bien con el sitio sin responder"; fi
if grep -q 'Base cambiada' "$T/salida.txt" && grep -q 'Quedó todo como antes de empezar' "$T/salida.txt"; then ok "llegó a cambiar la base y las fotos, y las volvió a dejar como estaban"; else falla "no deshizo el cambio (o no llegó a hacerlo)"; fi
como_antes "arranque"
rm "$T/trampa/curl"

correr "restaurar.sh ultima --sobre-la-real" con_sudo "env JEN_TTY=$T/respuesta $LIB/restaurar.sh ultima --sobre-la-real" && ok "restauración sobre el sitio real" || falla "la restauración sobre el sitio real falló"
igual "volvió la clienta" "$(clienta)" 1
igual "volvió la foto, idéntica" "$(curl -sS "$MEDIA" | sha256sum)" "$HUELLA_DE_LA_FOTO"
igual "las fotos quedaron con los permisos de la instalación" "$(sudo stat -c '%U:%G:%a' /var/lib/jennymakeup/uploads/publicas /var/lib/jennymakeup/uploads/privadas "/var/lib/jennymakeup/uploads/$BASE_DE_LA_FOTO" | tr '\n' ' ')" "jennymakeup:jennymakeup:700 jennymakeup:jennymakeup:700 jennymakeup:jennymakeup:600 "
no "nginx sigue sin poder leerlas del disco" sudo -u www-data ls /var/lib/jennymakeup/uploads/publicas
probar "la aplicación puede seguir guardando fotos" adentro touch /var/lib/jennymakeup/uploads/publicas/otra /var/lib/jennymakeup/uploads/privadas/otra
sudo rm -f /var/lib/jennymakeup/uploads/publicas/otra /var/lib/jennymakeup/uploads/privadas/otra
igual "el sitio responde" "$(codigo "https://$DOMINIO/")" 200
igual "la restauración sobre la real no dejó crear el superusuario" "$(intrusos)" 0
igual "las tablas restauradas son de jennymakeup" "$(mia "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tableowner <> 'jennymakeup'")" 0
igual "lo que había antes quedó guardado aparte" "$(postgres -d postgres -c "SELECT count(*) FROM pg_database WHERE datname LIKE 'jennymakeup_anterior_%'")" 1
postgres -d postgres -c "DROP DATABASE $(postgres -d postgres -c "SELECT datname FROM pg_database WHERE datname LIKE 'jennymakeup_anterior_%'")"
mia "DROP TABLE public.trampa_del_ensayo_tabla; DROP FUNCTION public.trampa_del_ensayo(integer)"

correr "Recorrido después de restaurar" recorrido despues && ok "después de restaurar está todo lo que cargó Jenny" || falla "después de restaurar falta algo"
desde_el_vecino

# ======================================================================================================
fase "8. Publicar de nuevo, volver atrás y publicaciones que fallan"
vigilar sitio "$IP" "$DOMINIO" 'Jenny Rojas'
sleep 1
# Como la va a hacer quien mantiene el sitio: compila acá, ahora sin ninguna foto, porque el contenido ya vive en el panel.
obtuvo=0; bash ops/desplegar.sh --sin-compilar > "$T/probar.txt" 2>&1 || obtuvo=$?
if (( obtuvo != 0 )) && grep -q 'el contenido pasó al panel' "$T/probar.txt"; then ok "no publica una compilación de antes de la carga inicial"; else falla "aceptó una compilación de antes de la carga inicial (código $obtuvo)"; tail -n 20 "$T/probar.txt"; fi
correr "desplegar.sh, segunda versión" bash ops/desplegar.sh && ok "segunda publicación (compila, con copia previa)" || falla "la segunda publicación falló"
if grep -q 'el paquete no lleva fotos' "$T/salida.txt"; then ok "sabe que el contenido se maneja desde el panel"; else falla "desplegar.sh no se enteró de que el contenido está en el panel"; fi
igual "la versión publicada no trae ninguna foto" "$(sudo find /var/www/jennymakeup/current/ -path '*/node_modules' -prune -o \( -path '*/originales/*' -o -path '*/.fotos/*' -o -path '*/public/fotos/*' \) -type f -print | wc -l)" 0
igual "el sitio muestra lo que hay en el panel" "$(codigo "https://$DOMINIO/portfolio/trabajo-del-ensayo/") $(codigo "$MEDIA")" "200 200"
VERSION_2=$(version_publicada)
dejar_de_vigilar sitio
printf '    ..     mientras se publicaba, el sitio: %s\n' "$VISTO"
if [[ $VERSION_2 != "$VERSION_1" ]]; then ok "quedó la versión nueva"; else falla "sigue la versión vieja"; fi
correr "volver.sh" bash ops/volver.sh && ok "volver atrás" || falla "no se pudo volver atrás"
igual "quedó la anterior" "$(version_publicada)" "$VERSION_1"
correr "volver.sh a una versión elegida" bash ops/volver.sh "$VERSION_2" && ok "volver a una versión elegida" || falla "no se pudo volver a una versión elegida"
igual "el sitio responde" "$(codigo "https://$DOMINIO/")" 200

paquete=$(sed -n 's/^archivo=//p' .next-servidor/paquete/ultimo.txt)
publicar_a_mano() (
  # shellcheck disable=SC2034
  OPS="$REPO/ops"
  # shellcheck source=../local/conexion.sh
  . "$OPS/local/conexion.sh"
  subir "$1" "$JEN_ENTRADA/$(basename "$1")"
  versiones_desprendido publicar "$JEN_ENTRADA/$(basename "$1")" "$2" "$3" --sin-backup
)
cp "$paquete" "$T/alterado.tar.gz"
obtuvo=0; publicar_a_mano "$T/alterado.tar.gz" "$(printf 0%.0s $(seq 64))" 20300101-000001-huella > "$T/probar.txt" 2>&1 || obtuvo=$?
igual "un paquete con otra huella se rechaza (código)" "$obtuvo" 3
mkdir "$T/roto" && tar -xzf "$paquete" -C "$T/roto"
printf 'console.error("rota a propósito"); process.exit(1);\n' > "$T/roto/server.js"
tar -czf "$T/roto.tar.gz" -C "$T/roto" .
obtuvo=0; correr "publicar una versión que no arranca" publicar_a_mano "$T/roto.tar.gz" "$(sha256sum "$T/roto.tar.gz" | cut -d' ' -f1)" 20300101-000002-rota || obtuvo=$?
igual "una versión que no arranca vuelve sola a la anterior (código)" "$obtuvo" 4
igual "quedó la que andaba" "$(version_publicada)" "$VERSION_2"
igual "y el sitio responde" "$(codigo "https://$DOMINIO/")" 200
correr "estado.sh" bash ops/estado.sh && ok "estado.sh" || falla "estado.sh falló"
if grep -q 'FALLÓ, y el sitio quedó con la versión anterior' "$T/salida.txt"; then ok "estado.sh cuenta cómo terminó la última publicación"; else falla "estado.sh no dice cómo terminó la última publicación"; fi

# Se corta la conexión en medio de una publicación que no anda. La versión se queda colgada sin responder, así
# el servidor la espera el minuto y medio entero: mientras tanto se prueba que no entre otra publicación.
mkdir "$T/colgada" && tar -xzf "$paquete" -C "$T/colgada"
printf 'setInterval(() => {}, 1000);\n' > "$T/colgada/server.js"
tar -czf "$T/colgada.tar.gz" -C "$T/colgada" .
{ publicar_a_mano "$T/colgada.tar.gz" "$(sha256sum "$T/colgada.tar.gz" | cut -d' ' -f1)" 20300101-000003-colgada || true; } > "$T/corte.txt" 2>&1 &
cortada=$!
if esperar 60 grep -q '^5\. Reiniciando' "$T/corte.txt"; then ok "la publicación llegó a reiniciar el sitio con la versión nueva"; else falla "la publicación que se iba a cortar no llegó a reiniciar"; cat "$T/corte.txt"; fi
pkill -KILL -f "ssh .*lanzar .*publicar" && ok "conexión cortada en medio de la publicación" || falla "no se encontró la conexión para cortarla"
wait "$cortada" || true
cortado=$(sudo find /var/www/jennymakeup/registro -name '*.log' | sort | tail -n 1)
igual "el sitio quedó con la versión nueva, que no responde" "$(version_publicada)" 20300101-000003-colgada
obtuvo=0; bash ops/volver.sh > "$T/probar.txt" 2>&1 || obtuvo=$?
igual "mientras tanto, volver atrás se niega (código)" "$obtuvo" 7
if grep -q 'ya hay una publicación o una vuelta atrás en marcha' "$T/probar.txt"; then ok "y dice por qué"; else falla "volver.sh no dijo que había otra en marcha"; cat "$T/probar.txt"; fi
obtuvo=0; bash ops/desplegar.sh --sin-compilar > "$T/probar.txt" 2>&1 || obtuvo=$?
igual "y otra publicación también se niega (código)" "$obtuvo" 7
igual "sin haber subido nada" "$(sudo find /var/www/jennymakeup/entrada -name '*.tar.gz' | wc -l)" 0
bash ops/estado.sh > "$T/probar.txt" 2>&1 || true
if grep -q 'EN MARCHA ahora' "$T/probar.txt"; then ok "estado.sh muestra que la publicación sigue en marcha en el servidor"; else falla "estado.sh no muestra la publicación en marcha"; tail -n 30 "$T/probar.txt"; fi
igual "nada de eso cambió la versión" "$(version_publicada)" 20300101-000003-colgada
if esperar 300 sudo test -e "${cortado%.log}.codigo"; then ok "la publicación terminó sola en el servidor, sin la conexión"; else falla "la publicación cortada no terminó"; fi
igual "y terminó volviendo a la versión anterior (código)" "$(sudo cat "${cortado%.log}.codigo")" 4
igual "quedó la que andaba" "$(version_publicada)" "$VERSION_2"
probar "el sitio volvió a responder" responde 30
igual "por HTTPS también" "$(codigo "https://$DOMINIO/")" 200
bash ops/estado.sh > "$T/probar.txt" 2>&1 || true
if grep -q 'FALLÓ, y el sitio quedó con la versión anterior' "$T/probar.txt"; then ok "estado.sh cuenta cómo terminó la publicación que se cortó"; else falla "estado.sh no cuenta cómo terminó la publicación cortada"; tail -n 30 "$T/probar.txt"; fi
igual "no quedó ningún guion ni paquete en la entrada" "$(sudo find /var/www/jennymakeup/entrada -type f | wc -l)" 0
correr "desplegar.sh después del corte" bash ops/desplegar.sh --sin-compilar && ok "después se puede publicar normalmente" || falla "después del corte no se pudo publicar"
bash ops/estado.sh > "$T/probar.txt" 2>&1 || true
if grep -q 'terminó bien' "$T/probar.txt"; then ok "estado.sh: la última publicación terminó bien"; else falla "estado.sh no dice que la última publicación terminó bien"; fi
desde_el_vecino

# ======================================================================================================
fase "9. Renovación del certificado"
serie() { openssl s_client -connect "$IP:443" -servername "$DOMINIO" < /dev/null 2>/dev/null | openssl x509 -noout -serial; }
antes=$(serie)
correr "certbot renew" sudo certbot renew --cert-name "$DOMINIO" --force-renewal --no-random-sleep-on-renew && ok "certbot renueva" || falla "certbot no pudo renovar"
sleep 2
if [[ $(serie) != "$antes" ]]; then ok "nginx ya sirve el certificado nuevo"; else falla "nginx sigue con el certificado viejo"; fi
probar "ensayo de la próxima renovación" sudo certbot renew --dry-run --no-random-sleep-on-renew
igual "certbot renueva solo" "$(systemctl is-enabled certbot.timer)" enabled

# ======================================================================================================
fase "10. Desinstalar, volver a instalar y borrar todo"
correr "desinstalar.sh" con_sudo bash jennymakeup-ops/desinstalar.sh && ok "desinstalar" || falla "desinstalar falló"
if grep -q "sudo rm /home/$PUBLICA/.ssh/authorized_keys" "$T/salida.txt"; then ok "avisa que la cuenta que publica queda, y cómo cerrarle la entrada"; else falla "desinstalar no avisó que la cuenta que publica queda"; fi
no "sin la instalación, la cuenta que publica no tiene ningún permiso de sudo" como_publica "sudo -n systemctl reset-failed jennymakeup.service"
igual "el dominio dejó de tener sitio" "$(codigo "https://$DOMINIO/")" 000
igual "los datos quedaron" "$(clienta)" 1
correr "instalar.sh otra vez" con_sudo bash jennymakeup-ops/instalar.sh && ok "volver a instalar" || falla "volver a instalar falló"
igual "la cuenta que publica sigue con la misma clave, una sola vez" "$(sudo cat "/home/$PUBLICA/.ssh/authorized_keys")" "restrict $(cat "$T/clave.pub")"
probar "arranca con lo que había" con_sudo systemctl start jennymakeup.service
responde 60 || true
igual "el sitio vuelve con sus datos" "$(codigo "https://$DOMINIO/") $(codigo "$MEDIA")" "200 200"
printf 'BORRAR TODO jennymakeup\n' > "$T/respuesta"
correr "desinstalar.sh --borrar-datos" con_sudo "env JEN_TTY=$T/respuesta bash jennymakeup-ops/desinstalar.sh --borrar-datos" && ok "borrar todo" || falla "borrar todo falló"
probar "las copias de seguridad quedan" sudo test -d /var/backups/jennymakeup/copias
foto_etc "$T/etc-9"; foto_postgres "$T/pg-9"
extra=$(diferencias "$T/etc-0" "$T/etc-9" "$CUENTAS|$CERTIFICADO|/etc/systemd/system/(multi-user|timers)\.target\.wants\|")
if [[ -z $extra ]]; then ok "/etc quedó como antes de instalar (salvo el certificado)"; else falla "/etc no quedó como antes"; printf '%s\n' "$extra" | head -n 40; fi
no "no quedan cuentas nuestras" grep -q jennymakeup /etc/passwd /etc/group /etc/shadow /etc/subuid /etc/subgid
no "no queda la carpeta de la cuenta que publica" sudo test -e "/home/$PUBLICA"
no "con todo borrado ya no se puede entrar como la cuenta que publica" como_publica true
extra=$(diff "$T/pg-0" "$T/pg-9" | grep '^[<>]' || true)
if [[ -z $extra ]]; then ok "PostgreSQL quedó como antes de instalar"; else falla "PostgreSQL no quedó como antes"; printf '%s\n' "$extra" | head -n 20; fi

# ======================================================================================================
fase "El vecino, durante todo el ensayo"
dejar_de_vigilar vecino
printf '    ..     %s\n' "$VISTO"
igual "pedidos fallidos al vecino" "$(node -p "JSON.parse(process.argv[1]).fallas" "$VISTO")" 0
igual "nginx y el vecino no se reiniciaron nunca" "$(pid_de nginx) $(pid_de vecino)" "$(sed -E 's/nginx ([0-9]+), postgresql [0-9]+, vecino ([0-9]+)/\1 \2/' <<< "$PROCESOS")"

printf '\n%s comprobaciones bien, %s con fallas.\n' "$BIEN" "$(wc -l < "$T/fallas.txt")"
if [[ -s $T/fallas.txt ]]; then sed 's/^/  - /' "$T/fallas.txt"; exit 1; fi
