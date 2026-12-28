# Auditoría final del sitio nuevo

Hecha el 27 de diciembre de 2026, antes de publicar, por cuatro revisores que no lo construyeron. Trabajaron sobre cuatro versiones a la vez: la vista previa, el sitio como saldría publicado con cuatro fotos autorizadas, uno con treinta trabajos y el panel con su base.

| Quién revisó | Altos | Medios | Bajos | Lo primero que dijo |
|---|---:|---:|---:|---|
| Experiencia, diseño, celular y conversión | 3 | 8 | 15 | «Parece de una agencia de primer nivel. No se parece a Ana en nada» |
| Accesibilidad y uso del panel | 1 | 9 | 15 | «Muy por encima de lo habitual.» Hizo seis tareas en el panel como si fuera Jenny y completó las seis |
| SEO, velocidad, fotos y créditos | 0 | 7 | 19 | «Nada impide publicar.» Ningún nombre sin verificar y ninguna foto sin permiso al alcance |
| Seguridad y datos personales | 3 | 7 | 12 | Está aparte: [03-seguridad-y-datos.md](03-seguridad-y-datos.md) |

Varios encontraron lo mismo por separado, así que los problemas distintos son menos que la suma. Los altos y los medios están corregidos.

## Lo que más importaba

| Qué pasaba | Qué se hizo |
|---|---|
| **Desde «Lila», el primer trabajo, no se le podía escribir a Jenny.** Todo llevaba a la hoja de producción | Desde cualquier trabajo se le puede escribir, y el mensaje ya lo nombra. La hoja sigue, al lado |
| **El pedido de una producción salía sin el mail ni el teléfono,** aunque los pedía como obligatorios | Van en el mensaje. Si no hay fecha, pregunta más o menos cuándo |
| **«Acercar», en el celular, mostraba la pared** en vez de la cara, en los siete trabajos | Acerca donde se toca o, con el botón, en la cara |
| **Al publicar desaparecían las notas de cada maquillaje.** La vista previa prometía más de lo que salía, y sin panel no había cómo aprobarlas | Se aprueban en `contenido/proyectos.json`, el control previo a publicar lo avisa y ningún texto promete lo que no está |
| **La guía decía que contar un trabajo lo hacía aparecer en Google.** En los nuevos no pasaba: había un interruptor apagado que nadie nombraba | Nace prendido. Igual no se ofrece a Google hasta que haya relato |
| **Con un brief largo, la pantalla final no mostraba ni «Falta mandarlo» ni el botón** | Arranca por lo que falta hacer, y el mensaje se corta con «Ver entero» |
| **Un peinado ajeno al lado de la palabra «Peinado»,** sin aclararlo, y una frase de Sobre Jenny que afirmaba de más | La aclaración sale siempre, tal como la escribe Jenny, y la frase dice solo lo que consta |
| **Sin JavaScript no había hoja de producción** | Está, y contesta |
| **Quien usa teclado perdía de vista dónde estaba,** porque la barra fija lo tapaba | El foco queda siempre a la vista, en el sitio y en el panel |
| **En el panel:** «Atrás» se iba de la pantalla, un permiso marcado se perdía al recargar, un presupuesto a medio escribir también, y sacar una foto de un trabajo parecía bajarla del sitio | «Atrás» cierra lo que está abierto, nada se pierde y el panel dice cuándo hace falta «Retirar ya» |
| **La imagen para compartir podía volver a mostrar una marca** que se había dejado afuera de la foto | Respeta el recorte, también si la foto se retira y vuelve |
| **La letra mandaba sobre el maquillaje** en Trabajos, y Producciones pedía los datos antes de mostrar nada | La palabra se achicó y al lado va el maquillaje de cerca; Producciones muestra unos trabajos antes de la hoja |
| **La portada confundía:** una mujer que se delinea sola, al lado de «JENNY ROJAS», se leía como si fuera Jenny | Va «Lila», que además es la más nítida |

Además se sumó una herramienta que no estaba: Jenny marca la cara de cada foto con un toque y ve, ahí mismo, los recortes que va a hacer el sitio.

## Antes y después, medidos igual

Lighthouse en un celular con la red y el procesador limitados, las dos versiones en la misma máquina, una detrás de la otra. «Hoy» es la versión que está en línea; «nuevo», el sitio como saldría con cuatro fotos autorizadas.

| Página | | Puntaje | Foto principal a la vista | Peso al entrar |
|---|---|---:|---:|---:|
| Inicio | Hoy | 76 | 6,4 s | 4,2 MB |
| Inicio | Nuevo | 94 | 2,2 s | 0,5 MB |
| Portfolio | Hoy | 74 | 11,9 s | 3,9 MB |
| Portfolio | Nuevo | 94 | 2,2 s | 0,5 MB |

Repetido en Inicio, dio lo mismo con un punto y una décima de diferencia. Es una medición en laboratorio: lo que importa en serio es lo que mida Google con visitas reales, una vez publicado.

## Lo que quedó y por qué

- **Si la portada nueva se entiende.** Cualquier cara al lado de un nombre puede parecer la dueña del nombre. No se resuelve opinando: hay que mostrársela diez segundos a cinco personas. Está en [para-jenny.md](../para-jenny.md). Las otras dos candidatas ya tienen sus recortes: cambiarla es un renglón, o un toque en el panel.
- **Los estilos viajan dos veces** en cada página, unos 11 KB comprimidos. Es el costo de que el primer dibujo aparezca en menos de un segundo.

## Lo que nadie pudo probar

- **Un iPhone de verdad, Safari, el navegador de Instagram, VoiceOver y NVDA.** Acá solo hay Chromium.
- **Netlify y Neon funcionando:** que la red suelte una foto retirada, los formularios de Netlify y los avisos en el teléfono.
- **Una persona real en el panel.** Vale la pena mirar a Jenny diez minutos mientras publica su primer trabajo, sin ayudarla.
- **El validador de datos estructurados de Google.** Se compararon con sus reglas, sin pasar por la herramienta.
