# 06 · Portfolio

> **Informe de la primera ronda.** Se conserva como lo entregó cada especialista. Lo que cambió después está en [`docs/debate/02-decisiones.md`](../debate/02-decisiones.md).

> Documento interno, 27/12/2026. Especialista en portfolio, para que decida la coordinación. Los datos están en [`proyectos.json`](../../contenido/proyectos.json); acá está el porqué. **[M]**: medido en esta sesión. Nadie se identificó por la cara.

## En diez líneas

1. **Un filtro no puede mezclar tres preguntas.** Para qué se hizo (*tipo*), qué hizo Jenny (*oficio*) y qué mirar (*rasgo*) van por separado. Mezclarlos presentó como «Hair» un peinado ajeno.
2. **Categorías visibles hoy: Ojos y cejas (5), Piel (3) y Labios (4).** Se ven en la foto y pasan la regla de tres aunque F01 y F11 no salgan.
3. **Beauty, Eventos, Editorial, Marcas y Novias quedan listas y apagadas.** Se encienden con tres trabajos publicados; mientras tanto, el tipo es una etiqueta.
4. **El oficio no se elige: sale de los créditos.** Hoy da Maquillaje 7, Peinado 0, Cejas 0.
5. **La idea más fuerte es la matriz «A la misma distancia»:** ojos, piel y labios de cinco trabajos, a la misma escala, en una pantalla. Es lo que ve una marca en veinte segundos.
6. **Un trabajo con una sola foto da una página corta y completa:** recortes de la misma toma, notas de lo que se ve y créditos. Entre 97 y 164 palabras.
7. **Jenny decide el orden, los destacados y el círculo de la cara.** El tamaño no lo decide nadie: sale del orden.
8. **La galería se compone sola.** 22.000 conjuntos de 5 a 80 trabajos: ninguna tapa por encima de su detalle real [M].
9. **Lo que más mejora el portfolio son más tomas de los trabajos que ya están,** no más trabajos.
10. **Publicaría siete, no nueve.** F01 y F11 no tienen un solo crédito escrito.

## 1. Taxonomía

| | Tipo | Oficio | Rasgo |
|---|---|---|---|
| Pregunta | ¿Para qué se hizo? | ¿Qué hizo Jenny? | ¿Qué miro primero? |
| De dónde sale | Lo dice Jenny, con respaldo | **Solo de los créditos** | De la foto |
| Por trabajo | Uno | Uno o más | Uno o dos |
| Para qué sirve | Etiqueta; categoría cuando junta tres | Decide en qué página de servicio puede entrar | Categorías de hoy, matriz y notas |
| Con lo que hay | Beauty 6 · Eventos 2 · Editorial 1 | Maquillaje 7 · Peinado 0 · Cejas 0 | Ojos y cejas 5 · Piel 3 · Labios 4 |

**De dónde viene el error.** La web actual tiene una sola lista: Beauty, Editorial, Social, Hair y Brows (`src/lib/content.ts:115-119`). F04 cayó en «Hair» (`:125`) y además ilustra el servicio de peinado (`:77`), aunque su propio crédito dice que peinó @celerobledo.hs (`:132`). Tres de esas cinco categorías anuncian «1 trabajos» (`PortfolioExperience.tsx:184`).

**Por qué el rasgo**

| Candidato | Reparto | ¿Se ve en la foto? | ¿A quién le sirve? | Veredicto |
|---|---|---|---|---|
| Tipo | 6 / 2 / 1 | No, hay que preguntar | A producciones | Etiqueta hasta juntar tres |
| Oficio | 7 / 0 / 0 | No, lo dice un crédito | A clientas | Página de servicio, no filtro |
| Natural / Marcado ([UX](04-ux-ui.md)) | 5 / 4 | Según quién mire | A clientas | Solo si lo marca Jenny al cargar |
| **Rasgo** | **5 / 3 / 4** | **Sí** | **A los dos** | **Categorías de hoy** |

**Qué se publica y qué espera**

| Categoría | Hoy | Se enciende con |
|---|---|---|
| Ojos y cejas · Piel · Labios | **Visibles** | — |
| Beauty | Apagada: con seis de nueve no separa nada | La primera de las otras que junte tres |
| Eventos | Apagada, 2 trabajos | Uno más, y la ocasión de F01 y F05 confirmada |
| Editorial | Apagada, 1 | Dos más. En cada uno, quién fotografió y el medio, o «serie propia» |
| Marcas | Apagada, 0 | Tres, con quién lo encargó confirmado |
| Novias | Apagada, 0 | Que Jenny confirme que las hace, y tres. F01 podría ser la primera |

