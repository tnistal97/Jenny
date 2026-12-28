// Lo que se controla al publicar, dicho en palabras.
import { describe, expect, it } from 'vitest';
import { missingPageFields, pageSchema, projectSchema, publishProblems } from '@/domain/contenido';
import { addDays, today } from '@/lib/fechas';

const trabajo = (extra: object = {}) => projectSchema.parse({ title: 'Lila', traits: ['ojos'], crafts: ['makeup'], photos: [{ photoId: 'f03' }], ...extra });

describe('fecha de salida', () => {
  it('un trabajo con fecha de salida no se publica antes de ese día', () => {
    expect(publishProblems('proyecto', trabajo())).toEqual([]);
    expect(publishProblems('proyecto', trabajo({ embargo: today() }))).toEqual([]);
    expect(publishProblems('proyecto', trabajo({ embargo: addDays(today(), 1) }))).toEqual([expect.stringMatching(/^Tiene fecha de salida: se puede publicar desde el \p{L}+ \d+ de \p{L}+\.$/u)]);
  });
});

describe('páginas fijas', () => {
  it('dice qué campo obligatorio quedó vacío, con el nombre que ve Jenny', () => {
    expect(missingPageFields('contacto', pageSchema.parse({ fields: { titulo: '  ' } }))).toEqual(['Falta «Título».']);
    expect(missingPageFields('contacto', pageSchema.parse({ fields: { titulo: 'Escribime' } }))).toEqual([]);
  });
});
