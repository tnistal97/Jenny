#!/usr/bin/env bash
# Quita Jenny Rojas Makeup del servidor. Conservador: apaga y saca SOLO lo nuestro.
#
#   sudo bash desinstalar.sh --simular     muestra qué haría
#   sudo bash desinstalar.sh               apaga el sitio y quita servicio, tareas, regla de sudo, sitio de nginx y scripts
#   sudo bash desinstalar.sh --borrar-datos    además borra la base (y las que haya dejado una restauración), el rol, las
#                                              fotos, la configuración, el usuario y la cuenta que publica
#                                              (pide una confirmación escrita; las copias de seguridad NO se borran nunca acá)
#
# Sin --borrar-datos quedan intactos: la base, /var/lib/jennymakeup (fotos), /var/backups/jennymakeup,
# /etc/jennymakeup, /var/www/jennymakeup (versiones), el certificado y la cuenta `jennymakeup-deploy` (dueña de
# las versiones; ya sin ningún permiso de sudo). Con eso, volver a instalar es repetir instalar.sh.
set -Eeuo pipefail

RAIZ="${JEN_RAIZ:-}"
DOMINIO=jennymakeup.com
USUARIO=jennymakeup
PUBLICA=jennymakeup-deploy
BASE=jennymakeup
UNIDADES=(jennymakeup-salud.timer jennymakeup-diaria.timer jennymakeup-backup.timer jennymakeup-prueba-restauracion.timer jennymakeup.service
          jennymakeup-salud.service jennymakeup-diaria.service jennymakeup-backup.service jennymakeup-prueba-restauracion.service
          jennymakeup-aviso@.service)

SIMULAR=0 BORRAR=0
for opcion in "$@"; do
  case $opcion in
    --simular) SIMULAR=1 ;;
    --borrar-datos) BORRAR=1 ;;
    *) echo "Opción desconocida: $opcion" >&2; exit 2 ;;
  esac
done
decir() { printf '%s\n' "$*"; }
detener() { decir "DETENIDO: $*" >&2; exit 1; }
hacer() { if (( SIMULAR )); then printf '  [simular] %s\n' "$*"; else "$@"; fi; }
admin() { runuser -u postgres -- psql -X -q -At -v ON_ERROR_STOP=1 "$@"; }
nuestro() { curl -s -o /dev/null -w '%{http_code}' --max-time 5 --resolve "$DOMINIO:80:127.0.0.1" "http://$DOMINIO/" 2>/dev/null || true; }
# Los otros sitios del servidor (los nombres que atiende nginx y no son el nuestro) y cómo responde cada uno.
otros_sitios() {
  local archivo
  for archivo in "$RAIZ"/etc/nginx/sites-enabled/* "$RAIZ"/etc/nginx/conf.d/*.conf; do
    [[ -f $archivo && $(basename "$archivo") != "$DOMINIO" ]] || continue
    { sed 's/#.*//' "$archivo" | tr '\n' ' ' | grep -oE 'server_name[[:space:]]+[^;]+' | sed 's/^server_name//'; } || true
  done | tr -s '[:space:]' '\n' | { grep -E '^[A-Za-z0-9-]+([.][A-Za-z0-9-]+)+$' || true; } | sort -u
}
vecinos() {
  local nombre
  while IFS= read -r nombre; do
    printf '%s=%s ' "$nombre" "$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 --resolve "$nombre:443:127.0.0.1" "https://$nombre/" 2>/dev/null || true)"
  done < <(otros_sitios)
}

if (( ! SIMULAR )) && [[ $(id -u) != 0 ]]; then detener "hay que correrlo con sudo."; fi
cd /

# La base del sitio y las que dejó restaurar.sh (jennymakeup_anterior_…, jennymakeup_restaurada_…), siempre a nombre de nuestro rol.
BASES=()
if (( BORRAR )) && [[ $(id -u) == 0 ]]; then
  mapfile -t BASES < <(admin -d postgres -c "SELECT datname FROM pg_database WHERE pg_get_userbyid(datdba) = '$USUARIO' AND datname ~ '^${BASE}(_[a-z]+_[0-9_]+)?\$' ORDER BY 1")
fi
(( ${#BASES[@]} )) || BASES=("$BASE")

if (( BORRAR && ! SIMULAR )); then
  decir "Esto BORRA las fotos, la configuración, la cuenta «$PUBLICA» y estas bases de Jenny Rojas Makeup: ${BASES[*]}. No se puede deshacer"
  decir "(las copias de /var/backups/jennymakeup quedan)."
  printf 'Para seguir escribí exactamente:  BORRAR TODO %s\n> ' "$BASE"
  read -r respuesta < "${JEN_TTY:-/dev/tty}" || respuesta=""
  [[ $respuesta == "BORRAR TODO $BASE" ]] || detener "confirmación no recibida. No se cambió nada."
fi

antes=$(vecinos)
decir "1. Apagando el servicio y las tareas programadas de Jenny Rojas Makeup"
for unidad in "${UNIDADES[@]}"; do
  [[ -e $RAIZ/etc/systemd/system/$unidad ]] || continue
  # Los .service de las tareas los arrancan los .timer: no se «habilitan», solo hay que pararlos.
  case $unidad in
    *.timer | jennymakeup.service) hacer systemctl disable --now "$unidad" || true ;;
    *@.service) ;;   # una plantilla: no hay nada corriendo con ese nombre
    *) hacer systemctl stop "$unidad" || true ;;
  esac
  hacer rm -f "$RAIZ/etc/systemd/system/$unidad"
