#!/usr/bin/env bash
# Publica la versión de esta carpeta en el servidor. Se corre desde la PC, en Git Bash:
#
#   bash ops/desplegar.sh                  empaqueta, sube, publica y comprueba
#   bash ops/desplegar.sh --simular        muestra qué haría, sin conectarse ni cambiar nada
#   bash ops/desplegar.sh --sin-compilar   usa la última compilación para el servidor, si es de estos mismos archivos
#   bash ops/desplegar.sh --sin-backup     no hace la copia de seguridad previa
#   bash ops/desplegar.sh --permitir-cambios   publica aunque haya cambios sin confirmar en git
#   bash ops/desplegar.sh --corrige-identidad  publica una versión que corrige un dato ajeno que ya está en línea
#
# Si la versión nueva no arranca o no responde, el servidor vuelve solo a la anterior. La publicación corre en
# el servidor desprendida de esta conexión: si se corta internet o se cierra esta ventana, termina igual
# (también la vuelta atrás), y `bash ops/estado.sh` muestra cómo. De a una: si ya hay otra en marcha, esta se
# niega sin tocar nada.
# Códigos de salida: 0 publicada · 2 hay cambios sin confirmar · 3 la huella no coincidió · 4 falló y se volvió atrás · 5 falló y la anterior
# tampoco responde · 6 publicada pero no se ve desde esta PC · 7 había otra en marcha · 8 se cortó la conexión ·
#   10 apareció un dato que no es de este negocio (ops/identidad.json): no se publicó o se volvió atrás.
# 9 el sitio publicado no contesta y no se pudo saber de dónde sale su contenido.
set -Eeuo pipefail

OPS="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RAIZ_REPO="$OPS/.."
# Las pruebas reemplazan estos dos (JEN_EMPAQUETAR / JEN_PAQUETES) para no depender de una compilación.
PAQUETES="${JEN_PAQUETES:-$RAIZ_REPO/.next-servidor/paquete}"
# shellcheck source=local/conexion.sh
. "$OPS/local/conexion.sh"

simular=0 sin_backup="" permitir=0 corrige=0 empaquetar=()
for opcion in "$@"; do
  case $opcion in
    --simular) simular=1 ;;
    --sin-compilar) empaquetar+=(--sin-compilar) ;;
    --sin-backup) sin_backup=--sin-backup ;;
    --permitir-cambios) permitir=1 ;;
    --corrige-identidad) corrige=1 ;;
    *) echo "Opción desconocida: $opcion" >&2; exit 2 ;;
  esac
done
decir() { printf '%s\n' "$*"; }

if (( simular )); then
  decir "[simular] Miraría en el servidor que no haya otra publicación en marcha y si el contenido ya se maneja desde el panel"
  decir "[simular] Revisaría que el código y el sitio en línea muestren solo los datos de este negocio (ops/identidad.json)"
  decir "[simular] Empaquetaría con: node scripts/empaquetar.mjs ${empaquetar[*]:-}"
  decir "[simular] Subiría el paquete a $JEN_SERVIDOR:$JEN_ENTRADA/ con la clave $JEN_CLAVE"
  decir "[simular] En el servidor: comprobar huella → extraer en releases/<fecha>-<commit> → copia de seguridad${sin_backup:+ (omitida)} →"
  decir "          cambiar el enlace current → reiniciar jennymakeup.service → esperar /api/salud/ → probar https://$JEN_DOMINIO/"
  decir "          → si algo falla, volver a la versión anterior. Quedan guardadas las últimas 5."
  decir "          Todo eso corre allá desprendido de esta conexión, y de a una publicación por vez."
  decir "[simular] Desde esta PC: comprobar https://$JEN_DOMINIO/ y de nuevo su identidad y sus rutas; si aparece un dato ajeno, volver a la versión anterior"
  exit 0
fi

if (( ! permitir )) && [[ -n $(git -C "$RAIZ_REPO" status --porcelain 2>/dev/null || true) ]]; then
  echo "Hay cambios sin confirmar: la versión publicada no correspondería a ningún commit." >&2
  echo "Confirmalos (git commit) o repetí con --permitir-cambios." >&2
  exit 2
