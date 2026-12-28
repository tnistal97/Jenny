// Una dirección que no es del sitio ni del panel. Trae su propio documento.
import type { Metadata } from 'next';
import Layout from './(sitio)/layout';
import { NoExiste } from '@/components/sitio/NoExiste';
import { getSite } from '@/server/sitio';

export { viewport } from './(sitio)/layout';
export const metadata: Metadata = { title: 'No está | Jenny Rojas', robots: { index: false } };
export default async function GlobalNotFound() { return <Layout><NoExiste site={await getSite()} /></Layout>; }
