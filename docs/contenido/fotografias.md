# Fichas de las doce fotografías

> Documento interno, 27/12/2026. Los datos que consume el sitio están en [`catalogo.json`](../../contenido/fotos/catalogo.json); acá está el porqué. Los nombres salen de créditos escritos en la web actual, sin verificar. Nadie se identificó por la cara.

## En diez líneas

1. **Diez fotos utilizables, de nueve sesiones** (F06 y F09 son la misma; el catálogo lo marca en `sesion`). F08 y F12 no se usan.
2. **Solo F03 y F04 aguantan pantalla completa en escritorio.** F01 y F10 llegan a unos 1.000 px; F07, a 540.
3. Los primeros planos de ojos, piel y labios son chicos: rinden entre 210 y 520 px. No sirven como franja a todo el ancho.
4. **Ninguna foto respalda peinado.** F03 y F04 lo acreditan a otras personas; en las demás no hay crédito.
5. **Cejas:** se lucen en F10 y F03, pero el crédito escrito dice «maquillaje».
6. **No hay retrato de Jenny.** F01 se usó como si lo fuera y nadie lo confirmó.
7. Cuatro tienen enlace a la publicación. Ninguna tiene crédito de fotografía ni permiso escrito.
8. **F08 tiene que salir del sitio publicado ya**, sin esperar el rediseño.
9. En F09 asoma otra mano en el borde izquierdo y se adivina a alguien en el espejo: no se sabe quiénes estaban.
10. Todas son copias bajadas de Instagram. Los originales que más cambian el resultado: F03, F04, F10, F07 y F05.

## Cómo leer las medidas

- **Detalle real:** se achicaron la cara y el pelo y se volvieron a agrandar. Mientras la diferencia no pasó el 0,8 % del contraste, esos píxeles no aportaban nada. F09 mide 1.917 px y tiene la información de una de 1.070.
- **Exportar hasta** (`anchoMaximo`): píxeles de archivo; más que eso es peso sin detalle. **Mostrar hasta** (`mostrarHasta`): píxeles CSS, detalle real ÷ 1,3. Es exigente: pensado para que no se note en una pantalla de alta densidad. Hasta un 30 % más se ve como una foto común.
- **Foco:** va directo en `object-position`. Probado en 16:9, 3:2, 1:1, 4:5, 3:4 y 9:16: ninguna cabeza queda cortada de forma torpe.
- Las doce son JPEG sin perfil de color, con el color submuestreado. F01 y F05 vienen con calidad 72; F12, con 61; el resto, con 94.

- **Estado:** «publicada antes» no es un permiso. Dice que Tomás la puso en la web actual, y que falta la constancia de la persona y de quien fotografió.

| Foto | Tamaño | Detalle real | Exportar hasta | Mostrar hasta | Foco (x, y) | Categoría | Mejor uso | Estado |
|---|---|---|---|---|---|---|---|---|
| F01 | 1440×1791 | 92 % | 1440 px | 1020 px | 51 %, 28 % | beauty | Proyecto, cuando se sepa quién es | publicada antes |
| F02 | 1440×1920 | 78 % | 1200 px | 860 px | 49 %, 12 % | beauty | Portada en celular, tarjeta, servicio de maquillaje | publicada antes |
| F03 | 2730×1820 | 100 % | 2730 px | 2100 px | 51 %, 34 % | editorial | Portada, producciones, imagen para compartir | publicada antes |
| F04 | 3072×4096 | 85 % | 2600 px | 2010 px | 51 %, 27 % | beauty | Portada, servicio de maquillaje | publicada antes |
| F05 | 1440×1920 | 83 % | 1200 px | 920 px | 47 %, 6 % | social | Proyecto de noche, sobre fondo negro | publicada antes |
| F06 | 1080×1441 | 97 % | 1080 px | 810 px | 47 %, 44 % | beauty | Proyecto; peinado si Jenny lo confirma | publicada antes |
| F07 | 1080×1440 | 65 % | 800 px | 540 px | 42 %, 33 % | beauty | Proyecto, en tamaño medio | publicada antes |
| F08 | 1440×1800 | 84 % | — | — | 51 %, 20 % | — | **No usar** | no usar |
| F09 | 1917×1440 | 56 % | 1200 px | 830 px | 50 %, 20 % | proceso | Cómo trabaja | en la carpeta pública, sin mostrarse |
| F10 | 1440×1920 | 92 % | 1440 px | 1020 px | 48 %, 28 % | beauty y cejas | Proyecto y detalle de cejas | publicada antes |
| F11 | 946×1261 | 97 % | 946 px | 710 px | 50 %, 20 % | beauty | Reserva | no está en la web: permiso antes de usarla |
| F12 | 640×640 | 96 % | — | — | 54 %, 66 % | — | **No usar** (respaldo) | no usar |