fi

# Control de identidad (ops/identidad.mjs): el sitio muestra solo los datos de este negocio, los de ops/identidad.json.
# Las pruebas lo reemplazan con JEN_IDENTIDAD.
revisar_identidad() { ${JEN_IDENTIDAD:-node "$OPS/identidad.mjs"} "$@"; }

decir "== Identidad del negocio"
codigo=0
revisar_identidad codigo || codigo=$?
if (( codigo != 0 )); then
  echo "No se publica: el código tiene datos que no son de este negocio, o no se pudo comprobar." >&2
  exit 10
fi
# Lo que se ve hoy, con los datos cargados en el panel. Si ya está mal, publicar otra versión no lo arregla.
antes=0
revisar_identidad sitio || antes=$?
if (( antes == 1 )) && (( ! corrige )); then
  echo "No se publica: el sitio que está en línea ya muestra datos que no son de este negocio." >&2
  echo "Si están cargados en el panel, corregilos ahí. Si los corrige esta misma versión, repetí con --corrige-identidad." >&2
  exit 10
elif (( antes == 3 )); then
  decir "El sitio en línea no muestra el WhatsApp del negocio: cargalo en el panel. Eso no frena la publicación."
elif (( antes > 1 )); then
  decir "No se pudo revisar el sitio en línea (¿todavía no está publicado?). Se vuelve a revisar después de publicar."
fi
# Que el dominio, www y http lleven a este negocio. Es de nginx y del DNS: publicar una versión no lo cambia.
rutas=0
revisar_identidad rutas || rutas=$?
if (( rutas == 1 )) && (( ! corrige )); then
  echo "No se publica: el dominio no está llevando a este negocio. Revisá nginx y el DNS; publicar otra versión no lo arregla." >&2
  exit 10
elif (( rutas > 1 )); then
  decir "No se pudieron comprobar las rutas del dominio. Se vuelven a probar después de publicar."
fi

decir "== 1. El servidor"
comprobar_conexion
versiones en-curso
# Una vez hecha la carga inicial, las fotos y sus permisos se manejan en el panel: el paquete no lleva ninguna.
contenido=$(versiones contenido)
contenido=${contenido//$'\r'/}
case $contenido in
  panel) export CONTENIDO=base; decir "El contenido se maneja desde el panel: el paquete no lleva fotos." ;;
  repositorio) export CONTENIDO=""; decir "Todavía no se hizo la carga inicial: el sitio muestra el contenido del repositorio." ;;
  *) echo "No se pudo saber de dónde sale el contenido del sitio (respondió «$contenido»)." >&2; exit 9 ;;
esac

decir "== 2. Paquete"
( cd "$RAIZ_REPO" && ${JEN_EMPAQUETAR:-node scripts/empaquetar.mjs} "${empaquetar[@]}" )
ultimo="$PAQUETES/ultimo.txt"
archivo=$(sed -n 's/^archivo=//p' "$ultimo")
commit=$(sed -n 's/^commit=//p' "$ultimo")
huella=$(sed -n 's/^sha256=//p' "$ultimo")
sucio=$(sed -n 's/^sucio=//p' "$ultimo")
if [[ $sucio == 1 ]] && (( ! permitir )); then
  echo "Algún archivo cambió mientras se armaba el paquete: no se publica." >&2
  exit 2
fi
id="$(date -u '+%Y%m%d-%H%M%S')-$commit"
[[ $sucio == 1 ]] && id="$id-sucio"
paquete=$(basename "$archivo")
# Cada intento sube con su propio nombre: dos publicaciones a la vez no se pisan el paquete.
destino="$JEN_ENTRADA/$id.$$.tar.gz"

decir "== 3. Subida a $JEN_SERVIDOR"
# Desde su carpeta y por nombre: una ruta de Windows («C:/…») scp la tomaría por el nombre de otra máquina.
( cd "$PAQUETES" && subir "$paquete" "$destino" )

