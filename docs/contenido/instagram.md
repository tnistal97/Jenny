# Instagram: qué se pudo ver y cómo completar el inventario

> Documento interno, 27/12/2026, al día con [las decisiones del debate](../debate/02-decisiones.md). El perfil pide iniciar sesión y las [reglas de Instagram para programas](https://www.instagram.com/robots.txt) prohíben recolectar datos sin su permiso escrito. Se comprobó una vez, con la red ya habilitada, y se paró ahí: tampoco se usaron visores, espejos ni descargadores. Lo que sigue sale del buscador, que muestra extractos: **ninguna publicación se abrió**. El camino autorizado es la descarga que pide Jenny (punto 3). Inventario: [`inventario-instagram.csv`](inventario-instagram.csv).

## En diez líneas

1. **El perfil es el correcto y está activo:** @jennyrojas.makeup, «Makeup | Hair & brow artist», Bs As, 44 publicaciones y 4.126 seguidores en el buscador, sin fecha de lectura.
2. **Ninguna de las cuatro publicaciones enlazadas aparece en el buscador.** Sus créditos siguen sin verificar.
3. La web se armó el 25/06/2026 y no se tocó más: **faltan por lo menos seis meses de trabajo.**
4. **Hallazgo:** Revista GENTE nombra a una «Jenny Rojas» maquilladora en dos notas de 2023. Si es ella, es su mejor credencial. Hay que preguntarle.
5. La vía para completar el inventario es la **descarga oficial en JSON**, que pide Jenny desde su teléfono.
6. El script [`importar.mjs`](../../scripts/instagram/importar.mjs) la convierte en inventario y dice qué fotos ya tenemos. No publica nada.
7. La API oficial es posible sin revisión de Meta, pero hay que renovarla cada 60 días y no da permisos. **Por ahora, no.**
8. La descarga no trae los originales de cámara, ni lo que publicaron otras cuentas, ni el consentimiento de nadie.
9. En el sitio va una **selección hecha a mano**, con archivos propios. Instagram nunca se carga en vivo. El bloque sale apagado.
10. Lo primero que hay que pedirle a Jenny son **respuestas y nombres**, no fotos (punto 4). El mensaje está listo en [`para-jenny.md`](../para-jenny.md).

## 1 · Qué se pudo ver y qué no

| Qué busqué | Qué mostró el buscador | Estado |
|---|---|---|
| [Perfil](https://www.instagram.com/jennyrojas.makeup/) | Biografía, ubicación y números de arriba | Confirmado: coincide con el brief |
| Las cuatro publicaciones enlazadas | Nada: ni texto ni foto | Sin ver |
| Publicaciones que la acrediten: «@jennyrojas.makeup», «MUA…», «makeup… hair…» | Ninguna | Sin ver. No quiere decir que no existan |
| [@carocalvagni](https://www.instagram.com/carocalvagni/reels/), [@sofifernandez](https://www.instagram.com/sofifernandez/), [@camimayan](https://www.instagram.com/camimayan/) | Existen; la segunda se presenta como modelo y creadora de Buenos Aires, y la tercera como fundadora de una marca de belleza | En parte: existe la cuenta, falta probar que sea quien está en la foto |
| [@mauromaxdebrito](https://www.instagram.com/mauromaxdebrito/) y [@celerobledo.hs](https://www.instagram.com/celerobledo.hs/) | Existen; el primero se presenta como «Pro hair artist» | En parte: igual |
| @chinadominicci | No aparece | Sin ver. Puede ser privada, haber cambiado de nombre o no estar indexada |
| TikTok | Varias «Jenny Rojas», ninguna identificable con ella | Sin ver. Preguntarle |
| Historias destacadas, reels, etiquetadas y publicaciones posteriores a junio | Nada | Sin ver |

**Homónimas que no son ella hasta que se pruebe:** una productora musical (@jennyrojas1), una instructora de baile y una [ficha de IMDb](https://www.imdb.com/name/nm8272785/) con un corto de 2016.

## 2 · Prensa: tres créditos para confirmar

| Fecha | Nota | Qué dice el extracto | Lectura |
|---|---|---|---|
| 09/07/2023 | GENTE, [Martín Fierro 2023, detrás de escena](https://www.revistagente.com/entretenimiento/martin-fierro-2023-las-fotos-del-backstage-de-julieta-poggio-y-daniela-cellis-en-su-suite-del-hilton/) | «Pelo: Mauro Max de Brito · Make up: Vero Luna · Asistente de make up: Jenny Rojas» | Sólida. El peinador es el mismo que acredita F03 |
| Julio de 2023, aprox. | GENTE, [maquillajes de la fiesta +GENTE](https://www.revistagente.com/lifestyle/maquillajes-a-puro-color-noelia-marzol-dyhzy-nanu-y-daniela-celis-compartieron-sus-secretos-en-la-fiesta-gente/) | Julieta Poggio: «El make up me lo hizo Jenny Rojas, una chica que trabaja para Vero Luna» | Sólida. «Juli Poggio» figura en la lista «Confían en mí» de la web (`ConfianEnMi.tsx:12`) |
| 09/09/2024 | Infobae, [Martín Fierro 2024](https://www.infobae.com/tendencias/2024/09/09/martin-fierro-2024-todos-los-looks-de-las-estrellas-de-la-television-en-la-alfombra-azul/) | Maquillaje de «Jennifer Rojas» | Dudosa: GENTE acredita esa noche a Vero Luna. No usar |

Si Jenny confirma que es ella, se publica **el rol exacto y el enlace**, nunca las fotos de la revista: «Asistente de maquillaje de Vero Luna, Martín Fierro 2023 (Revista GENTE)». No se convierte en «trabajó con famosas».

## 3 · Tres vías autorizadas

### a. La descarga oficial, en JSON (recomendada)

Para mandarle a Jenny. Los nombres salen de la [ayuda de Instagram](https://help.instagram.com/181231772500920/), en inglés en el buscador, y de una [guía de terceros en castellano](https://safeunfollow.com/es/blog/instagram-export-json-vs-html); en su teléfono pueden variar. No hace falta instalar ni conectar ninguna aplicación.

1. En tu perfil, menú ☰ → **Centro de cuentas**. A muchas personas ya les aparece como **[Cuenta de Meta](https://whatsnewonsocial.com/2026/10/21/meta-account-rollout/)**: es lo mismo.
2. **Tu información y permisos** → **Exportar tu información** → **Crear exportación**.
3. Elegí jennyrojas.makeup → **Siguiente** → **Exportar al dispositivo**.
4. En **Personalizar información** dejá solo tus publicaciones y reels. Sacá mensajes, contactos y todo lo demás.
5. Intervalo: **Desde el principio**. Formato: **JSON** (viene marcado HTML, y no se puede convertir después). Calidad: **Alta**.
6. **Iniciar exportación.** Avisan por mail: suele tardar horas o días, y Meta dice que hasta 30. Desde que está lista tenés **4 días** para bajarla.
7. Subí el archivo a una carpeta privada de Drive y compartila con Tomás. No mandes tu contraseña: no hace falta.

Quien reciba la carpeta la descomprime **fuera del repositorio** y corre, desde una carpeta que tenga `sharp`:

```
cd showroom && node ../scripts/instagram/importar.mjs ~/Descargas/instagram-jennyrojas --desde 2026-06-24
```

Sale un CSV con las columnas del inventario y un JSON con texto, medios, créditos leídos del texto, categoría sugerida y si la foto ya está entre las doce que tenemos. No lee mensajes ni contactos y descarta la ubicación y los datos del teléfono. **Límites:** el formato no tiene documentación oficial y el script se probó con datos inventados; la descarga no trae los enlaces (los que ya conocemos se emparejan por hora) ni las publicaciones de otras cuentas, como F03 y F05.

### b. La API oficial

| | |
|---|---|
| Permite | Leer fotos, textos, fechas y enlaces de **su propia** cuenta |
| Exige | Cuenta profesional: la API para cuentas personales [cerró el 04/12/2024](https://developers.facebook.com/blog/post/2024/09/04/update-on-instagram-basic-display-api/). Una aplicación de Meta y el permiso `instagram_business_basic`. Si solo sirve a su cuenta, [no pasa por revisión](https://developers.facebook.com/documentation/instagram-platform/app-review) |
| Cuesta mantenerla | La llave [vence a los 60 días](https://developers.facebook.com/docs/instagram-platform/reference/refresh_access_token/): si algo falla y no se renueva a tiempo, Jenny tiene que volver a autorizar. Hay que copiar los archivos a un lugar propio y seguir los cambios de versión. No encontré ninguna tarifa |
| No resuelve | Permisos, créditos, originales ni publicaciones ajenas |

**Decisión:** no ahora. Con 44 publicaciones en total, la descarga dos veces por año da lo mismo sin nada que se rompa. Se reconsidera si Jenny publica todas las semanas y pide que el panel le avise qué hay de nuevo. Aun así entraría como **borrador**, nunca directo al sitio.

### c. Los originales

Es la única vía que mejora la imagen. De las doce copias, solo F03 y F04 pasan de 1.920 px de lado. Que los mande por Drive o, en WhatsApp, **como documento**: como foto se comprimen de nuevo. Los de producciones los tiene quien fotografió, así que el pedido va junto con el permiso ([mensajes](autorizaciones.md)).

## 4 · Qué pedirle a Jenny, en orden

| # | Pedido | Por qué va ahí |
|---|---|---|
| 1 | ¿Maquillaste F01 y F11? ¿Sos vos la de F01? ¿Es tuya la mano de F09? | F01 y F11 están fuera hasta esa respuesta. La mano decide si F09 va en «Sobre Jenny» |
| 2 | ¿Quién sacó F03 y F04? | Son las únicas que sirven de portada en escritorio, y ahí no vale la vía provisoria |
| 3 | El sí de las personas de F03, F04, F05 y F10, y el de quienes las sacaron | Tienen enlace: con los dos permisos quedan cuatro trabajos publicables |
| 4 | ¿Qué peinaste vos? ¿El brushing de F06? | Hoy ninguna foto respalda «Hair», y es un tercio de su firma. La página de Peinado aparece con tres trabajos |
| 5 | La descarga en JSON | Destapa los seis meses que faltan |
| 6 | Originales de F03, F04, F10, F07 y F05, **y el resto de cada carrusel** | De una foto por trabajo a tres o cuatro, sin producir nada nuevo |
| 7 | Un retrato suyo y dos o tres fotos trabajando | No existe ninguno confirmado |
| 8 | Tres trabajos de cejas propios | El crédito de F10 dice maquillaje, y la página de Cejas también espera tres |
| 9 | ¿Sos la de las notas de GENTE? ¿Querés contarlo así? | Credencial con fuente, para contrataciones |
| 10 | Fotos y permiso de las personas de «Confían en mí» | Los nombres salen del sitio hasta tenerlo. Cinco de los ocho no tienen ninguna publicación conocida |

## 5 · Criterio para elegir

**Lo nuevo entra** si cumple todo: el rol de Jenny está claro; están los dos permisos, anotados en `permiso`; se sabe quién fotografió y quién peinó; tiene al menos 1.000 px de detalle real (1.600 para portada); no lleva texto, filtro ni marca ajena que no se pueda recortar; y **agrega algo que falta**.

**Qué falta hoy:** peinado propio, cejas propias, más de un editorial, pieles y edades variadas, pelo corto o con rulos, alguien trabajando, video. Ante dos fotos parecidas entra una. Un trabajo que se repite tres veces no suma, resta.

**Queda afuera** aunque sea linda: capturas de historias, ropa interior, menores sin permiso de una persona adulta responsable, y cualquier foto donde Jenny no pueda decir qué hizo.

## 6 · Publicaciones y reels en el sitio, sin Instagram en vivo

Un bloque chico, «Lo último», al final del Portfolio y de Sobre Jenny: de tres a seis piezas elegidas a mano. **Sale apagado** (`modulos.instagram`, en [`textos.json`](../../contenido/textos.json)) y se prende con el panel, en el segundo paso. [Conversión](../estrategia/conversion.md) no quiere un mosaico que saque gente del sitio: acá **cada pieza se abre adentro** y la única salida es un enlace de texto.

| Campo | Regla |
|---|---|
| Foto o portada | Archivo propio, con los mismos tamaños y textos alternativos que el portfolio |
| Tipo | Foto, carrusel o reel, dicho en la pieza |
| Línea | Hasta 140 caracteres, escrita por Jenny. No se copia el texto de Instagram |
| Fecha | La real. Falta hacer: que el bloque se esconda solo si la pieza más nueva tiene más de cuatro meses |
| Créditos | Los mismos del trabajo. Falta hacer: que enlace al portfolio si la pieza ya está ahí |
| Enlace | «Ver la publicación», en texto y debajo de la pieza ya abierta. Si ahí se nombra a alguien, espera la verificación |
| Permiso | Los dos, igual que en el portfolio: sin `persona` y `autor` la pieza no se muestra |

- **Reels:** portada fija y enlace. Más adelante, si el video es de Jenny, un recorte propio de hasta diez segundos, **sin sonido** (no encontré ninguna regla de Meta que permita llevar la música de Instagram a otro sitio) y que arranque cuando la persona lo toca, no solo.
- **Sin contador** de seguidoras ni de me gusta: envejece y no le dice nada a quien contrata.
- **Mantenimiento:** una vez por mes: sumar una, sacar una, probar los enlaces.
- **Por qué no incrustar publicaciones:** suman código y cookies de Meta, se rompen si alguien borra o cierra la cuenta y muestran textos que no elegimos.

## Lo que discuto

**Resuelto en el debate:** el permiso se anota por foto y la vía provisoria tiene tope y no vale para la portada (decisión 7); el ancho máximo sale del detalle real (decisión 1); «celebrity» no aparece en las propuestas ([guía](../equipo/kit-de-propuestas.md), «Verdad»). **Sigue abierto:**

1. **F09 no puede ir todavía a «Sobre Jenny».** [`textos.json`](../../contenido/textos.json) la pone ahí, en `fotoTrabajo`, y [`para-jenny.md`](../para-jenny.md) dice «si sos vos». En la foto asoman otra mano y un reflejo en el espejo: pudo haber más gente trabajando. Ese lugar va vacío hasta que conteste.
2. **F09 tampoco se mostró nunca.** Estaba en la carpeta pública, sin aparecer en ninguna página. Si el permiso de F11 se pide como si fuera nueva, el de F09 también, y sin vía provisoria.
3. **Con el pedido: traer las publicaciones nuevas no es lo más urgente.** Con los permisos y los carruseles completos de lo que ya tenemos, el portfolio mejora más que sumando diez fotos sin crédito.
4. **Con Competencia: «diez fotos alcanzan».** Son ocho, y alcanzan para una clienta. Para una productora hay **una** que parece editorial, sin crédito de fotografía ni medio confirmado. Producciones debería salir con lo que hay y decirlo con sobriedad, no disfrazar de editorial a F07.
5. **Las notas de GENTE la respaldan como asistente en 2023.** Es un buen comienzo contado con exactitud; inflado, lo desmiente cualquiera que haya estado esa noche.