## Contradicciones para resolver con Jenny

| Foto | Una fuente dice | Otra dice | Mientras tanto |
|---|---|---|---|
| F01 | Es Jenny: portada y «Sobre Jenny» (`content.ts:32` y `:60`) | Nadie lo confirmó. El texto alternativo describe a alguien «trabajando con sus brochas», que no se ve (`About.tsx:29`) | Sin nombre y fuera de «Sobre Jenny» |
| F04 | Es peinado: categoría Hair e ilustra ese servicio (`content.ts:77` y `:125`) | El peinado es de @celerobledo.hs (`:132`) | Se muestra como maquillaje |
| F05 | China Dominicci, con enlace (`:174`) | El repositorio la guardaba como `flor-sosa/flor-1.jpg` | Vale el enlace; sin nombre hasta abrirlo |
| F06 y F09 | Son la misma sesión: misma ropa, collar y lugar | Una estaba como `caro-2.jpg` y la otra como `flor-2.jpg` | Un solo proyecto, sin nombre |
| F02, F03, F06, F07, F08 | Archivos `caro-1` a `caro-5` | F03 está acreditada a otra persona y las demás a nadie | Ignorar los nombres de archivo |
| F10 | Categoría Brows (`:153`) | El crédito solo dice makeup (`:160`) | Maquillaje, con detalle de cejas |
| F03, F04, F05, F10 | «2025» (`:129`, `:143`, `:157`, `:171`) | Se publicaron entre el 18/04 y el 23/06 de 2026 | Usar la fecha real o ninguna |

## Fichas

«Respaldo débil» quiere decir que lo afirma la web actual, sin enlace. Lo que falta preguntar está completo en `preguntar`, dentro del catálogo.

### F01 · Traje blanco y ramo
- **Calidad.** La luz de sol pareja deja ver bien la sombra cálida y las cejas. La compresión casi no se nota.
- **Texto alternativo.** «Mujer de traje blanco sin mangas con un ramo de flores blancas; lleva ondas oscuras, sombra cálida, cejas definidas y labios nude»
- **Se puede afirmar.** Nada todavía: no tiene ningún crédito. No decir «novia» por el ramo.
- **Uso.** `horizontal` deja aire a la izquierda para un título; `retrato` para tarjetas. No va en «Sobre Jenny».
- **Falta preguntar.** ¿Sos vos? ¿Maquillaje y peinado de quién? ¿Qué ocasión era?

### F02 · Blazer gris
- **Calidad.** Color y luz muy buenos. El teléfono ya suavizó la piel; no agrandar.
- **Texto alternativo.** «Mujer que sonríe con blazer gris y pelo largo oscuro con ondas; lleva piel luminosa, cejas peinadas y labios rosados con brillo»
- **Se puede afirmar.** Maquillaje, con respaldo débil. Peinado, no.
- **Uso.** Es la más cercana de todas. Usar los recortes: la foto entera muestra el logo de una marca de ropa y un nombre escrito en el collar.
- **Falta preguntar.** ¿Quién es? ¿El peinado es tuyo? ¿Hay enlace?

### F03 · Sombra lila
- **Calidad.** Cámara de estudio, foco en los ojos, grano fino natural. Sombras apenas frías, propias de la toma: no corregir.
- **Texto alternativo.** «Mujer de pelo negro ondulado y abrigo negro, con sombra lila metalizada, cejas peinadas hacia arriba y labios delineados, sobre fondo gris claro»
- **Se puede afirmar.** Maquillaje, con enlace. Peinado no: es de @mauromaxdebrito.
- **Uso.** Primera opción de portada con `panoramica` o `vertical`. `ojos` es el mejor detalle del material, hasta 520 px.
- **Falta preguntar.** ¿Quién fotografió? ¿Para qué producción era? Sin ese crédito no va a portada.

### F04 · Piel y ventanal
- **Calidad.** Teléfono de 12 megapíxeles, luz natural. De muy cerca la reducción de ruido deja la piel algo pintada. Hay un reflejo de luz en el vidrio.
- **Texto alternativo.** «Mujer de pelo largo castaño y musculosa negra junto a un ventanal; lleva piel luminosa en tonos naturales, delineado fino y labios rosados»
- **Se puede afirmar.** Maquillaje, con enlace. Peinado no: es de @celerobledo.hs.
- **Uso.** Portada `horizontal`: la cortina de la izquierda recibe texto. `piel` y `ojos` para el servicio de maquillaje.
- **Falta preguntar.** ¿Está de acuerdo la retratada? ¿Se puede mostrar la casa?

