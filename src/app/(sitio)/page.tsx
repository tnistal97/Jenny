// Inicio, en el orden de la versión original: portada, trabajos, filosofía, quién es, servicios, clientas, voces, Instagram y cierre.
import type { Metadata } from 'next';
import { Cierre, ConfianEnMi, Filosofia, fotoDePortada, IndiceDeServicios, MasTrabajos, Portada, SobreMi, Voces } from '@/components/sitio/Inicio';
import { Marco } from '@/components/sitio/Marco';
import { escribirle, mensajeGeneral } from '@/components/sitio/navegacion';
import { TrabajosDeInicio } from '@/components/sitio/Trabajos';
import { homeLd } from '@/lib/seo';
import { siteUrl } from '@/server/env';
import { getSite } from '@/server/sitio';
import { Ld, metadatosDePagina } from './comun';

export async function generateMetadata(): Promise<Metadata> { return metadatosDePagina('inicio', fotoDePortada(await getSite())?.photo); }

export default async function Inicio() {
  const site = await getSite();
  const escribir = escribirle(site, mensajeGeneral('inicio'));
  return (
    <Marco site={site} ruta="/" escribir={escribir}>
      <Portada site={site} escribir={escribir} />
      <TrabajosDeInicio site={site} />
      <Filosofia site={site} />
      <SobreMi site={site} escribir={escribir} />
      <IndiceDeServicios site={site} />
      <ConfianEnMi site={site} />
      <Voces site={site} />
      <MasTrabajos site={site} />
      <Cierre site={site} escribir={escribir} />
      <Ld nodo={homeLd(site, siteUrl())} />
    </Marco>
  );
}
