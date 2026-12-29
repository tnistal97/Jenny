# Publicar: qué decide cada quién y qué hay que cuidar

El sitio vive en https://jennymakeup.com, en un servidor propio. **Cómo se instala, se publica y se vuelve atrás está en [`ops/README.md`](../../ops/README.md).** Acá está lo demás: las fotos, Google, los datos de las clientas y la dirección vieja.

## Quién cambia qué

| Qué | Dónde | Quién |
|---|---|---|
| Trabajos, fotos, permisos, textos, preguntas, WhatsApp, mail | En el [panel](panel.md). Se ve apenas toca «Publicar» | Jenny |
| Diseño, funciones, actualizaciones de seguridad | En el repositorio: un pull request, y después `npm run publicar` | Quien mantiene el sitio |
| Claves, copias, servidor | [`ops/README.md`](../../ops/README.md) | Quien administra el servidor |

Desde la carga inicial, **manda la base**: lo que se cambie en `contenido/` ya no llega al sitio.

## Las fotos

Una foto nueva se ve en el sitio solo si tiene los dos permisos por escrito: el de quien aparece y el de quien la sacó. Los mensajes para pedirlos están en [`contenido/autorizaciones.md`](../contenido/autorizaciones.md).

**Las ocho de la primera versión se ven igual**, por decisión del dueño del sitio, aunque el permiso escrito falte ([el detalle](../recuperacion-del-diseno.md#las-fotos-y-los-permisos)). Conviene conseguirlo de todas. A medida que llegan:

1. Panel → Más → Fotos → la foto → anotar quién dijo que sí, por dónde y cuándo.
2. Si es un trabajo nuevo: Trabajos → el trabajo de esa foto → «Publicar».

**Si alguien pide que se saque una foto:** Más → Fotos → la foto → «Retirar ya». Su dirección deja de abrir en ese momento; quien ya la había abierto puede seguir viéndola hasta un día, guardada en su navegador. Las copias de seguridad la conservan hasta seis meses, sin que nadie la vea.

## Antes de aparecer en Google

Hoy el sitio le pide a Google que no lo muestre. Se prende en el panel: Más → Ajustes → Google y aviso → «El sitio puede aparecer en Google». Antes conviene que:

- [ ] Jenny haya leído y corregido todos los textos.
- [ ] Haya al menos tres trabajos con sus permisos.
- [ ] Estén aprobadas las notas de ojos, piel y labios de cada trabajo publicado.
- [ ] Un WhatsApp y un mail de prueba le hayan llegado.
- [ ] Search Console esté conectado ([cómo](medicion.md#search-console)).

El mismo día, mandarle a Search Console `https://jennymakeup.com/sitemap.xml`.

## La dirección vieja

`portafoliojenny.netlify.app` tiene el sitio anterior, con un WhatsApp que no existe. Con este repositorio, Netlify ya no compila nada: publica solo una redirección a jennymakeup.com ([`netlify.toml`](../../netlify.toml)). Eso pasa la próxima vez que Netlify publique `main`.

- Si Netlify no publica solo: en el sitio → «Deploys», arrastrar la carpeta `ops/direccion-vieja`.
- **No borrar ni renombrar ese sitio** por un año: el nombre quedaría libre para otra persona.
- Si en Netlify existe la variable `NEXT_PUBLIC_JENNIFER_ADMIN_PASS`, borrarla. Era la contraseña del panel viejo y estuvo a la vista: si se usa en otra cuenta, cambiarla ahí.

## Datos personales

No es asesoramiento legal: hay que confirmarlo con quien asesore a Jenny.

- **Dónde están.** En el servidor propio, en Brasil, y en las copias que se bajen a una PC. Si el servidor se muda de país, hay que cambiarlo en `src/domain/privacidad.ts` y al pie de los formularios.
- **La página de Privacidad** se arma sola según lo que esté prendido. Falta sumar un domicilio para ejercer los derechos y copiar tal cual los textos que ordena la Resolución 14/2018 de la Agencia de Acceso a la Información Pública, que no pudimos comprobar: la página los dice en palabras simples.
- **Inscribir la base** en el registro de esa Agencia (artículo 21 de la Ley 25.326).
- **Si alguien pide que se borren sus datos:** la consulta → «Borrar los datos de esta persona». Encuentra todas las suyas por teléfono, mail o Instagram. Revisar a mano la agenda cargada sin consulta y las constancias de las fotos.
- **Plazos.** Una consulta que no avanzó pierde los datos de la persona a los doce meses. Las copias de seguridad duran seis meses como máximo, en el servidor y en la PC.

## Mantenimiento

Una vez por mes, y dentro de las 48 horas si Next.js avisa de una falla grave:

1. `npm run estado`, y bajar una copia de seguridad.
2. `npm outdated`. Actualizar en un pull request, con las pruebas en verde.
3. `npm run publicar`.

**Hace falta una persona con nombre que lo haga.** Un panel con datos de clientas sin nadie que lo actualice es el riesgo más grande de este sitio.
