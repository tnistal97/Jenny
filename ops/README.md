# El servidor: publicar, volver atrás y todo lo demás

https://jennymakeup.com corre en un servidor propio, compartido con otros sitios. Este documento es la guía para manejarlo. Los comandos son para PowerShell, parado en la carpeta del repositorio.

> **El repositorio es público.** Acá no van la dirección del servidor, los nombres de los otros sitios, claves ni datos de personas. Donde dice `SERVIDOR` va el nombre o la dirección con la que ya entrás por SSH como administrador.

## Lo de siempre

Publicar lo último que está en `main`:

```powershell
git switch main
```

```powershell
git pull
```

```powershell
npm run publicar
```

Eso compila en la PC, sube el paquete, hace una copia de seguridad, cambia la versión y comprueba que responda. **Si la versión nueva no anda, el servidor vuelve solo a la anterior** y lo dice.

| Para | Comando |
|---|---|
| Ver qué versión está publicada, si responde, las copias, la memoria y los otros sitios | `npm run estado` |
| Volver a la versión anterior | `npm run volver` |
| Comprobar que el sitio muestre solo los datos de este negocio | `node ops/identidad.mjs sitio` |
| Revisar el sitio publicado de punta a punta: páginas, enlaces, certificado, cabeceras | `npm run verificar` |
| Ver qué haría, sin hacer nada | `npm run publicar -- --simular` |
| Bajar la última copia de seguridad a la PC | `powershell -ExecutionPolicy Bypass -File ops\local\descargar-backup.ps1` |

Lo que cambia Jenny desde el panel no necesita nada de esto: se ve apenas toca «Publicar».

## Quién puede qué

| Cuenta del servidor | Quién la usa | Qué puede |
|---|---|---|
| La de administrador, con `sudo` y contraseña | El dueño del servidor | Instalar, restaurar, invitar al panel, cambiar la configuración y desinstalar |
| `jennymakeup-deploy` | La PC desde la que se publica | Publicar, volver atrás, ver el estado y el registro, reiniciar **solo** este sitio, pedir y bajar copias. Entra con clave SSH; no tiene contraseña, ni `sudo` general, ni acceso a los otros sitios |
| `jennymakeup` | Nadie: con ella corre la aplicación | Leer la versión publicada, escribir las fotos y usar su base |

Los otros sitios del servidor no pueden leer ni cambiar nada de este, ni este de ellos.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Versiones publicadas (las últimas cinco) | `/var/www/jennymakeup/releases/<fecha>-<commit>`; `current` apunta a la que se ve |
| Fotos cargadas desde el panel | `/var/lib/jennymakeup/uploads`. Las entrega la aplicación, que mira el permiso de cada una antes de mostrarla |
| Claves y configuración | `/etc/jennymakeup/app.env`. Las genera el instalador en el servidor; no se muestran ni salen de ahí |
| Base de datos | `jennymakeup`, en el PostgreSQL 16 del servidor. Se entra por socket: no tiene contraseña ni se ve desde afuera |
| Servicio | `jennymakeup.service`, en `127.0.0.1:3300`. Tope de 640 MB de memoria y la mitad de prioridad de procesador. Cada foto se prepara en un proceso aparte, que devuelve la memoria al terminar. Si falla, se reinicia solo |
| nginx | Un solo archivo: `/etc/nginx/sites-available/jennymakeup.com`. Lleva a HTTPS y saca el `www` en un salto |
| Certificado | Let's Encrypt. Lo renueva `certbot`, como a los demás del servidor |
| Copias de seguridad | `/var/backups/jennymakeup` |
| Registros | `journalctl -u jennymakeup.service` y `/var/log/nginx/jennymakeup.*.log`, sin parámetros, cookies ni claves |

**Lo que hace solo:**

| Cuándo (Buenos Aires) | Qué |
|---|---|
| Todos los días, 00:10 | Saca las fotos con el plazo vencido, borra lo que cumplió su tiempo y renueva las páginas |
| Todos los días, 02:27 | Copia de la base y las fotos. Guarda 7 días, 5 semanas y 6 meses |
| Domingos, 02:57 | Restaura la última copia en una base aparte y compara: una copia que no se probó no es una copia |
| Cada 5 minutos | Mira que el sitio responda. A la tercera falla seguida lo reinicia, como mucho una vez cada media hora |

Si algo de eso falla, el panel lo dice en Inicio y `npm run estado` da el detalle.

## Instalar (una sola vez)

Lo corre el dueño del servidor, porque pide su contraseña. Se puede repetir: lo que ya está bien, queda como está.

```powershell
ssh SERVIDOR "rm -rf jennymakeup-ops"
```

```powershell
scp -r ops SERVIDOR:jennymakeup-ops
```

Primero el simulacro, que muestra cada paso y no cambia nada:

```powershell
ssh -t SERVIDOR "sudo bash jennymakeup-ops/instalar.sh --simular"
```

