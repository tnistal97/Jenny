#!/usr/bin/env bash
# Cómo se llega al servidor desde esta PC. Lo usan desplegar.sh, volver.sh y estado.sh.
# La clave SSH es la que ya existe en esta máquina: no se copia a ningún lado.
# Se entra como `jennymakeup-deploy`, la cuenta que crea ops/instalar.sh solo para publicar este sitio, y por el nombre
# del dominio: la dirección del servidor no se escribe acá, porque este repositorio es público.
JEN_SERVIDOR="${JEN_SERVIDOR:-jennymakeup-deploy@jennymakeup.com}"
JEN_CLAVE="${JEN_CLAVE:-$HOME/.ssh/id_ed25519}"
JEN_DOMINIO="${JEN_DOMINIO:-jennymakeup.com}"
export JEN_ENTRADA=/var/www/jennymakeup/entrada
# BatchMode: si la clave no sirve, falla en lugar de preguntar. La primera vez se anota la huella del servidor; desde ahí, si
# cambia, ssh se niega a entrar.
JEN_OPCIONES_SSH=(-i "$JEN_CLAVE" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 -o ServerAliveInterval=15)

# Las pruebas reemplazan estos dos comandos (JEN_SSH / JEN_SCP) para no tocar ningún servidor.
remoto() { ${JEN_SSH:-ssh} "${JEN_OPCIONES_SSH[@]}" "$JEN_SERVIDOR" "$@"; }
subir() { ${JEN_SCP:-scp} "${JEN_OPCIONES_SSH[@]}" -q "$1" "$JEN_SERVIDOR:$2"; }

# Corre ops/servidor/versiones.sh en el servidor sin instalarlo: viaja por la entrada estándar.
versiones() {
  local argumentos
  argumentos=$(printf '%q ' "$@")
  remoto "bash -s -- $argumentos" < "$OPS/servidor/versiones.sh"
}

# Publicar y volver atrás no corren atados a esta conexión: el guion queda guardado en el servidor, arranca el
# trabajo en una sesión propia y va mostrando su registro. Si se corta internet o se cierra la terminal, el
# trabajo sigue allá hasta terminar.
versiones_desprendido() {
  local trabajo argumentos codigo=0
  trabajo="$(date -u '+%Y%m%d-%H%M%S')-$(printf '%04x%04x' "$RANDOM" "$RANDOM")"
  argumentos=$(printf '%q ' "$@")
  # shellcheck disable=SC2016
  remoto 'guion="${JEN_RAIZ:-}'"$JEN_ENTRADA/$trabajo"'.sh"; cat > "$guion" && exec bash "$guion" lanzar '"$trabajo $argumentos" \
    < "$OPS/servidor/versiones.sh" || codigo=$?
  if (( codigo == 255 )); then
    echo "Se cortó la conexión con el servidor. Si el trabajo ya había empezado, sigue solo allá hasta terminar" >&2
    echo "(si la versión nueva no anda, vuelve a la anterior). Para ver cómo terminó: bash ops/estado.sh" >&2
    return 8
  fi
  return "$codigo"
}

comprobar_conexion() {
  [[ -n ${JEN_SSH:-} || -f $JEN_CLAVE ]] || { echo "No está la clave SSH $JEN_CLAVE." >&2; exit 1; }
  remoto true && return 0
  echo "No se pudo entrar a $JEN_SERVIDOR por SSH (arriba está el motivo que dio ssh)." >&2
  echo "La cuenta «${JEN_SERVIDOR%%@*}» la crea ops/instalar.sh en el servidor: si todavía no se corrió, falta eso" >&2
  echo "(ops/README.md, punto 1). Si ya se corrió, la clave $JEN_CLAVE tiene que ser una de las que" >&2
  echo "el instalador mostró como «clave habilitada»." >&2
  exit 1
}
