// Achica una foto en el celular, sin aplicarle nada más. Se usa solo cuando pasa lo que el servidor acepta: si
// no, se sube entera y de ahí salen los acercamientos.
const LADO = 4096;

/** Nulo si este navegador no la puede abrir. */
export async function achicar(archivo: Blob, maximo: number): Promise<Blob | null> {
  try {
    const foto = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO / Math.max(foto.width, foto.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(foto.width * escala);
    lienzo.height = Math.round(foto.height * escala);
    const pincel = lienzo.getContext('2d');
    if (!pincel) return null;
    pincel.imageSmoothingQuality = 'high';
    pincel.drawImage(foto, 0, 0, lienzo.width, lienzo.height);
    foto.close();
    let salida: Blob | null = null;
    for (const calidad of [0.92, 0.84]) {
      salida = await new Promise<Blob | null>((listo) => { lienzo.toBlob(listo, 'image/jpeg', calidad); });
      if (salida && salida.size <= maximo) break;
    }
    // Safari tarda en soltar la memoria de un lienzo grande si no se lo vacía.
    lienzo.width = lienzo.height = 0;
    return salida && salida.size <= maximo ? salida : null;
  } catch {
    return null;
  }
}