```powershell
ssh -t SERVIDOR "sudo bash jennymakeup-ops/instalar.sh"
```

Son once pasos. `OK` es hecho y comprobado; `!!`, algo para mirar. Si dice `DETENIDO`, explica por qué y se puede repetir. No instala paquetes, no toca el firewall ni la configuración general de nginx o de PostgreSQL, y no reinicia nada que no sea este sitio. Después de cada recarga de nginx comprueba que los otros sitios respondan igual que antes; si no, deshace lo suyo.

**Antes:** el dominio y el `www` tienen que apuntar al servidor. **Después:** hasta la primera publicación, el sitio muestra «Estamos actualizando».

### Poner en marcha el panel

1. **Invitar a Jenny.** El enlace es una llave: sirve una vez, vence a las 72 horas y va solo a ella, por un canal privado.

   ```powershell
   ssh -t SERVIDOR "sudo /usr/local/lib/jennymakeup/invitar.sh --email=EL_MAIL --nombre=Jenny"
   ```

   Conviene un mail que no sea el que está publicado: quien lo conozca puede trabarle el ingreso por un rato. Para quien mantiene el sitio, sumar `--rol=soporte`: no ve consultas ni agenda.
2. **Carga inicial**, desde el panel. Pasa los textos y las fotos. Las de la primera versión se siguen viendo ([por qué](../docs/recuperacion-del-diseno.md#las-fotos-y-los-permisos)).
3. **Volver a publicar ese mismo día** (`npm run publicar`). Hasta la carga inicial, el paquete lleva los originales y las fotos reservadas. Ninguna dirección los abre, pero están en el disco del servidor. Desde la publicación siguiente ya no viajan, y las versiones anteriores se van solas a medida que se publican otras.

## Publicar: el detalle

Compila y arma el paquete en la PC → lo sube → compara la huella → hace una copia de seguridad → cambia la versión de una vez → reinicia el servicio, que aplica las migraciones → espera que responda → lo prueba desde el servidor y desde la PC.

- **El servidor no compila nada.** Durante unos segundos, mientras reinicia, quien entra ve un aviso que se recarga solo.
- **Si se corta internet o se cierra la ventana, sigue solo** hasta el final, también la vuelta atrás. `npm run estado` cuenta cómo terminó.
- **De a una:** si hay otra en marcha, la siguiente se niega sin tocar nada.

| Sale con | Qué pasó |
|---|---|
| 0 | Publicada |
| 2 | Hay cambios sin confirmar en git |
| 3 | El paquete llegó mal: no se cambió nada |
| 4 | La versión nueva falló y el sitio quedó con la anterior |
| 5 | Falló, y la anterior tampoco responde: mirar ya |
| 6 | Publicada y sana en el servidor, pero no se ve desde esta PC |
| 7 | Había otra publicación o vuelta atrás en marcha |
| 8 | Se cortó la conexión; el trabajo sigue en el servidor |
| 9 | El sitio publicado no contesta y no se sabe de dónde sale su contenido. Ver `npm run estado` |

## Volver atrás

```powershell
npm run volver
```

A una versión en particular, con el nombre que da `npm run estado`: `npm run volver -- 20270115-140322-ab12cd34ef`.

**Vuelve el código, no los datos.** Por eso una migración solo puede agregar: tablas, o columnas opcionales. Borrar o renombrar algo se hace en dos publicaciones; primero el código deja de usarlo y recién en la siguiente se borra.

## Copias de seguridad

La copia de cada noche queda **en el mismo servidor**: sirve si algo se rompe, no si el servidor se pierde. Una vez por mes, y antes de cada cambio grande, bajar una a la PC con `descargar-backup.ps1`. Tiene datos de clientas: queda en `Copias-JennyRojasMakeup`, en tu carpeta de usuario, fuera del repositorio, y las de más de seis meses se borran solas.

| Para | Comando, entrando con `ssh SERVIDOR` |
|---|---|
| Mirar una copia sin tocar el sitio | `sudo /usr/local/lib/jennymakeup/restaurar.sh ultima` |
| Reemplazar la base y las fotos del sitio | `sudo /usr/local/lib/jennymakeup/restaurar.sh ultima --sobre-la-real` |
| Probar una copia | `sudo /usr/local/lib/jennymakeup/probar-restauracion.sh` |

Sobre la real pide escribir una confirmación, prepara todo al lado, y si algo falla vuelve a lo que había. Lo anterior no se borra. **Después de restaurar** hay que rehacer lo que pasó desde esa copia: fotos retiradas y personas que pidieron que se borraran sus datos.

## Si algo falla

| Qué se ve | Qué hacer |
|---|---|
| «Estamos actualizando el sitio», y no se va | `npm run estado`. Si falló la última publicación, `npm run volver` |
| No deja entrar a publicar | Falta instalar, o la clave de esta PC no es una de las que mostró el instalador como «clave habilitada» |
| Publicó, pero el servicio no arranca | El registro: `ssh jennymakeup-deploy@jennymakeup.com "sudo -n journalctl -u jennymakeup.service -n 200 --no-pager"`. Casi siempre es una migración |
| Error 429 | Un límite de nginx por dirección. Se cambian en `ops/plantillas/nginx-sitio.conf` y se aplican repitiendo la instalación |
| Jenny perdió el teléfono con los códigos | `ssh -t SERVIDOR "sudo /usr/local/lib/jennymakeup/invitar.sh --email=EL_MAIL --nombre=Jenny --apagar-segundo-factor"` |
| Otro sitio del servidor anda mal | Apagar este no lo afecta: `ssh jennymakeup-deploy@jennymakeup.com "sudo -n systemctl stop jennymakeup.service"` |

**Cambió algo en `ops/`:** repetir la instalación. Reemplaza solo lo que cambió y antes guarda una copia en `/etc/jennymakeup/respaldos/`.

**PC nueva o clave perdida:** cambiar la clave en la cuenta de administrador, borrar `/home/jennymakeup-deploy/.ssh/authorized_keys` con `sudo` y repetir la instalación, que lo arma de nuevo.

## Cuánto es normal

Medido el 28/12/2026, el día que se publicó, todavía sin fotos. Sirve para comparar cuando algo parezca raro.

| Qué | Normal | Para preocuparse |
|---|---|---|
| Memoria del servicio | 90 MB, con un pico de 105 al recorrer todo el sitio | Que quede arriba de 350 un rato largo. El tope es 640. En el ensayo, seis fotos de 12 megapíxeles seguidas la llevaron a 297 y después bajó a 134 |
| La portada, desde Buenos Aires | 85 milésimas de segundo | Más de un segundo, repetido |
| `npm run verificar` | 223 comprobaciones bien y dos avisos: no se ofrece a Google y no hay fotos con permiso | Cualquier «MAL» |
| `npm run publicar`, entero | Entre cinco y seis minutos: casi todo es compilar y subir. El aviso de «actualizando» se ve menos de un segundo | Que termine con un número que no sea 0: arriba está qué quiere decir cada uno |
| Una copia de seguridad | Poco más de un segundo y 48 KB | Que falte la de anoche. El tamaño crece con las fotos |

## Desinstalar

```powershell
ssh -t SERVIDOR "sudo bash jennymakeup-ops/desinstalar.sh --simular"
```

Sin `--simular`, apaga y quita el servicio, las tareas y el sitio de nginx, y **deja** la base, las fotos, las copias y el certificado. Con `--borrar-datos`, y una confirmación escrita, borra también eso, menos las copias.

## Cómo se prueba

| Qué | Dónde |
|---|---|
| La lógica de cada guion, con un servidor de mentira y todas las fallas que se nos ocurrieron | `bash ops/pruebas/probar.sh`, en Linux |
| Que el paquete arranque, responda y no deje ver lo que no debe | `node ops/pruebas/probar-paquete.mjs` |
| La instalación entera en una máquina descartable de GitHub: instala, publica, corta la conexión, rompe una versión, restaura una copia tramposa, renueva el certificado y desinstala, con otro sitio al lado que no puede fallar ni una vez | «Ensayo del servidor», en Actions. Corre solo cuando cambia algo que va al servidor |

Antes de cambiar algo en `ops/`, que el ensayo dé en verde.

## Control de identidad

`ops/identidad.json` es la lista de los datos propios: dominio, WhatsApp, correo, Instagram y medición. `ops/identidad.mjs`
busca esos tipos de datos en el código y en el sitio; el que no esté en la lista frena:

- la comprobación de cada cambio en GitHub;
- la publicación, antes de empezar (código 10);
- la publicación, al terminar: si el dato lo trajo la versión nueva, vuelve sola a la anterior.

`node ops/identidad.mjs rutas` comprueba, con cinco vueltas de conexiones nuevas, que el dominio, `www` y `http` lleven a este
sitio y que un nombre desconocido no muestre nada. Corre antes de publicar (si falla, no se publica), después (avisa; no vuelve
atrás, porque nginx y el DNS no cambian con la versión) y cada seis horas.

Además, cada seis horas GitHub recorre el sitio publicado (`.github/workflows/identidad.yml`) y avisa por correo si aparece
un dato ajeno, aunque se haya cargado desde el panel. GitHub apaga las tareas programadas de un repositorio público que
pasa 60 días sin cambios: se vuelven a prender desde la pestaña Actions.

Si cambia un dato de contacto o de medición de verdad, se cambia en el panel y en `ops/identidad.json`. El panel guarda en
`audit_log` (acción `ajuste.guardar`) quién lo cambió, cuándo, qué había y qué quedó. Si la corrección de un dato ajeno
viene en el código, se publica con `bash ops/desplegar.sh --corrige-identidad`.

Las cuentas nombradas como crédito de una foto van en `creditos`.
