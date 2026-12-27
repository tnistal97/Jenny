# 03 · Dirección de arte

> **Informe de la primera ronda.** Se conserva como lo entregó cada especialista. Lo que cambió después está en [`docs/debate/02-decisiones.md`](../debate/02-decisiones.md).

Cuatro sistemas visuales para la web de Jenny Rojas. 27/12/2026.

## Resumen

1. Cada dirección nace de una idea que se puede dibujar, no de un estilo: **A** alinea las fotos por las cejas, **B** convierte el crédito en titular, **C** hace que el pincel de una foto firme su nombre, **D** ordena todo por la luz.
2. Las cuatro salen de cosas de Jenny: es *brow artist*, sus dos nombres tienen cinco letras y una jota cada uno, trabaja en equipo, y sus fotos tienen luces muy distintas.
3. **Recomiendo A.** Es la que mejor muestra el trabajo con las fotos que hay hoy.
4. **C es la más memorable** y la elegiría si Jenny confirma que la mano de F09 es suya, o se saca una foto nueva maquillando.
5. **No haría B como sitio completo**: vive de créditos, y hoy ninguno está verificado. Sí usaría su hoja de producción.
6. **D es la que más facilita consultar** y la más simple de mantener (es mi juicio, no una medición). Su barra de consulta debería ir en la que gane.
7. Todos los pares de texto cumplen AA: el más justo mide 4,9:1. Ninguna letra baja de 15 px. Pesan entre 35 y 95 KB de tipografía.
8. Las fotos solo se recortan: sin filtro, retoque ni degradé, y sin texto sobre una cara. C traza encima líneas finas.
9. Hay que validar con Jenny seis cosas antes de construir (al final).
10. El límite no es el diseño, son los archivos: ninguna foto es original de cámara.

![Las ocho primeras pantallas: A arriba a la izquierda, B arriba a la derecha, C abajo a la izquierda, D abajo a la derecha](direccion/portadas.jpg)

| | A · La línea de cejas | B · El crédito es el titular | C · El pincel firma | D · Luz en escalones |
|---|---|---|---|---|
| Pedido de Tomás | Editorial Beauty | Celebrity & Fashion Artist | Personal Brand Signature | Luxury Beauty Experience |
| Página | Gris de estudio | Negro de noche | Verde de espejo | Cambia con la luz de cada foto |
| Letra | Serif condensada, minúsculas | Gótica altísima, mayúsculas | Humanista fina, con itálica | Ancha y muy fina |
| Orden | Una línea horizontal | Filas de alto parejo | Líneas que salen de la cara | Franjas verticales |
| Foto | Colgada por la mirada | Del alto de la palabra | Anotada | Una por pantalla |
| Menú | Una línea sobre la foto | El bloque de créditos del afiche | Lista vertical | Cabecera y barra de consulta |
| Movimiento | Una ceja se levanta | Ninguno: corte directo | El pincel escribe | La luz se abre |
| Dato extra por foto | Altura de la ceja | Una palabra | Hasta cinco notas con su punto | Una luz de cinco |
| Tipografía | 82 KB, 2 archivos | 45 KB, 2 archivos | 95 KB, 2 archivos | 35 KB, 3 archivos |
| Láminas | [1440](direccion/a/lamina-1440.jpg) · [390](direccion/a/lamina-390.jpg) | [1440](direccion/b/lamina-1440.jpg) · [390](direccion/b/lamina-390.jpg) | [1440](direccion/c/lamina-1440.jpg) · [390](direccion/c/lamina-390.jpg) | [1440](direccion/d/lamina-1440.jpg) · [390](direccion/d/lamina-390.jpg) |

En cada carpeta (`direccion/a` a `d`) hay `tokens.css`, `lamina.html`, `logo.svg` e `icono.svg`. Los logotipos son contornos propios: no dependen de la tipografía.

---

## A · La línea de cejas

**Idea.** En cualquier portfolio las fotos se alinean por el borde; acá se alinean por las cejas.

