# Recuperar el diseño de la primera versión

La referencia visual aprobada es **la primera versión del sitio**: el commit [`177a4a7`](https://github.com/tnistal97/Jenny/tree/177a4a7), del 25/06/2026. Estuvo en portafoliojenny.netlify.app, que ahora redirige a https://jennymakeup.com. El rediseño del 28/12 (fondo negro, rojo, letra gigante) queda descartado. Este documento dice qué volvió, qué se conservó y en qué no es idéntico.

## Lo que muestra el historial

| Cuándo | Commit | Qué fue |
|---|---|---|
| 24 y 25/06/2026 | `be52c65`, `0f62fdb`, `177a4a7` | **La primera versión.** El último es la referencia |
| 27/12/2026 | `d21cc29` a `ebe442a` | Investigación, cuatro propuestas y el rediseño, con panel, base de datos y pruebas. En `main` |
| 28/12/2026 | `96a5613` a `f5ce49b` | El servidor propio, los datos de contacto reales y la medición. En la rama `feat/servidor-propio`. Fue lo primero que se publicó en jennymakeup.com |

El rediseño se alejaba de la referencia en todo lo que se ve: paleta, tipografías, composición, textos y secciones. Además no mostraba ninguna foto, porque exigía dos permisos escritos por cada una y no hay ninguno.

## Lo que volvió

| | |
|---|---|
| Paleta | Crema `#f7f2ec`, papel, piedra y tinta. Sin negro de fondo salvo en la filosofía y el pie, como en la original |
| Tipografías | Playfair Display y Jost, los mismos archivos |
| Inicio | Las nueve partes, en su orden: portada con foto, trabajos, filosofía, sobre Jenny, servicios, «Confían en mí», voces, Instagram y contacto |
| Portfolio | Cinco categorías (Beauty, Editorial, Social, Hair, Brows) y siete trabajos con sus nombres |
| Fotos | Las del proyecto, con el encuadre original y sin retoques |
| Textos | Los de la primera versión |
| Movimiento | Lo que aparece al bajar, el acercamiento suave de las fotos y los cambios de página. Se apaga si el teléfono pide menos movimiento |
| Íconos y tarjeta para compartir | Con la misma identidad |

## Lo que se conservó del trabajo posterior

- **Panel, base de datos, copias de seguridad y servidor propio**, sin cambios de funcionamiento.
- **Consultas:** WhatsApp con el mensaje armado según desde dónde se escribe, el pedido para producciones y la agenda.
- **SEO:** una página por trabajo y por categoría, títulos y descripciones propios, datos estructurados, mapa del sitio y las direcciones viejas que siguen llevando a su lugar.
- **Accesibilidad:** contraste, teclado, foco visible, lector de pantalla y uso sin JavaScript.
- **Rendimiento:** fotos en AVIF y WebP a la medida de cada pantalla, y estilos dentro de la página.
- **Seguridad:** ninguna contraseña en el código, segundo paso para entrar, límites de intentos y política de contenido.
- **Contacto:** WhatsApp +54 9 11 5476-1017, jennrojas.makeup@gmail.com, @jennyrojas.makeup y https://jennymakeup.com.

## En qué no es idéntico, y por qué

| Qué | Por qué |
|---|---|
| Los grises de los textos chicos son un poco más oscuros (`#6f6153` en lugar de `#8c7c6c`) | Los originales no llegaban al contraste mínimo de lectura |
| En el celular, los dos botones de la portada van en un renglón y hay menos aire | Así la foto se ve en la primera pantalla. En la original, en teléfonos chicos quedaba más abajo |
| Cada trabajo suma acercamientos, «Compartir» y trabajos parecidos | Son mejoras funcionales, con la misma estética |
| Hay páginas de Servicios, Maquillaje, Producciones, Sobre Jenny y Contacto | No existían. Usan los mismos componentes; las secciones de Inicio siguen completas |
| Los comentarios de Instagram van sin estrellas | La original informaba a Google una puntuación de 5,0 con 12 reseñas que no salía de ningún lado |
| No están el lugar de cada trabajo, ni las preguntas y respuestas sobre señas y plazos | Venían de una plantilla: nadie los confirmó |
| Las fechas de los trabajos son las de sus publicaciones en Instagram | Las de la original no coincidían |
| No está la foto en ropa interior (F08) | Necesita un permiso para esa foto puntual ([por qué](contenido/autorizaciones.md#casos-con-cuidado-aparte)) |

## Las fotos y los permisos

Mostrar las fotos originales es una **decisión del dueño del sitio**, tomada el 28/12/2026 y confirmada antes de publicar. **No es un permiso**, y el sistema no los confunde:

- Está anotada foto por foto en `contenido/fotos/catalogo.json`, en `permiso.decision`. Vale para F01 a F07 y F10. No vale para F08, F09, F11 ni F12.
- El panel las muestra como «Falta el permiso escrito» y ayuda a pedirlo.
- **Un «no» gana siempre y es definitivo**: la foto sale en el momento y su dirección da 404. Volver a «pendiente» no la revive; hace falta el permiso.
- Una foto nueva sigue la regla de siempre: sin los dos permisos no se publica.

## Lo que Jenny tiene que confirmar

Salió de la primera versión y nadie lo verificó: que ella hizo los siete trabajos y el de la portada, quién aparece en esa foto, los ocho nombres de «Confían en mí», los cuatro comentarios de Instagram, «Las Cañitas», los seis servicios y las frases sobre cómo trabaja. La lista para mandarle está en [`para-jenny.md`](para-jenny.md).

## Publicado

Aprobado y publicado el 28/12/2026 a las 22:53 (Buenos Aires), commit [`8b27988`](https://github.com/tnistal97/Jenny/commit/8b27988).

| Qué se miró | Resultado |
|---|---|
| De dónde salía el contenido | Del repositorio: no había nada cargado en el panel, así que no hubo que migrar textos |
| Copia de seguridad | Una antes de publicar, en el servidor. La de tres horas antes, también en la PC |
| `npm run verificar` | 693 comprobaciones bien, 0 mal. Un aviso esperado: el sitio no se ofrece a Google |
| Celular y computadora | El diseño aprobado en las páginas principales y las cinco categorías, sin desbordes ni fotos rotas |
| Contacto, menú, visor, formularios e ingreso al panel | Bien |
| Los otros sitios del servidor, durante la publicación | 117 pedidos a cada uno, 0 fallas |

**Para volver atrás:** `npm run volver`. La migración `0005_decision` solo suma una columna, así que la versión anterior funciona igual con ella.

**Lo que sigue:** invitar a Jenny al panel y hacer la carga inicial, como explica [`ops/README.md`](../ops/README.md#poner-en-marcha-el-panel).
