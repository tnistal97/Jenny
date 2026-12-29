import { describe, expect, it } from 'vitest';
import { seedSite } from '@/content/semilla';
import { buildMetadata, homeLd, ldJson, projectLd, serviceLd } from '@/lib/seo';

const site = seedSite();
const ORIGEN = 'https://ejemplo.test';
const base = { title: 'Título', description: 'Descripción', path: '/', index: true };

describe('metadatos', () => {
  it('fuera de producción no se indexa nada, y en producción solo lo que se marcó', () => {
    expect(buildMetadata(ORIGEN, false, base).robots).toMatchObject({ index: false });
    expect(buildMetadata(ORIGEN, true, { ...base, index: false }).robots).toMatchObject({ index: false });
    expect(buildMetadata(ORIGEN, true, base).robots).toMatchObject({ index: true });
  });
  it('la imagen para compartir declara su tamaño verdadero', () => {
    for (const p of site.projects) {
      const [img] = (buildMetadata(ORIGEN, true, { ...base, photo: p.cover.photo }).openGraph as { images: Array<{ url: string; width: number; height: number }> }).images;
      expect(img!.url).toMatch(/^https:\/\/ejemplo\.test\/fotos\/.+-compartir-\d+\.[0-9a-f]+\.jpg$/);
      expect(img!.width).toBe(Number(img!.url.match(/-compartir-(\d+)\./)![1]));
      expect(Math.abs(img!.width / img!.height - 1200 / 630)).toBeLessThan(0.01);
    }
  });
  it('el código de Search Console aparece solo si está cargado', () => {
    expect(buildMetadata(ORIGEN, true, base).verification).toBeUndefined();
    expect(buildMetadata(ORIGEN, true, { ...base, searchConsole: 'abc' }).verification).toEqual({ google: 'abc' });
  });
});

describe('datos estructurados', () => {
  const t = { ...site.projects[0]!, credits: [{ role: 'En la foto', name: 'Quien posa', account: null }, { role: 'Fotografía', name: 'Quien fotografía', account: null }] };
  it('acredita a quien fotografió y nunca nombra a quien posa', () => {
    const j = ldJson(projectLd(t, ORIGEN));
    expect(j).toContain('Quien fotografía');
    expect(j).not.toContain('Quien posa');
  });
  it('no declara puntajes, precios, dirección ni zona que nadie confirmó', () => {
    const s = site.services.find((x) => x.path)!;
    const j = ldJson(homeLd(site, ORIGEN)) + ldJson(serviceLd(s, site, ORIGEN)) + site.projects.map((p) => ldJson(projectLd(p, ORIGEN))).join('');
    for (const no of ['Rating', 'Review', 'priceRange', 'PostalAddress', 'BeautySalon', 'areaServed', 'ImageObject']) expect(j, no).not.toContain(no);
    const con = { ...site, settings: { ...site.settings, zona: { ...site.settings.zona, neighborhood: 'Palermo', mode: 'A domicilio' } } };
    expect(ldJson(serviceLd(s, con, ORIGEN))).toContain('"areaServed":"Palermo, Buenos Aires"');
  });
  it('el WhatsApp y el mail son los que el sitio muestra; si no los muestra, no van', () => {
    const j = ldJson(homeLd(site, ORIGEN));
    expect(j).toContain('"telephone":"+54 9 11 5476-1017"');
    expect(j).toContain('"email":"jennrojas.makeup@gmail.com"');
    const sin = { ...site, settings: { ...site.settings, contacto: { ...site.settings.contacto, whatsapp: null, emailVisible: false } } };
    expect(ldJson(homeLd(sin, ORIGEN))).not.toMatch(/telephone|"email"/);
  });
  it('un texto no puede cerrar la etiqueta', () => { expect(ldJson({ a: '</script><script>alert(1)</script>' })).not.toContain('</script>'); });
});