- **Con menos de tres no aparece ni se nombra.** «Editorial» con una sola foto le dice a una productora lo contrario de lo que queremos. Esa foto igual va primera, con su etiqueta.
- **`social` se muestra como «Eventos».** Para una marca, «social» son las redes.
- **«Cejas» está dentro de un rasgo, no como oficio.** Mostrar una ceja prueba que se ve bien; no prueba que Jenny haga diseño o laminado.

## 2. El modelo de un trabajo

| Campo | Para publicar | Público | Quién lo carga |
|---|---|---|---|
| Título de dos a cuatro palabras, sin nombres; frase de 140 letras; descripción | Título y frase | Sí | Jenny; el primer borrador, nosotros |
| Rasgos y tipo | Sí | Sí | Jenny |
| Ocasión, medio o marca | Si el tipo lo pide | Confirmado | Jenny |
| Fotos, portada, círculo de la cara | Una o más | Sí | Jenny |
| Tapas, detalles y celdas de la matriz | — | Sí | **El sistema**; Jenny los corre |
| Notas por rasgo, con su punto y su tono | — | Sí | Nosotros; Jenny corrige |
| **Relato:** qué le pidieron y cómo lo resolvió | — | Si existe | Solo Jenny |
| Créditos: rol, nombre, cuenta, verificado | Maquillaje, peinado y fotografía **contestados** | Verificados y con permiso para nombrar | Jenny |
| Fecha y enlace de Instagram | — | Mes y año; el enlace, verificado | Salen de la publicación |
| Relacionados, con motivo | — | Sí | El sistema; se pueden cambiar |
| Permisos por foto, «no publicar antes de», pendientes, respaldo | Permisos | **Nunca** | Jenny |

**Estados.** *Borrador:* falta algo y el panel dice qué. *Listo:* lo calcula el sistema y espera a Jenny; nunca se publica solo. *Publicado.* *Archivado:* no se ve y su dirección avisa que ya no está. Si una foto pierde el permiso, sale en el momento; si era la única, el trabajo vuelve a borrador.