decir "== 4. Publicación ($id)"
codigo=0
registro=$(mktemp); trap 'rm -f "$registro"' EXIT
versiones_desprendido publicar "$destino" "$huella" "$id" $sin_backup | tee "$registro" || codigo=$?
# La que estaba publicada, por su nombre: «la anterior» cambia si la vuelta atrás corre dos veces.
previa=$(sed -n 's/^.*(antes: \([0-9][A-Za-z0-9-]*\)).*$/\1/p' "$registro" | head -n 1)
if (( codigo == 8 )); then exit 8; fi
if (( codigo != 0 )); then
  echo "La publicación no se completó (código $codigo). Leé el mensaje de arriba." >&2
  exit "$codigo"
fi

decir "== 5. Comprobación desde esta PC"
respuesta=$(${JEN_CURL:-curl} -sS -o /dev/null -w '%{http_code}' --max-time 20 "https://$JEN_DOMINIO/" 2>/dev/null || true)
if [[ $respuesta == 200 ]]; then
  decir "https://$JEN_DOMINIO/ responde 200."
else
  # Desde adentro del servidor el sitio respondió bien, así que la versión está sana: volver atrás no
  # arreglaría nada. Lo que falla está entre internet y nginx (DNS, certificado, red de esta PC).
  echo "ATENCIÓN: la versión quedó publicada y responde dentro del servidor, pero desde esta PC https://$JEN_DOMINIO/ devolvió «$respuesta»." >&2
  echo "Revisá con: bash ops/estado.sh" >&2
  exit 6
fi

decir "== 6. Identidad del sitio publicado"
codigo=0
revisar_identidad sitio || codigo=$?
# 1: muestra datos ajenos. 3: no aparece el WhatsApp propio; es una falla de la versión solo si antes se veía.
if (( codigo == 1 )) || (( codigo == 3 && antes == 0 )); then
  if (( codigo == 1 )); then echo "CRUCE DE IDENTIDAD: la versión publicada muestra datos que no son de este negocio." >&2
  else echo "La versión publicada dejó de mostrar el WhatsApp del negocio." >&2; fi
  # Sin su WhatsApp (3), la anterior igual no mostraba nada ajeno.
  if (( antes == 0 || antes == 3 )); then
    echo "La anterior no tenía datos ajenos: se vuelve a ella." >&2
    if ${JEN_VOLVER:-bash "$OPS/volver.sh"} ${previa:+"$previa"}; then echo "El sitio volvió a la versión anterior." >&2
    else echo "URGENTE: no se confirmó la vuelta atrás. Mirá qué versión quedó con «bash ops/estado.sh»; si sigue $id, corré: bash ops/volver.sh $previa" >&2; fi
  else
    echo "Quedó en línea $id. La anterior tampoco estaba comprobada, así que no se vuelve sola: corregí el dato en el panel${previa:+, o volvé con: bash ops/volver.sh $previa}." >&2
  fi
  exit 10
elif (( codigo == 3 )); then
  decir "ATENCIÓN: el sitio todavía no muestra el WhatsApp del negocio. Cargalo en el panel (Contacto)."
elif (( codigo != 0 )); then
  echo "ATENCIÓN: la versión quedó publicada, pero no se pudo revisar la identidad del sitio. Repetí: node ops/identidad.mjs sitio" >&2
  exit 6
fi
codigo=0
revisar_identidad rutas || codigo=$?
if (( codigo == 1 )); then
  # La versión no toca nginx ni el DNS: volver a la anterior no lo arreglaría.
  echo "CRUCE DE RUTAS: la versión $id quedó publicada, pero el dominio no lleva siempre a este negocio. Revisá nginx y el DNS ya mismo." >&2
  exit 10
elif (( codigo != 0 )); then
  echo "ATENCIÓN: la versión quedó publicada, pero no se pudieron comprobar las rutas. Repetí: node ops/identidad.mjs rutas" >&2
  exit 6
fi
decir "Publicación terminada: $id"
