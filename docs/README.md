# Dónde está cada entregable

| # | Lo que pediste | Dónde está |
|---|---|---|
| 1 | Auditoría del sitio actual | [`auditoria/01-auditoria-tecnica.md`](auditoria/01-auditoria-tecnica.md) y [lo publicado contra el repositorio](auditoria/produccion-vs-repositorio.md): son iguales. La final del sitio nuevo: [`auditoria/02-auditoria-final.md`](auditoria/02-auditoria-final.md) y [`auditoria/03-seguridad-y-datos.md`](auditoria/03-seguridad-y-datos.md) |
| 2 | Inventario de Instagram | [`contenido/instagram.md`](contenido/instagram.md) y [`inventario-instagram.csv`](contenido/inventario-instagram.csv). Está incompleto: Instagram pide iniciar sesión y prohíbe recolectar con programas. Se completa con la descarga oficial, que pide Jenny |
| 3 | Fotografías elegidas y su autorización | [`contenido/fotografias.md`](contenido/fotografias.md) y [`contenido/autorizaciones.md`](contenido/autorizaciones.md). El estado de cada permiso, en [`catalogo.json`](../contenido/fotos/catalogo.json) |
| 4 | Cuatro propuestas navegables, descartadas | [`showroom/`](../showroom/) |
| 5 | Showroom comparativo | [`showroom/`](../showroom/): se recorren, se comparan y se lee la evaluación |
| 6 | Recomendación fundamentada | [`evaluacion/recomendacion.md`](evaluacion/recomendacion.md), con [el método](evaluacion/metodo.md), las dos vueltas y las tres evaluaciones completas |
| 7 | Sitio, con [el diseño de la primera versión](recuperacion-del-diseno.md) | [`src/app/(sitio)/`](../src/app/(sitio)/) y [`tecnica/arquitectura.md`](tecnica/arquitectura.md) |
| 8 | Portfolio actualizado | [`contenido/proyectos.json`](../contenido/proyectos.json): siete trabajos, con notas, encuadres y créditos por verificar |
| 9 | Panel seguro | [`src/app/panel/`](../src/app/panel/) y [`tecnica/panel.md`](tecnica/panel.md) |
| 10 | Estrategia SEO y comercial | [`estrategia/seo-y-comercial.md`](estrategia/seo-y-comercial.md) y [`estrategia/conversion.md`](estrategia/conversion.md) |
| 11 | Código en GitHub | En `main`, desde el 28/12/2026. El recorrido está en los pull requests del [sitio nuevo](https://github.com/tnistal97/Jenny/pull/1), del [arreglo del anterior](https://github.com/tnistal97/Jenny/pull/2) y del [paso al servidor propio](https://github.com/tnistal97/Jenny/pull/3) |
| 12 | Documentación técnica | [`tecnica/`](tecnica/) |
| 13 | Dirección de vista previa | Una [página privada](https://claude.ai/artifact/Pwyy4zw89znLCQooCvMAtf) con el showroom y el sitio terminado, que solo abre Tomás. |
| 14 | Plan de publicación y vuelta atrás | [`ops/README.md`](../ops/README.md), y [qué cuidar](tecnica/publicacion.md) |
| 15 | Medición, Search Console y Google Ads | [`tecnica/medicion.md`](tecnica/medicion.md): preparado y apagado |

**Dónde está publicado.** En https://jennymakeup.com, en un servidor propio, desde el 28/12/2026. Desde el mismo día muestra [el diseño de la primera versión](recuperacion-del-diseno.md#publicado). La dirección anterior, en Netlify, [ya redirige](tecnica/publicacion.md#la-dirección-vieja).

**Lo que falta** confirmar, y para aparecer en Google, está en un solo lugar: [`para-jenny.md`](para-jenny.md). Son respuestas y permisos que solo puede dar ella.

**Cómo se trabajó.** Diez especialistas investigaron por separado, un auditor criticó sus informes y cada uno defendió lo suyo: [`debate/`](debate/). Los informes de la primera ronda quedaron en [`investigacion/`](investigacion/); cuando algo ahí no coincide con [las decisiones](debate/02-decisiones.md), valen las decisiones.
