# Lo que falta que conteste Jenny

Sin estas respuestas el sitio nuevo no se publica: la compilación de producción se corta sola. Todo lo demás está listo para funcionar apenas lleguen.

## 1. El mensaje para mandarle hoy

> Jenny, estamos rehaciendo tu web y me faltan seis cosas que solo sabés vos:
>
> 1. ¿Cuál es el WhatsApp para consultas de trabajo? El que figura hoy en la web es falso, así que no te está llegando nada. Si podés, que sea una línea aparte de la personal.
> 2. Te mando diez fotos. De cada una decime: ¿la maquillaste vos?, ¿quién peinó?, ¿quién sacó la foto?
> 3. En la del pincel sobre los labios, ¿la mano es tuya?
> 4. ¿Hacés peinados y diseño de cejas como servicio, o solo como parte del maquillaje? ¿Atendés en un lugar tuyo o vas a domicilio? ¿En qué zona?
> 5. ¿Qué trabajos querés tomar? Eventos, producciones de fotos, marcas, contenido para redes, novias: decime cuáles sí y cuáles no.
> 6. Mandame un audio de dos minutos contando qué hacés primero cuando maquillás y por qué. De ahí sale tu página, con tus palabras.
>
> Y si tenés los originales de esas fotos en el celular o te los pueden pasar, mejor: las que hay son de Instagram y pierden detalle.

## 2. Foto por foto

Cada foto necesita **dos permisos por escrito**: el de la persona que aparece y el de quien la sacó. Los mensajes para pedirlos están en `docs/contenido/autorizaciones.md`.

| Foto | Qué se ve | Qué falta saber | Lugar en el sitio |
|---|---|---|---|
| **F03** Lila metalizado | Estudio gris, abrigo negro | Quién la sacó. Para qué fue. Si hay más tomas | Producciones, y segunda opción de portada |
| **F04** Piel satinada | Ventanal, musculosa negra | Quién la sacó. Si se puede mostrar la casa | Maquillaje |
| **F10** Cejas hacia arriba | Se delinea el labio | Quién la sacó. Si el trabajo de cejas fue tuyo | **Portada**: es la que más urge |
| **F09 y F06** Coral a medio pintar | Buzo marrón, pincel | Si la mano es tuya. Quién hizo el brushing | Sobre Jenny, si sos vos |
| **F05** Labio cacao, de noche | Balcón, lentejuelas | Quién la sacó, quién peinó | Portfolio |
| **F02** Rosa ladrillo | Sonrisa, saco gris | Quién la sacó, quién peinó | Portfolio |
| **F07** Línea corta y rubor alto | Trench y espejo | Quién la sacó, si la cola es tuya | Portfolio |
| **F01** Traje blanco y ramo | Exterior de día | **Si la maquillaste vos, y si sos vos la de la foto** | Fuera hasta saberlo |
| **F11** Saco de raya fina | Balcón con vista | **Si la maquillaste vos** | Fuera hasta saberlo |
| **F08** Encaje negro | Ropa interior | No se usa. Hoy está publicada: hay que bajarla | No va |

## 3. Datos del negocio

| Dato | Para qué | Sin eso |
|---|---|---|
| Email de trabajo | Las productoras y agencias contratan por mail | No se muestra |
| Barrio y modalidad | Google, Servicios y el Perfil de Negocio | Dice solo «Buenos Aires» |
| Si el lugar tiene cartel y horario, y si quiere publicar la dirección | Google la muestra en el mapa solo con esas dos cosas | Aparece como profesional, sin dirección |
| En cuánto tiempo contesta | Las confirmaciones | No se promete nada |
| Si factura, y con qué categoría | Una marca lo pide antes de confirmar | Se pregunta por mensaje |
| Precios o «desde», si los quiere mostrar | Menos consultas que no avanzan | «Depende de lo que necesites» |
| TikTok u otras redes | Botones de seguir | Solo Instagram |
| Si trabaja en inglés | Una página para producciones de afuera | No se hace |
| **Leer las notas de cada maquillaje** (ojos, piel, labios). Las escribimos mirando las fotos: están en la vista previa, en cada trabajo | La ficha de cada trabajo | Sale con la foto y el título, sin las notas ni los colores |
| Testimonios **con permiso** de quien los escribió | Página de Inicio | No aparecen: los comentarios de Instagram no son reseñas |
| Autorización de los nombres que hoy figuran en «Confían en mí» | Mostrar con quién trabajó | Salen del sitio |

## 4. Lo que decide Tomás con ella

- **Dominio.** La recomendación es `jennyrojas.com.ar`, y registrar el mismo día `jennyrojas.makeup`, que es letra por letra su usuario de Instagram y hoy lo puede tomar cualquiera. No pudimos comprobar si están libres. Conviene que los registre Jenny, a su nombre.
- **Quién mantiene el sitio.** El panel necesita a alguien que aplique las actualizaciones de seguridad. Sin nombre, el sitio sale sin panel.
- **Ana y Jenny compiten** por las mismas búsquedas en Buenos Aires. Conviene contárselo a las dos y repartir zonas y servicios antes de prender cualquier anuncio.
- **La portada, frente a cinco personas.** Mostrarla diez segundos y preguntar «¿quién es Jenny?» y «¿es para vos?». Si alguien señala a la modelo, se cambia la foto. Si a una clienta le parece que no es para ella, se baja el volumen antes de publicar.

## 5. Dónde se anota cada respuesta

Mientras el sitio funcione sin panel: el WhatsApp, el mail y la zona, en `contenido/textos.json`, dentro de «ajustes»; los permisos, en `contenido/fotos/catalogo.json`, en el «permiso» de cada foto (`persona`, `autor` y `constancia`, con quién dijo que sí, por dónde y cuándo). Con el panel prendido, todo se carga desde el celular.
