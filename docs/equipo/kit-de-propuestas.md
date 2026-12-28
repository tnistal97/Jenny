# Guía para construir las cuatro propuestas

Cada propuesta es un sitio navegable completo, con su propia idea. Las cuatro usan las mismas fotos, los mismos textos y los mismos formularios: así se compara el diseño y no el contenido.

Antes de escribir código, leé en este orden:

1. `docs/equipo/brief.md` (datos y reglas comunes).
2. `docs/investigacion/03-direccion-de-arte.md`, tu dirección completa y «Para construir».
3. `docs/investigacion/direccion/<letra>/`: `lamina-1440.jpg`, `lamina-390.jpg`, `lamina.html`, `tokens.css`, `logo.svg`, `icono.svg`. **La lámina es el punto de partida, no el techo.**
4. `docs/investigacion/04-ux-ui.md`, secciones 4 y 8 (portfolio y criterios de aceptación). **Manda la lámina**: las estructuras de su sección 3 son otra idea para la misma letra y no hay que seguirlas.
5. `docs/debate/01-critica-del-auditor.md`, secciones 1 y 3: lo que ya se le criticó a tu dirección.

## Dónde se trabaja

- Solo en `showroom/src/propuestas/<letra>/` (componentes, estilos, dibujos) y `showroom/src/pages/<letra>/` (páginas).
- `showroom/src/base/` es de los cuatro: **no lo toques**. Si le falta algo o encontrás un error, contalo en tu informe con archivo y línea.
- No hagas commits, no instales paquetes, no toques otras carpetas.
- Hay un servidor de desarrollo encendido en `http://localhost:4400`. No lo reinicies ni levantes otro. Tu inicio es `http://localhost:4400/<letra>/index.html`.

## Páginas

| Archivo en `src/pages/<letra>/` | Dirección | Qué tiene |
|---|---|---|
| `index.astro` | `/<letra>/index.html` | Portada, trabajos destacados, su manera de trabajar, servicios, producciones, preguntas, contacto |
| `portfolio.astro` | `/<letra>/portfolio.html` | Los trabajos, filtros por `categorias` (discretos: son pocos trabajos), la matriz «A la misma distancia» si tu dirección la aprovecha |
| `portfolio/[slug].astro` | `/<letra>/portfolio/<slug>.html` | Una ficha por trabajo (`getStaticPaths` con `trabajos`) |
| `maquillaje.astro` | `/<letra>/maquillaje.html` | El servicio y, al final, un párrafo corto para peinado y otro para cejas, cada uno con su consulta. Esas dos no tienen página propia hasta que haya trabajos que las respalden |
| `producciones.astro` | `/<letra>/producciones.html` | Para marcas y equipos, con el pedido completo |
| `sobre-jenny.astro` | `/<letra>/sobre-jenny.html` | Quién es y cómo trabaja. **No hay una foto confirmada de Jenny**: se resuelve sin retrato |
| `contacto.astro` | `/<letra>/contacto.html` | Consulta para clientas y puerta a Producciones |
| `privacidad.astro` | `/<letra>/privacidad.html` | Texto simple |

Las direcciones salen de `rutas('<letra>')`. No escribas ninguna a mano.

## El kit (`@base/…`)

- **`contenido.ts`**: `trabajos`, `destacados`, `trabajo(slug)`, `categorias`, `matriz`, `servicios`, `paginas`, `preguntas`, `parrafos()`, `siguiente(t)`, `relacionados(t)`, `mesDe(t)`, `oficiosDe(t)`, `creditosPendientes(t)`, `vista(id, encuadre)`, `encuadres(id)`, `anchoLegible(id, encuadre)`, `puntoEn(id, encuadre, [x, y])`, `altoDeCeja(id, encuadre)`, `PALABRA`, `LUZ`, `mensajeGeneral()`, `mensajeTrabajo()`, `mensajeProduccion`, `instagram`, `rutas()`.
- **`Base.astro`**: el documento. Usalo desde un marco propio (`src/propuestas/<letra>/Marco.astro`) con tu cabecera, menú, pie y estilos.
- **`Foto.astro`**: una foto con sus tamaños. **`FotoVisor.astro`**: la misma, y se abre a pantalla completa; las de igual `serie` se recorren juntas.
- **`Consulta.astro`** y **`Pedido.astro`**: los formularios. Les das aspecto con tu CSS. Si tu idea pide otra forma (la frase de C, la barra de D, la hoja de B), escribí tu propio marcado con `data-form="consulta"` o `data-form="pedido"` **y los mismos `name`**: el comportamiento funciona igual. Las cuatro tienen que dejar completar los nueve datos del pedido.
- **Atributos**: `data-wa="mensaje"` en un enlace a Contacto (muestra el mensaje que se mandaría), `data-abre="id"` y `data-cierra` (menú en `<dialog>`, con Atrás y Escape), `data-barra` (acción fija que aparece cuando no hay ningún `[data-contacto]` a la vista: tu CSS define cómo se ve con y sin `.visible`).
- **Variables**: `--visor-fondo`, `--visor-tinta`, `--visor-tenue` para el visor; `--hoja-fondo`, `--hoja-tinta`, `--hoja-mensaje` para la hoja de demostración.
- **Tipografías** en `/tipografias/` (ver la carpeta `showroom/public/tipografias/`). Escribí vos los `@font-face`, con `font-display: swap`, y precargá solo la que se ve arriba.