### F05 · Noche y lentejuelas
- **Calidad.** La cara promedia 28 % de luz y el detalle fino se perdió. Sobre negro funciona; sobre blanco se empasta.
- **Texto alternativo.** «Mujer de pelo rubio con ondas y vestido negro de encaje y lentejuelas, de noche en un balcón de hierro; lleva sombra clara y labios marrón rosado»
- **Se puede afirmar.** Maquillaje, con enlace. Peinado, no.
- **Uso.** Proyecto de noche con `horizontal` o `retrato`. No aclararla nosotros: pedir el original.
- **Falta preguntar.** ¿De quién es la foto? ¿El peinado es tuyo?

### F06 · Brushing cobrizo
- **Calidad.** Nítida para su tamaño, con flash directo. El brillo del pelo es lo mejor.
- **Texto alternativo.** «Mujer de buzo marrón que se toca el pelo cobrizo con las puntas hacia afuera; lleva rubor suave y labios coral, frente a un espejo iluminado»
- **Se puede afirmar.** Maquillaje, con respaldo débil. Peinado, solo si Jenny lo confirma.
- **Uso.** `cuadrado` deja afuera la frase del buzo. `pelo` resolvería el servicio de peinado.
- **Falta preguntar.** ¿El brushing es tuyo? ¿El espacio es tu estudio?

### F07 · Trench y espejo
- **Calidad.** La mejor composición, con foco blando y sombra dura de flash.
- **Texto alternativo.** «Mujer de trench beige y cola tirante con un mechón suelto; un espejo de borde curvo refleja su perfil»
- **Se puede afirmar.** Maquillaje, con respaldo débil. Peinado, no.
- **Uso.** Entera o con `doble`, en tamaño medio. No ampliar la cara.
- **Falta preguntar.** ¿Quién es? ¿Hay un original más nítido?

### F08 · Encaje negro
- **Calidad.** Textura artificial, como de ampliación automática. Está espejada: la etiqueta se lee al revés.
- **Texto alternativo.** «Mujer de pelo largo castaño con sombra oscura difuminada y labios rosados, frente a un espejo iluminado»
- **Se puede afirmar.** Nada: no se publica.
- **Uso.** Ninguno, tampoco en propuestas ni recortada.
- **Falta preguntar.** Solo si Jenny quiere recuperarla: permiso escrito de la retratada para esta foto puntual.

### F09 · Pincel y labios
- **Calidad.** Archivo ampliado y blando, con flash. Se rota 90° a la derecha.
- **Texto alternativo.** «Una mano con un pincel fino pinta los labios de una mujer de pelo castaño y buzo marrón que mira a cámara»
- **Se puede afirmar.** Nada todavía. No decir que la mano es de Jenny.
- **Uso.** Sección «Cómo trabajo» con `proceso` o `manos`, que además no muestra los ojos de la retratada.
- **Falta preguntar.** ¿La mano es tuya? ¿Quién sacó la foto?