done
hacer systemctl daemon-reload

decir "2. Quitando el sitio de nginx (solo nuestro archivo)"
if [[ -e $RAIZ/etc/nginx/sites-enabled/$DOMINIO || -e $RAIZ/etc/nginx/sites-available/$DOMINIO ]]; then
  hacer rm -f "$RAIZ/etc/nginx/sites-enabled/$DOMINIO"
  if (( ! SIMULAR )); then
    # Si sin nuestro archivo nginx no valida, el problema es de otra parte: no se recarga.
    if nginx -t > /dev/null 2>&1; then
      systemctl reload nginx
      # Recargar no es instantáneo: se espera a que nuestro sitio deje de contestar antes de mirar los otros.
      for _ in {1..20}; do [[ $(nuestro) == 301 || $(nuestro) == 503 ]] || break; sleep 0.5; done
      sleep 1
    else
      decir "  nginx -t falla sin nuestro sitio: NO se recargó. Revisar /etc/nginx a mano." >&2
    fi
  else
    decir "  [simular] nginx -t && systemctl reload nginx"
  fi
  hacer rm -f "$RAIZ/etc/nginx/sites-available/$DOMINIO"
fi

decir "3. Quitando la regla de sudo y los scripts"
hacer rm -f "$RAIZ/etc/sudoers.d/jennymakeup"
hacer rm -rf "$RAIZ/usr/local/lib/jennymakeup"

if (( BORRAR )); then
  decir "4. Borrando datos"
  for base in "${BASES[@]}"; do hacer admin -d postgres -c "DROP DATABASE IF EXISTS $base WITH (FORCE)"; done
  hacer admin -d postgres -c "DROP ROLE IF EXISTS $USUARIO" || decir "  El rol «$USUARIO» no se borró: hay algo más a su nombre (detalle arriba). Se sigue con el resto." >&2
  hacer rm -rf "$RAIZ/var/lib/jennymakeup" "$RAIZ/etc/jennymakeup" "$RAIZ/var/www/jennymakeup"
  # Las copias quedan a nombre de root para que sigan siendo privadas cuando ya no exista el usuario.
  [[ -d $RAIZ/var/backups/jennymakeup ]] && hacer chown -R root:root "$RAIZ/var/backups/jennymakeup"
  if getent passwd "$USUARIO" > /dev/null; then hacer userdel "$USUARIO"; fi
  # La cuenta que publicaba, con su carpeta personal y sus claves. Primero se le cierra la entrada y se terminan sus
  # sesiones: después de la última conexión, systemd deja unos segundos un proceso a su nombre, y con eso no se borra.
  if getent passwd "$PUBLICA" > /dev/null; then
    hacer rm -f "$RAIZ/home/$PUBLICA/.ssh/authorized_keys"
    hacer loginctl terminate-user "$PUBLICA" 2> /dev/null || true
    if (( ! SIMULAR )); then
      for _ in {1..40}; do pgrep -u "$PUBLICA" > /dev/null 2>&1 || break; sleep 0.5; done
    fi
    hacer userdel --remove "$PUBLICA" || decir "  La cuenta «$PUBLICA» no se pudo borrar (¿tiene una sesión abierta?). Repetir más tarde: sudo userdel --remove $PUBLICA" >&2
  fi
  decir "   El certificado quedó. Para borrarlo: sudo certbot delete --cert-name $DOMINIO"
else
  decir "4. Los datos quedan: base «$BASE», /var/lib/jennymakeup, /var/backups/jennymakeup, /etc/jennymakeup, /var/www/jennymakeup y el certificado."
  if getent passwd "$PUBLICA" > /dev/null; then
    decir "   También queda la cuenta «$PUBLICA», dueña de las versiones guardadas: sigue pudiendo entrar por SSH con sus claves,"
    decir "   ya sin ningún permiso de sudo. Para cerrarle la entrada: sudo rm /home/$PUBLICA/.ssh/authorized_keys"
    decir "   (instalar.sh lo vuelve a armar). Para borrarla junto con todo lo demás: --borrar-datos."
  fi
fi

despues=$(vecinos)
[[ $antes == "$despues" ]] || { sleep 3; despues=$(vecinos); }   # puede haber sido un pedido lento
if [[ $antes == "$despues" ]]; then
  decir "Listo. Los otros sitios responden igual que antes ($despues)."
else
  decir "ATENCIÓN: los otros sitios respondían «$antes» y ahora «$despues». Revisarlos." >&2
  exit 1
fi