## Reglas que no se negocian

**Verdad**
- **La persona de la foto no es Jenny y tiene que quedar claro en la portada**, con «Maquillaje: Jenny Rojas» junto a la foto. Si el nombre gigante rodea una cara, la gente cree que es ella.
- La portada tiene que aguantar otra foto: ninguna tiene permiso escrito todavía. Decí en tu informe cuál sería la segunda opción y probala.
- Ningún nombre ni cuenta de personas, salvo Jenny. Los créditos sin verificar se muestran por rol, sin nombre: «Peinado: de otra persona del equipo» cuando existe `aclaracion`; si no, «a confirmar». Usá `creditosPendientes(t)`.
- No se inventa nada: ni marcas, ni clientas, ni años, ni precios, ni plazos, ni cifras. No aparece «celebrity» ni «lujo».
- Los textos son los del kit. Podés elegir cuáles van y en qué orden, y escribir rótulos cortos de interfaz («Ver trabajos», «El siguiente»). No reescribas ni agregues frases en nombre de Jenny. La excepción es la pregunta de portada de D.
- En pantalla los oficios se dicen en castellano (maquillaje, peinado, cejas). «Makeup, hair & brow artist» es su firma y va tal cual.
- Un detalle se presenta como detalle del mismo trabajo, no como otra foto.

**Fotos**
- «completa» ya es el encuadre más amplio que se puede mostrar. No recortes a mano desde el original: F02 tiene una marca y un nombre a la vista, y F10 otra marca.
- Sin filtros, degradés, tintes ni retoques. Ningún texto sobre una cara.
- Cada encuadre tiene un ancho hasta el que se ve nítido (`anchoLegible`). Tope: ese ancho × 1,35. Si tu idea pide una franja más ancha, elegí otra foto (F03 y F04 dan para todo el ancho) o no la uses.
- Proporciones fijas: la altura de una foto no depende de la altura de la ventana, salvo la portada.

**Uso**
- En la primera pantalla de Inicio se leen el oficio y la ciudad, y se ven, sin bajar, una entrada a los trabajos y una forma de contacto: también a 360 × 640 y a 390 × 664. Si no entra, cede el recorte de la foto.
- Texto de 16 px o más; rótulos de 15 px como mínimo. Contraste AA. Lo que se toca mide 44 px o más.
- Todo funciona con teclado y con el foco a la vista. El menú y los filtros funcionan sin JavaScript (los filtros pueden ser anclas o secciones).
- `prefers-reduced-motion` se respeta. Una sola idea de movimiento, bien hecha. Nada aparece recién al desplazarse: si el movimiento falla, el contenido está igual.
- Sin tarjetas con borde y sombra, sin íconos decorativos, sin degradés, sin esquinas redondeadas por costumbre, sin rótulos en mayúsculas espaciadas encima de cada título, sin numerar secciones, sin flechitas en cada enlace.

## Cómo se revisa

```bash
cd /home/user/Jenny/showroom && node scripts/mirar.mjs --letra a --pantallas escritorio,iphone
```

Mide desbordes, títulos, fotos ampliadas de más, letra chica, zonas táctiles, primera pantalla, créditos y accesibilidad (axe), y deja capturas de cada página. Opciones: `--paginas inicio,portfolio`, `--pantallas escritorio,notebook,tableta,iphone,android,ancha`.

Que la herramienta dé «Sin problemas» es el piso. **Mirá cada captura** (con Read) y preguntate si una directora de casting creería que la hizo un estudio. Revisá las cinco pantallas, y al final también 1920.

Corré la herramienta con pocas páginas por vez: son cuatro agentes en la misma máquina.

## Qué entregar

La propuesta terminada y un informe corto: la idea en una línea, qué cambiaste respecto de la lámina y por qué, qué te parece lo mejor, qué te parece flojo, qué necesita de Jenny para funcionar y qué falla del kit. Sin adornos.