**Por qué es de Jenny.** Firma como *makeup, hair & brow artist*: las cejas están en su nombre profesional. «jenny rojas» en minúsculas no tiene ninguna letra alta: es una banda pareja con dos jotas, y una cara tiene dos cejas. Son cinco letras y cinco letras: la cara entra en el medio. Además, en encuadernación la *ceja* es [el borde de la tapa que sobresale del libro](https://incual.educacion.gob.es/documents/20195/1873855/ARG421_3+-+A_GL_Documento+publicado/473902dd-3f11-4edd-bc4b-7e7981426885): de ahí las franjas de mirada que anuncian el trabajo siguiente.

**Firma.** Noto Serif Display condensada, peso 340. Los puntos de las dos jotas se reemplazan por dos trazos de ceja enfrentados, con la cabeza cortada al sesgo y la cola en punta. Debajo de 220 px de ancho va `logo-chico.svg` (peso 480 y ceja más gruesa). Ícono: una jota con su ceja; se lee a 16 px.

| Color | Valor | Uso | Contraste medido |
|---|---|---|---|
| Papel de estudio | `#b8bdc6` | Fondo. Continúa el gris de F03 (`#a9aeb7` a `#bac4cb`) | Tinta 9,8 · tinta media 6,7 |
| Lila de sombra | `#b6b1bf` | Solo servicio y consulta. Es el tono claro del párpado de F03 | Tinta 8,8 · tinta media 6,0 |
| Tinta / tinta media | `#14131a` / `#33323d` | Texto, logotipo y botón / texto secundario | Botón 16,6 |
| Campo | `#d2ced9` | Formularios | Tinta 11,9 · ejemplo 5,7 |

El texto sobre la portada va en el fondo liso del estudio, nunca en la cara. Medido píxel a píxel, el 2 % más difícil da 7,0:1.

| Letra | 390 px | 1440 px |
|---|---|---|
| Título de proyecto · Noto Serif Display 340 | 68 | 151 |
| Título de sección | 48 | 95 |
| Nombre de obra | 28 | 34 |
| Bajada / texto / nota · Schibsted Grotesk 400 y 500 | 19 / 17 / 15 | 22 / 17 / 15 |

**Grilla.** Doce columnas; márgenes de 20 y 60 px; calles de 8 y 18 entre fotos. La línea de cejas corre a 136 y 220 px del borde superior de cada fila, dibujada solo en los huecos.

**Portfolio.** Cada foto guarda la altura de sus cejas de 0 a 1 (F10 = 0,259). El margen superior sale de una cuenta: línea − alto × ceja. Primeros planos, cuerpos enteros y horizontales conviven en la misma fila con los bordes desparejos y las miradas a la misma altura. En el celular la fila se desliza y los ojos no se mueven de lugar. Los trabajos siguientes se anuncian con franjas de mirada cada vez más finas (288, 208 y 142 px).

**Títulos y créditos.** Siempre debajo de la foto, sobre papel. En la ficha: franja a todo el ancho, título grande, foto completa, dos detalles y tabla de créditos con filetes.

**Controles.** Enlace: subrayado que se afina como el final de un delineado. Activo: una ceja *encima* de la palabra, nunca debajo. Botón: bloque de tinta recto. Campos llenos con línea inferior de 2 px. Menú en celular: índice de secciones en cuerpo 48 px sobre papel. Barra fija de 58 px con «Consultar por WhatsApp» y «Trabajos».

**Movimiento.** Al pasar por el nombre se levanta *una sola* ceja: 7,5 px, 180 ms, curva `(.2,.7,.1,1)`. Es el único chiste del sitio. Las franjas crecen a 1,7 veces su alto en 520 ms. Con movimiento reducido, las dos cosas suceden sin transición.

**Qué la distingue.** Es la única clara y fría, en minúsculas y con los bordes desparejos a propósito.

**Qué puede salir mal.**
- La portada necesita una foto con fondo liso y la cara centrada. Hoy sirve solo F03, sin crédito de fotografía. Sin ella, el nombre va arriba, como en el celular.
- Si nadie carga bien la altura de la ceja, el efecto parece un error. El panel tiene que dejar tocar la foto para marcarla.
- La franja de F10 se muestra ampliada 1,36 veces a 1440 px. Se nota en pantallas de alta densidad.
- Una serif de mucho contraste se acerca al cliché de revista. La salvan el ancho condensado, la minúscula y las cejas; con mayúsculas se pierde.

---

## B · El crédito es el titular

**Idea.** El sitio es un afiche de cine: cada trabajo se presenta por quién hizo qué.

**Por qué es de Jenny.** La web actual mostraba como suyo un peinado ajeno: esta dirección hace de la atribución correcta su estética. «Rojas» va en rojo, y ese rojo ya está en sus fotos: es el semáforo de F05 (`#ec1011`) y el de F11 (`#f45762`); el del sitio queda entre los dos. Dos nombres de cinco letras arman un bloque parejo.

**Firma.** «JENNY / ROJAS» en Six Caps, dos líneas justificadas al mismo ancho; en una línea para cabecera y celular. Ícono: JR en rojo sobre negro.

| Color | Valor | Uso | Contraste medido |
|---|---|---|---|
| Noche | `#020202` | Fondo. Es el negro exacto del borde de F05: la foto se funde con la página | |
| Luz | `#f1efe9` | Palabras, texto y botón | 18,0 |
| Gris | `#a3a19a` | Roles y lo que falta | 8,0 |
| Rojo | `#ff4630` | **Solo** el renglón de Jenny en cada equipo | 6,1 |
| Hoja | `#efede6` | Hoja de producción | Tinta 16,8 · gris 6,6 |

| Letra | 390 px | 1440 px |
|---|---|---|
| Palabra · Six Caps, del alto de la foto | 234 a 261 | 521 |
| Crédito | 48 | 104 |
| Menú | 44 | 76 |
| Bajada / texto / nexo · Special Gothic 400 y 500 | 19 / 17 / 15 | 23 / 17 / 15 |

**Grilla.** Filas de alto fijo (216 y 440 px) justificadas al ancho, con márgenes de 14 y 34 y calles de 6 y 12. La ficha tiene un eje vertical: rol a la izquierda, nombre a la derecha, como en los títulos finales.

**Portfolio.** Foto y palabra miden lo mismo de alto: el cuerpo es el alto de la fila dividido por 0,844. Verticales, horizontales y detalles entran en la misma fila sin deformarse; las fotos ceden ancho y la palabra no. En el celular, una palabra larga ocupa su propia fila de borde a borde.

**Títulos y créditos.** El título completo y los créditos van en una línea debajo de cada fila. El [bloque de créditos](https://studiobinder.com/blog/movie-poster-credits-template) al pie del afiche es el menú, con palabras altas y nexos chicos («mirá los», «para marcas y equipos»).

**Controles.** Enlaces y botones invierten sus colores en seco. El formulario es una hoja de producción real: fecha, citación, locación, personas, looks y equipo. Quien consulta para sí tiene su enlace al lado. Barra en celular: una sola acción, «Pedir fecha por WhatsApp».

**Movimiento.** Corte directo, 0 ms. Nada se desliza ni se funde: las fotos cambian como en montaje. El movimiento reducido no cambia nada.

**Qué la distingue.** Es la única oscura, la única en mayúsculas y la única donde las palabras pesan tanto como las fotos.

**Qué puede salir mal.**
- Sin créditos confirmados queda un afiche que dice «falta el crédito». En el sitio esos renglones se ocultan y la idea se vacía.
- Six Caps no se lee debajo de 40 px. Es solo para palabras sueltas.
- Las tildes sobresalen 0,27 del cuerpo: la separación entre filas las tiene que contemplar.
- Una clienta que busca cejas puede sentir que no es para ella.

---

## C · El pincel firma

**Idea.** El pincel de la foto sigue de largo, sale del cuadro y se vuelve la jota de su nombre.

**Por qué es de Jenny.** F09 es la única foto donde se ve a alguien maquillando. El mango tiene 8,8° de inclinación y 10,8 px de grosor a 900 px de ancho; la jota de Ysabeau Italic a 190 px mide 11,4. La línea sigue sin quiebre porque ajusté la inclinación de todo el nombre a la del pincel. Ninguna otra maquilladora puede usar ese dibujo.

**Firma.** «Jenny Rojas» en Ysabeau Italic 300, con el asta de la jota tan larga como haga falta. En la cabecera de las páginas internas cuelga del borde superior de la ventana. Ícono: la jota entrando por arriba.

| Color | Valor | Uso | Contraste medido |
|---|---|---|---|
| Verde de espejo | `#d5dece` | Fondo. Aclara el tinte del espejo de F07 y el halo de F06 y F09. Es opuesto al rubor: la piel se ve más viva | Tinta 13,1 · tinta media 7,6 |
| Espejo hondo | `#c3d0bd` | Consulta | Tinta 11,3 · tinta media 6,6 |
| Tinta / tinta media | `#15170f` / `#3b4133` | Firma, texto y líneas / texto secundario | |
| Labio | `#bf4a41` | Solo el botón principal. Es el de F09 (`#c95d58`), oscurecido para que el texto blanco se lea | Blanco 4,9 |

| Letra (una familia: Ysabeau) | 390 px | 1440 px |
|---|---|---|
| Título de ficha · 300 | 49 | 90 |
| Nombre de obra · 300 | 30 | 42 |
| Frase de consulta · 300 | 32 | 52 |
| Nota · itálica 400 | 20 | 22 |
| Texto 430 / dato | 20 / 17 | 20 / 17 |

El texto va a 20 px porque Ysabeau tiene el ojo chico: equivale a unos 17 px de una sans común.

**Grilla.** Márgenes de 18 y 44 px. No hay columnas de fotos: cada una entra desde un costado y deja lugar para su línea.

**Portfolio.** El título se escribe a la altura de lo que hay que mirar. Una línea sale del punto (un ojo, un mechón, un labio), cruza el borde y termina subrayando el nombre. Al lado va una muestra del color, medida en ese punto de la foto. En el celular la línea dobla por el costado y baja hasta el título.

**Títulos y créditos.** La ficha es una *face chart* sobre la foto real, con hasta cinco notas en los márgenes. **Línea llena: lo hizo Jenny. Línea cortada: lo hizo otra persona.** En F04 el pelo sale con línea cortada y el nombre de quien lo peinó.

**Controles.** Enlaces subrayados con la misma línea de 1,5 px. La consulta es una frase para completar, que es literalmente el mensaje que llega por WhatsApp. Menú: lista vertical. Barra en celular: «Escribime por WhatsApp» en rojo labio y «Trabajos» en tinta.

**Movimiento.** Al cargar, el asta baja desde el pincel en 700 ms con curva `(.45,.05,.2,1)` y después aparece el resto del nombre. Una sola vez, solo con `transform` y `opacity`. Con movimiento reducido el nombre ya está escrito.

**Qué la distingue.** Es la única con líneas, la única que explica lo que se ve y la única que habla en primera persona.

**Qué puede salir mal.**
- **Si la mano de F09 no es de Jenny, la portada no va.**
- F09 tiene 1917 × 1440 px y mucha compresión. En un monitor grande de alta densidad se va a ver blanda.
- Cada foto pide de dos a cinco notas con su posición. Es la que más trabajo le da a Jenny en el panel.
- Las tres líneas de «Brows» muestran el [medido clásico de cejas](https://www.druni.es/blog/diseno-cejas-visagismo/) y en F03 coinciden, pero no sé si Jenny trabaja así.
- Demasiadas líneas convierten una cara en un esquema. Cinco es el máximo.

---

## D · Luz en escalones

**Idea.** El glow es luz: cada foto la suelta hacia la página en tres franjas planas que se apagan.

**Por qué es de Jenny.** Su estilo, según su web y sus fotos, es la piel luminosa, y esas fotos cubren cinco luces reales: ventana, sol, flash, espejo y noche. La primera pregunta del sitio es la que haría ella: «¿Con qué luz te van a ver?». Con color plano alcanza: los cuadrados de Josef Albers [parecen emitir luz propia](https://kemperartmuseum.wustl.edu/research/artwork-essays/albers-josef-homage-to-the-square-aurora-1951-55) sin un solo degradé.

**Firma.** «Jenny Rojas» en Fahkwang, con un peso por letra: de 600 en las puntas a 200 en el centro, como si la luz pegara en el medio. Ícono: una jota y cuatro franjas.

| Luz | Campo del texto | Escalones, de la foto hacia afuera | Contraste medido |
|---|---|---|---|
| Ventana | `#a9bdc9` | `#e6eef2` · `#cddae1` · `#b9cad4` | Tinta 9,4 |
| Sol | `#f1da85` | `#fdf9e9` · `#f9efc6` · `#f5e4a3` | Tinta 13,1 |
| Flash | `#d3d5d9` | `#ffffff` · `#f0f1f2` · `#e1e2e5` | Tinta 12,4 |
| Espejo | `#3f3d2b` | `#aba46f` · `#77724c` · `#545138` | Claro 10,3 |
| Noche | `#020202` | `#22304c` (uno solo) | Claro 19,5 |

Los colores interpretan cada luz; no son muestras de la foto. Tinta `#0e161b`, claro `#f6f8f8`. El par más justo del sistema es la tinta sobre el gris de la ficha: 6,8.

| Letra (una familia: Fahkwang) | 390 px | 1440 px |
|---|---|---|
| Nombre de la luz · 200 | 53 | 111 |
| Titular · 200 | 44 | 80 |
| Pregunta del formulario · 200 | 30 | 49 |
| Bajada / texto / etiqueta · 400 y 500 | 17 / 17 / 15 | 20 / 17 / 15 |

**Grilla.** Franjas verticales de 17, 34 y 63 px en celular y de 36, 72 y 133 en escritorio. Márgenes de 20 y 56. No hay ni una línea en todo el sistema: se separa por escalones.

**Portfolio.** Una foto por pantalla, ordenadas de la mañana a la noche. La luz define el color y la cantidad de franjas: el flash sale para los dos lados, la noche tiene una sola. Los formatos distintos se resuelven con el ancho de la foto (37 a 50 %), pegada a un borde, salvo el flash, que va al centro.

**Títulos y créditos.** El texto vive en el campo liso y nunca cruza un escalón.

**Controles.** El botón suelta sus propias franjas a la derecha y al pasar se alargan. La barra de consulta toma la lógica de reserva de un hotel, sin prometer una reserva: fecha, lugar, ocasión, consultar. Abajo de todo se abre en cuatro columnas. En celular queda «¿Qué día es?» y «Consultar», y el menú abre las secciones apiladas como escalones, de la más clara a la tinta.

**Movimiento.** Las franjas se abren un 35 % en 900 ms con curva `(.3,0,.1,1)`. Con movimiento reducido cambian sin transición.

**Qué la distingue.** Es la única que cambia de color y la única que empieza con una pregunta.

**Qué puede salir mal.**
- Si alguien agrega luces o colores a mano, se vuelve un arcoíris. Son cinco y el panel no debe ofrecer más.
- Fahkwang 200 no se usa debajo de 30 px.
- Una foto por pantalla cansa con más de doce trabajos: el portfolio completo necesita una vista compacta.
- Es la menos editorial. A una directora de casting le va a parecer una marca antes que un portfolio.

---

## Para construir

| Dirección | Qué guarda cada foto además de título, créditos y estado de autorización |
|---|---|
| A | `ceja` (0 a 1) y el recorte de la franja |
| B | `palabra` (hasta ocho letras) |
| C | Hasta cinco notas: punto, lado, texto, tono y quién lo hizo |
| D | `luz` (una de cinco) y lado hacia el que sale |

- Tipografías: todas en `@fontsource`, licencia OFL. En A recorté Noto Serif Display a ancho 62,5 y pesos 300 a 500 con `fonttools`: de 94 a 37 KB.
- Las láminas muestran nombres sin verificar: son material interno y no van al showroom público.
- Las láminas no usan JavaScript. Están resueltas a 390 y 1440 px; a 360, 1024 y 1920 no desbordan. **A 360 × 640 la barra de contacto queda debajo del primer pantallazo en las cuatro:** en el sitio tiene que ceder el recorte de la foto.
- Para capturarlas hay que pedir movimiento reducido; si no, la firma de C aparece a medio escribir.
- F08 no se usa. F10 muestra un estuche de marca, F02 un logo en la ropa y F06 y F09 una frase en el buzo: al ampliar, el recorte los deja afuera siempre que se puede.

**A validar con Jenny:** 1) de quién es la mano de F09; 2) si mide las cejas con tres puntos; 3) las frases en primera persona, sobre todo «Un maquillaje de día no se arma igual que uno de noche»; 4) las notas de F04; 5) qué hizo ella en cada foto; 6) si acepta ver su apellido en rojo.