**Permisos.** Dos por foto, como propone [Panel](08-panel-y-seguridad.md): el de quien aparece y el de quien la sacó. El [artículo 53 del Código Civil y Comercial](https://leyfacil.com.ar/codigo-civil-y-comercial/articulo-53/) pide consentimiento para reproducir la imagen de una persona y la [Ley 11.723](https://www.wipo.int/wipolex/es/text/124717) protege la obra de quien fotografía (leído en el buscador; lo confirma un abogado). **Un recorte hereda permisos y créditos:** dos ojos también son la imagen de alguien.

**Cómo evita atribuciones falsas**

| Lo que pasó | Lo que lo impide |
|---|---|
| Un peinado ajeno presentado como de Jenny (F04) | El oficio sale de los créditos: sin «Peinado: Jenny», no entra en Peinado |
| Nadie preguntó quién peinó los otros siete | «¿Quién peinó? ¿Quién fotografió?» se contestan siempre: yo, otra persona o **no sé**. «No sé» no frena el trabajo; frena mostrar ese oficio |
| La misma sesión guardada con dos nombres (F06 y F09) | La persona es un crédito, no una carpeta. Cada foto tiene una huella y vive en un solo trabajo |
| Ocho nombres en «Confían en mí» (`ConfianEnMi.tsx:7-16`) | No hay listas de nombres: un nombre existe solo como crédito verificado de un trabajo |
| Marcas a la vista en la ropa (F02) y en un estuche (F10) | Tres casos distintos: se ve (privado), prestó algo (crédito), encargó el trabajo (tipo Marcas) |
| «2025» en trabajos de 2026 (`content.ts:129`) | La fecha sale de la publicación. Sin publicación, no hay fecha |

Si peinó otra persona, se dice aunque falte el nombre: «El peinado es de otra persona del equipo».

**Qué le falta a la base** (`projectSchema`, en `src/domain/contenido.ts` de la rama `base/sitio`): rasgos, relato, «no publicar antes de» y el motivo de cada relacionado. En la foto, un número al lado del foco: el ancho de la cara. Y al generador de fotos, las tapas: son dos líneas, en el anexo.

## 3. La página de un trabajo

1. **La foto, entera y limpia.** Título y, debajo, la frase descriptiva de SEO. Nada encima.
2. **Una línea de datos, solo los que se saben:** «Maquillaje · Interior, luz de frente · Abril de 2026».
3. **De cerca:** hasta tres recortes, rotulados «Recortes de la misma foto».
4. **Lo que se ve:** de tres a cinco notas, cada una con su tono medido.
5. **El relato de Jenny,** si existe. Es lo único que la foto no puede decir.
6. **Créditos** por rol, y la aclaración.
7. **Una acción** (consultar o pedir presupuesto, según el trabajo), «Ver la publicación» y hasta tres relacionados.

**Con una foto,** la página es corta y está bien que lo sea. El largo lo decide la cara, no el archivo:

| Ancho de la cara en el archivo [M] | Fotos | Página |
|---|---|---|
| 300 px o más | F10 490 · F03 442 · F04 369 · F09 353 · F02 317 | Completa, con tres recortes |
| Menos de 300 px | F11 231 · F01 y F05 230 · F06 164 · F07 151 | Breve, con uno o dos recortes chicos |

**Con una serie,** como F09 y F06, abre la foto más fuerte. Cada una de las siguientes suma otra distancia, otra luz u otro momento; si no, sale. Ocho como máximo.

**Contra el relleno:** si una frase se puede mudar a otro trabajo sin que nadie lo note, se borra. No van «desafío y solución», «inspiración» ni productos que Jenny no cargó.

**Lo que enseñó la prueba [M]:** puestos sobre la cara, los números de las notas tapan justo lo que señalan. Van afuera, con una línea; en celular, cada nota va junto a su recorte.

## 4. La galería

**Cada trabajo tiene dos tapas: parada (4:5) y acostada (3:2).** Así hay ritmo aunque solo dos de las diez fotos sean horizontales. Salen de un gesto: Jenny apoya un círculo sobre la cara y el sistema recorta para que ocupe un 30 % del ancho en la parada y un 20 % en la acostada. Con las diez fotos, incluida la de compartir, dio treinta tapas: 23 sirvieron sin tocar, 5 dejaban ver una marca o una leyenda y 2 cortaban el reflejo de F07 [M]. Esas se corren con el dedo. Del mismo círculo salieron bien 14 de las 15 celdas de la matriz.

**El compás.** Una vuelta son ocho trabajos: uno solo · chica y grande · tres · grande y chica. La siguiente va al revés. Las reglas, en orden de importancia:

1. Nada se muestra por encima de su detalle real (`mostrarHasta` del [catálogo](../../contenido/fotos/catalogo.json), con un 30 % de tolerancia).
2. La cara mide 48 px o más en pantalla. Es un umbral a ojo: con menos no se distingue la línea del ojo. F05, por oscura, no baja de 300 px de ancho.
3. Se sigue el compás.
4. No hay dos filas iguales seguidas.

| | Los nueve, en el orden propuesto [M] | Largo |
|---|---|---|
| Escritorio, 1280 px | F03 y F10 · F09 y F04 · F05, F02 y F07 · F01 y F11 | 2.220 px |
| Celular, 358 px | F03 · F10 y F09 · F04 · F05 · F02 · F07 · F01 · F11 | 2.781 px |

En 22.000 conjuntos al azar no hubo una tapa ampliada ni una cara demasiado chica, y se repitió la fila anterior en 41 de 281.942 casos. El orden del código es el de Jenny: teclado y lector de pantalla recorren lo mismo que se ve. No hace falta JavaScript, porque las filas se calculan al publicar.

| Decide Jenny | Decide el sistema |
|---|---|
| El orden: arrastrar, o «Antes» y «Después» | Filas, tamaños y separación |
| Destacado: hasta seis, para Inicio | Qué tapa usa en cada lugar |
| Portada y círculo de la cara | Recortes, formatos y pesos |
| Publicar y archivar | Cuándo se enciende una categoría y qué se relaciona |

Si un archivo no da, el panel lo dice: «Esta foto mide 946 px y va a ir chica. Para que crezca, subí la original».

**Con 80 trabajos,** la primera página es una selección de 24 (tres vueltas) y el resto sigue en páginas reales, como propone UX. A partir de ahí, para que uno entre en la primera, otro tiene que salir.

## 5. Visor, relacionados y compartir

El comportamiento del visor ya está resuelto en UX. Desde el portfolio agrego:

- **Fondo gris neutro,** ni negro ni blanco. Las condiciones para juzgar fotos ([ISO 3664, según X-Rite](https://www.XRitePhoto.com/documents/literature/en/StandardViewingNTK_EN.pdf)) piden un entorno gris neutro; al lado del negro, la piel se ve más clara de lo que es (esto último, de conocimiento general).
- **Acercar hasta los píxeles reales, nunca más.** Epígrafe y crédito siempre a la vista. No bloquear el clic derecho: molesta y no protege.
- **Relacionados con motivo:** «También terracota en el ojo». Nunca «También te puede gustar».
- **Compartir:** una imagen por trabajo, sin texto encima, y una dirección que se entiende antes de abrirla: `…/sombra-lila-metalizada/`. F06, F07, F10 y F11 no llegan a 1.200 px y se exportan a su medida.

## 6. Una marca con veinte segundos

| Segundo | Qué ve | Qué contesta |
|---|---|---|
| 0 a 3 | «Lila metalizado», grande; nombre, oficio y ciudad | ¿Tiene nivel? |
| 3 a 9 | La matriz: quince recortes en una pantalla | ¿Es una foto con suerte o le sale siempre? ¿Cómo trabaja la piel? |
| 9 a 15 | Primer plano (F10), manos (F09), piel de día (F04), noche (F05), sonrisa (F02) | ¿Hizo algo como lo mío? |
| 15 a 20 | «Maquillaje: Jenny Rojas. El peinado es de otra persona del equipo» y el pedido con fecha y lugar | ¿Qué hizo ella? ¿Cómo la pido? |

Ese es el orden de `proyectos.json`: seis razones distintas para contratarla. **Falta lo que una productora pregunta primero:** quién fotografió F03 y para qué fue.

## 7. Tres ideas

1. **«A la misma distancia», la matriz. Es mi recomendada.** Una fila compara un rasgo y una columna arma un trabajo (en celular, al revés). Cada celda abre su trabajo; el nombre de cada rasgo, su categoría. *Costo:* está cargada; 15 recortes, 114 KB en escritorio y 125 en celular, sin JavaScript; entra entera en 1366×768 y le falta un tercio de la última fila en 390×664 [M]. Sumar un trabajo es el mismo círculo de la cara. *Límite:* celdas de hasta 220 px; F09 queda blanda, con 161 px de detalle real en piel y labios, hasta que llegue el original.
2. **La ficha de tonos.** Un *face chart* al revés: no planea el maquillaje sobre un dibujo, lo lee en la foto terminada, y cada nota lleva su color medido. *Costo:* 41 notas y 28 tonos ya cargados; Jenny tiene que aprobarlas una por una. *Límite:* es el color de la foto, no del producto. *Antecedente:* Bobbi Brown publica [un mapa fijo de un look](https://bobbibrown.substack.com/p/map-it-out); en una búsqueda corta no encontré una maquilladora que lo haga en su portfolio.
3. **«Llevate tres».** Quien mira marca hasta tres trabajos y la consulta sale con ellos como referencia; a una producción le queda un enlace para reenviar. *Costo:* la única que pide JavaScript y tocar los formularios. Para después de lanzar.

**Descartadas:** antes y después deslizable (exige la misma toma y vende «arreglo»), mosaico tipo feed y video de fondo.

## 8. Lo que le toca a Jenny

1. ¿Quién peinó F01, F02, F05, F06 con F09, F07, F10 y F11? Un sí en F06 ya le da con qué abrir Peinado.
2. ¿Quién fotografió F03 y para qué fue?
3. ¿Maquillaste F01 y F11? ¿La mano de F09 es tuya?
4. **Tres tomas más de estas mismas sesiones** (entera, media y de cerca) y los originales, empezando por los de menos cara: F07, F06, F05, F01 y F11.
5. Dos frases por trabajo: qué te pidieron y cómo lo resolviste.

## Lo que discuto

1. **Con el pedido: «categorías» no puede ser Beauty, Hair, Brows y Editorial en una misma fila.** Es la lista que ya falló. Los tres oficios se dicen en la firma y en Servicios; el portfolio se ordena por lo que se ve.
2. **Con UX: «Natural» y «Marcado» son una opinión.** F01 lleva línea negra, terracota en el pliegue y labio con contorno, y quedó en «Natural». Si dos personas no clasifican igual nueve fotos, con ochenta es un sorteo.
3. **Con la agenda, punto 2: no hay que esperar para tener filtro.** Tres categorías pasan la regla hoy.
4. **Con la agenda, punto 1: ninguna franja de ojos a todo el ancho, tampoco F03 y F04.** El catálogo les da 520 y 310 px. La matriz conserva ese gesto en un tamaño que las fotos aguantan.
5. **Con el brief: F04 no es la que mejor aguanta recortes.** Tiene 12 megapíxeles y 369 px de cara; F10, con 2,8, tiene 490. Se mide la cara, no el archivo.
6. **Con el brief: diez fotos para las propuestas, sí; para el sitio, siete trabajos.** F11 además es la más floja y muestra una esquina reconocible. Ocho buenas y una regular se leen como una regular.
7. **Con mi encargo: «tamaño» no es una decisión de Jenny.** Es diseño disfrazado de interruptor: en un mes, todas serían grandes.
8. **SEO tenía razón con las direcciones.** Cambié las tres que describían la ropa: `rubor-alto-y-linea-corta`, `labio-durazno-y-terracota` y `sombra-terracota-y-labio-rosa`.
9. **Contra mí.** Las agencias ordenan por destino, como muestra [Competencia](02-competencia.md): quien busque «Editorial» y no lo encuentre puede creer que no hay, y la etiqueta lo compensa a medias. La matriz puede leerse como un catálogo de partes: hay que mostrársela a cinco personas y preguntar qué vieron. Y las 41 notas las escribí mirando fotos, sin Jenny: son hipótesis hasta que ella las lea.

## Anexo: código probado

Las tapas, en `scripts/fotos/variantes.mjs`: leer también `fotos: ficha` de `proyectos.json` y, en `vistasDe()`, después de `const id`:

```js
for (const [forma, r] of Object.entries(ficha[id]?.tapas ?? {})) vistas.push({ id: `tapa-${forma}`, nombre: `Tapa ${forma}`, alt: ficha[id].alt, ...enPixeles(r, foto) });
```

Las filas de la galería. Recibe, por trabajo, el ancho máximo de cada tapa y el mínimo de la vertical (`ancho_min`), en píxeles de pantalla.

```js
const R = { V: 4 / 5, H: 3 / 2 };
export const PERFILES = {
  escritorio: { ancho: 1280, sep: 20, ciclo: ['H', 'VH', 'VVV', 'HV', 'VH', 'VVV', 'HV', 'H'], formas: ['VVV', 'VH', 'HV', 'HH', 'H'] },
  celular: { ancho: 358, sep: 8, ciclo: ['V', 'VV', 'H', 'H', 'V', 'VV'], formas: ['V', 'H', 'VV'] },
};
export function componer(trabajos, { ancho, sep, ciclo, formas }) { // trabajos: [{ v, h, min }], en el orden de Jenny
  const memo = new Map();
  const seguir = (i, f, previa) => {
    if (i === trabajos.length) return { costo: 0, filas: [] };
    const clave = `${i}|${f % ciclo.length}|${previa}`, meta = ciclo[f % ciclo.length];
    if (memo.has(clave)) return memo.get(clave);
    let mejor = null;
    for (const forma of formas) {
      if (i + forma.length > trabajos.length) continue;
      const alto = (ancho - sep * (forma.length - 1)) / [...forma].reduce((s, c) => s + R[c], 0);
      let costo = forma === meta ? 0 : 1 + Math.abs(forma.length - meta.length); // 3. el compás
      if (forma === previa) costo += 4; // 4. no repetir la fila anterior
      [...forma].forEach((c, j) => {
        const t = trabajos[i + j], w = R[c] * alto, tope = c === 'V' ? t.v : t.h;
        if (w > tope) costo += 50 * (w / tope); // 1. nada por encima de su detalle real
        if (c === 'V' && w < t.min) costo += 20; // 2. la cara se tiene que ver
      });
      const resto = seguir(i + forma.length, f + 1, forma);
      if (resto && (!mejor || costo + resto.costo < mejor.costo)) mejor = { costo: costo + resto.costo, filas: [{ forma, alto }, ...resto.filas] };
    }
    memo.set(clave, mejor);
    return mejor;
  };
  return seguir(0, 0, '').filas;
}
```
