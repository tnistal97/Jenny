// De la foto que sube Jenny a lo que ve una visita: derecha, en sRGB, sin metadatos (tampoco la
// ubicación), en varios tamaños. No toca el almacenamiento ni la base, y nunca aplica filtros.
import 'server-only';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { fail, ok, type Result } from '@/domain/resultado';

// El servidor tiene un procesador y la memoria justa: un hilo y nada guardado entre pedidos.
sharp.concurrency(1);
sharp.cache(false);

/** El panel manda la foto en partes de este tamaño como máximo: con mala señal, se repite una parte y no la foto entera. */
export const MAX_PART_BYTES = 3 * 1024 * 1024;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_PIXELS = 50_000_000;
/** Lado mayor de la foto base. Conserva los 12 MP de un iPhone: de ahí salen los acercamientos de ojos y piel. */
export const MASTER_SIDE = 4096;
export const WIDTHS = [480, 800, 1200, 1800] as const;
/** Por debajo de este ancho la foto se acepta, pero se avisa que se va a ver blanda. */
const RECOMMENDED_WIDTH = 1200;

// AVIF 60 y WebP 84 conservan la textura de la piel y los difuminados; más bajo, los aplana o los marca.
// 4:4:4: el submuestreo de color ensucia el borde de los labios y las sombras saturadas.
const AVIF = { quality: 60, effort: 3, chromaSubsampling: '4:4:4' } as const;
const WEBP = { quality: 84, effort: 4, smartSubsample: true } as const;

export type Crop = { x: number; y: number; width: number; height: number };

/** El tipo sale de los primeros bytes: el nombre y lo que declara el navegador pueden mentir. */
export function detectType(data: Uint8Array): 'jpeg' | 'png' | 'webp' | 'heic' | null {
  if (data.length < 12) return null;
  const b = Buffer.from(data.buffer, data.byteOffset, 12);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (b.toString('latin1', 4, 8) === 'ftyp' && /^(hei[cxms]|hev[cmsx]|mif1|msf1)$/.test(b.toString('latin1', 8, 12))) return 'heic';
  return null;
}

export interface Master { data: Buffer; width: number; height: number; hash: string; notice: string | null }

/** La foto base: derecha, en sRGB, sin metadatos y con un tamaño máximo. */
export async function buildMaster(data: Uint8Array): Promise<Result<Master>> {
  if (data.length === 0) return fail('vacio', 'El archivo llegó vacío. Probá subirlo de nuevo.');
  if (data.length > MAX_UPLOAD_BYTES) return fail('muy_pesada', 'La foto llegó demasiado pesada. Volvé a elegirla: el panel la achica sola.');
  const type = detectType(data);
  if (type === 'heic') return fail('heic', 'Esta foto está en HEIC, el formato propio del iPhone. Elegila desde «Fototeca» en el botón de subir: el iPhone la convierte solo.');
  if (!type) return fail('tipo', 'Ese archivo no es una foto que se pueda usar. Sirven JPG, PNG y WebP.');
  // Las medidas salen del encabezado: una imagen enorme se rechaza antes de descomprimirla.
  const meta = await sharp(data, { limitInputPixels: false }).metadata().catch(() => null);
  if (!meta?.width || !meta.height) return fail('ilegible', 'No se pudo leer la foto: el archivo está dañado o incompleto. Probá subirla de nuevo.');
  if (meta.width * meta.height > MAX_PIXELS) return fail('muy_grande', 'La imagen es demasiado grande. Subí la foto original del celular, sin ampliarla.');
  try {
    const { data: jpeg, info } = await sharp(data, { limitInputPixels: MAX_PIXELS, failOn: 'error' })
      .autoOrient()
      .resize({ width: MASTER_SIDE, height: MASTER_SIDE, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .toColourspace('srgb')
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toBuffer({ resolveWithObject: true });
    return ok({
      data: jpeg, width: info.width, height: info.height,
      hash: createHash('sha256').update(data).digest('hex'),
      notice: info.width < RECOMMENDED_WIDTH
        ? `La foto tiene ${info.width} píxeles de ancho: en pantallas grandes se va a ver blanda. Si tenés la original, conviene reemplazarla.`
        : null,
    });
  } catch {
    return fail('ilegible', 'No se pudo leer la foto: el archivo está dañado o incompleto. Probá subirla de nuevo.');
  }
}

export interface RenderedFile { width: number; height: number; avif: Buffer; webp: Buffer }
export interface RenderedView { width: number; height: number; color: string; files: RenderedFile[] }

/** Un rectángulo en fracciones, en píxeles de la foto base. */
export function cropToPixels(crop: Crop | null, width: number, height: number) {
  if (!crop) return { left: 0, top: 0, width, height };
  const left = Math.min(width - 1, Math.max(0, Math.round(crop.x * width)));
  const top = Math.min(height - 1, Math.max(0, Math.round(crop.y * height)));
  return { left, top, width: Math.max(1, Math.min(width - left, Math.round(crop.width * width))), height: Math.max(1, Math.min(height - top, Math.round(crop.height * height))) };
}

/** Los tamaños de una vista (la foto entera o un recorte). Nunca se agranda. */
export async function renderView(master: Uint8Array, crop: Crop | null): Promise<RenderedView> {
  const meta = await sharp(master).metadata();
  const caja = cropToPixels(crop, meta.width, meta.height);
  const { data, info } = await sharp(master).extract(caja).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const base = () => sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } });
  const anchos = [...new Set([...WIDTHS.filter((w) => w < caja.width * 0.94), Math.min(caja.width, WIDTHS.at(-1)!)])];
  const files: RenderedFile[] = [];
  for (const ancho of anchos) {
    const r = await base().resize({ width: ancho }).raw().toBuffer({ resolveWithObject: true });
    const desde = () => sharp(r.data, { raw: { width: r.info.width, height: r.info.height, channels: 3 } });
    files.push({ width: r.info.width, height: r.info.height, avif: await desde().avif(AVIF).toBuffer(), webp: await desde().webp(WEBP).toBuffer() });
  }
  const { dominant } = await sharp(await base().resize({ width: 48 }).png().toBuffer()).stats();
  const color = `#${[dominant.r, dominant.g, dominant.b].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
  return { width: caja.width, height: caja.height, color, files };
}

/** Imagen de 1200 × 630 para compartir, alrededor de la cara. Nunca muestra más que `dentro`: lo que se dejó afuera de la foto entera, una marca por ejemplo, tampoco sale acá. */
export async function renderShare(master: Uint8Array, focal: { x: number; y: number }, dentro: Crop | null = null): Promise<Buffer> {
  const { width, height } = await sharp(master).metadata();
  const caja = cropToPixels(dentro, width, height);
  const razon = 1200 / 630;
  const w = Math.min(caja.width, Math.round(caja.height * razon));
  const h = Math.min(caja.height, Math.round(w / razon));
  const left = Math.round(Math.min(caja.left + caja.width - w, Math.max(caja.left, (focal.x / 100) * width - w / 2)));
  const top = Math.round(Math.min(caja.top + caja.height - h, Math.max(caja.top, (focal.y / 100) * height - h / 2)));
  return sharp(master).extract({ left, top, width: w, height: h }).resize(1200, 630, { fit: 'fill' }).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}

/** La foto entera, chica: solo para el panel. */
export const renderThumbnail = (master: Uint8Array): Promise<Buffer> => sharp(master).resize({ width: 480, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