## Lo que discuto

**Gana A, con dos préstamos.** De D tomaría la barra con la fecha: pide un dato en vez de ofrecer un botón. De B, la hoja de producción, solo en la página para marcas y equipos. El resto no se mezcla: una A con franjas de luz y líneas anotadas sería una plantilla.

**C me haría cambiar de opinión.** Como marca es superior a A: nadie olvida un pincel que firma. Pero depende de una sola foto comprimida y de una respuesta que no tenemos. Con media mañana de fotos de Jenny trabajando, votaría C.

**No haría B como sitio.** Es la más llamativa y la que más promete de lo que no podemos probar: cuatro publicaciones con créditos sin verificar y una sola foto de estudio. Tampoco usaría la palabra *celebrity* en público.

**Del pedido, me parece un error:**

- **Filtrar por makeup, hair y brows con diez fotos.** Según dos de los cuatro créditos escritos, el pelo lo hizo otra persona. Hoy «Hair» no tiene ni un trabajo confirmado. Un filtro se publica cuando tiene tres.
- **Construir cuatro sitios completos para elegir uno.** Se elige con tres pantallas por dirección: inicio, portfolio y ficha. Las otras cuatro páginas se hacen una vez, en la ganadora.
- **Pedir nivel de agencia sin pedir los archivos.** Antes de seguir diseñando, le pediría a Jenny los originales de estas diez fotos. Es gratis y mejora más que cualquier decisión mía.
- **Escribir «piel real» al lado de algunas fotos.** A simple vista, F06 y F09 parecen suavizadas por un filtro del teléfono. No lo puedo probar, pero la frase invita a mirarlo.

**Descarté dos pistas del encargo.** La hoja de contacto: con una foto por trabajo habría que fingir una sesión repitiendo recortes. Y la *comp card*: presenta a la modelo, no a quien la maquilla. Tampoco usé letra manuscrita: mientras no sea la de Jenny, es una firma falsa.