### F10 · Labial y espejo
- **Calidad.** Detalle excelente en cejas, pestañas y piel; contraste marcado del teléfono.
- **Texto alternativo.** «Mujer de pelo oscuro con ondas y pinzas que se delinea los labios frente a un espejo de mano; lleva delineado negro, cejas peinadas y rubor intenso»
- **Se puede afirmar.** Maquillaje, con enlace. Cejas, solo como parte del maquillaje. Los labios se los pinta la retratada.
- **Uso.** `ojos-cejas` y `retrato`. No la foto entera: se ve el estuche de una marca y, [según el buscador](https://www.instagram.com/camimayan/), la persona acreditada fundó otra.
- **Falta preguntar.** ¿Está de acuerdo? ¿El diseño de cejas es tuyo?

### F11 · Sastre y balcón
- **Calidad.** Luz de día suave y buena piel, en un archivo chico.
- **Texto alternativo.** «Mujer con saco oscuro a rayas y cola baja con un mechón al costado, en un balcón frente a un parque; lleva cejas definidas y labios rosados»
- **Se puede afirmar.** Nada todavía: no tiene ningún crédito.
- **Uso.** Reserva. Fue portada diez minutos el 25/06/2026: hoy sería contenido nuevo y pide confirmación previa.
- **Falta preguntar.** ¿Es tuyo? ¿La esquina que se ve delata tu dirección?

### F12 · Recorte de F01
- **Calidad.** Lo mismo que F01, a 640 px y más comprimido.
- **Texto alternativo.** «Mujer de ondas oscuras y traje blanco frente a una pared de cemento»
- **Se puede afirmar.** Nada.
- **Uso.** Ninguno: queda como respaldo.

## Recortes

Coordenadas en píxeles sobre la foto ya derecha; cada uno se generó y se miró. «Mostrar» es el ancho máximo en píxeles CSS.

| Foto | Recorte | x, y | Ancho × alto | Mostrar | Qué es |
|---|---|---|---|---|---|
| F01 | `horizontal` | 0, 240 | 1440×960 | 1020 | Horizontal con aire a la izquierda |
| F01 | `retrato` | 470, 250 | 720×900 | 510 | Retrato |
| F01 | `cara` | 545, 290 | 460×575 | 330 | Cara |
| F01 | `ondas` | 860, 640 | 340×510 | 240 | Ondas. **Usar solo si Jenny confirma que el peinado es suyo** |
| F02 | `retrato` | 390, 90 | 624×780 | 370 | Retrato sin marcas a la vista |
| F02 | `cara` | 430, 215 | 560×560 | 340 | Cara |
| F02 | `sonrisa` | 530, 482 | 390×290 | 230 | Labios y mejillas |
| F03 | `panoramica` | 0, 110 | 2730×1170 | 2100 | Panorámica para portada |
| F03 | `compartir` | 247, 100 | 2236×1171 | 1720 | Imagen para compartir |
| F03 | `vertical` | 780, 90 | 1230×1640 | 950 | Vertical para celular |
| F03 | `retrato` | 940, 130 | 920×1150 | 710 | Retrato |
| F03 | `cara` | 1070, 390 | 650×650 | 500 | Cara |
| F03 | `ojos` | 1060, 505 | 670×270 | 520 | Ojos y cejas |
| F03 | `labios` | 1235, 834 | 330×220 | 250 | Labios |
| F04 | `horizontal` | 0, 640 | 3072×2048 | 2010 | Horizontal para portada |
| F04 | `compartir` | 0, 690 | 3072×1608 | 2010 | Imagen para compartir |
| F04 | `retrato` | 1000, 780 | 1080×1350 | 710 | Retrato |
| F04 | `cara` | 1230, 825 | 660×825 | 430 | Cara |
| F04 | `ojos` | 1320, 1090 | 480×240 | 310 | Ojos y cejas |
| F04 | `piel` | 1330, 1262 | 430×358 | 280 | Piel y labios |
| F04 | `pelo` | 620, 1420 | 740×1110 | 480 | Largo del pelo. **Usar solo con el crédito de peinado a @celerobledo.hs** |
| F05 | `horizontal` | 0, 40 | 1290×860 | 820 | Horizontal con fondo negro |
| F05 | `retrato` | 420, 60 | 640×800 | 410 | Retrato |
| F05 | `cara` | 485, 85 | 440×440 | 280 | Cara |
| F06 | `cuadrado` | 130, 400 | 800×800 | 600 | Cuadrado sin la frase del buzo |
| F06 | `retrato` | 200, 425 | 640×800 | 480 | Retrato |
| F06 | `cara` | 330, 440 | 400×460 | 300 | Cara |
| F06 | `pelo` | 240, 870 | 540×360 | 400 | Puntas del brushing. **Usar solo si Jenny confirma que el peinado es suyo** |
| F07 | `doble` | 200, 320 | 810×540 | 400 | Figura y reflejo |
| F07 | `retrato` | 230, 320 | 420×525 | 210 | Retrato |
| F09 | `horizontal` | 60, 0 | 1800×1200 | 780 | Horizontal sin la mano del borde |
| F09 | `proceso` | 590, 0 | 880×1100 | 380 | Proceso, vertical |
| F09 | `manos` | 560, 506 | 680×680 | 290 | Manos trabajando |
| F09 | `labios-pincel` | 770, 506 | 480×320 | 210 | Labios y pincel |
| F10 | `retrato` | 130, 110 | 880×1100 | 620 | Retrato sin el estuche |
| F10 | `cara` | 345, 330 | 690×690 | 490 | Cara |
| F10 | `ojos-cejas` | 430, 430 | 500×220 | 350 | Ojos y cejas |
| F10 | `labios-lapiz` | 575, 738 | 350×262 | 250 | Labios y lápiz |
| F11 | `cuadrado` | 120, 130 | 720×720 | 540 | Cuadrado |
| F11 | `retrato` | 190, 130 | 540×675 | 400 | Retrato |
| F11 | `cara` | 290, 160 | 360×440 | 270 | Cara |
