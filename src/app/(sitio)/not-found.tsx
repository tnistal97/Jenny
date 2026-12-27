import { NoExiste } from '@/components/sitio/NoExiste';
import { getSite } from '@/server/sitio';

export default async function NotFound() { return <><title>No está | Jenny Rojas</title><NoExiste site={await getSite()} /></>; }
