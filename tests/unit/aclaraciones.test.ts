// La aclaración que acompaña a un trabajo: quién hizo lo que no hizo Jenny.
import { describe, expect, it } from 'vitest';
import { seedSite } from '@/content/semilla';
import { disclaimerOf, type SiteProject } from '@/domain/sitio';

const site = seedSite();

describe('lo que Jenny escribe para que se aclare siempre', () => {
  const peinado = { role: 'Peinado', name: 'Persona de Prueba', account: null };
  const t = (disclaimer: string, credits: SiteProject['credits'] = []) => ({ ...site.projects[0]!, disclaimer, credits });
  it('va con sus palabras; solo la del peinado se cambia por el nombre, cuando está verificado', () => {
    expect(disclaimerOf(t('El peinado es de otra persona del equipo.'))).toBe('El peinado es de otra persona del equipo.');
    expect(disclaimerOf(t('El peinado es de otra persona del equipo.', [peinado]))).toBe('Peinado: Persona de Prueba.');
    expect(disclaimerOf(t('El vestuario es de una marca amiga.', [peinado]))).toBe('El vestuario es de una marca amiga.');
  });
});
