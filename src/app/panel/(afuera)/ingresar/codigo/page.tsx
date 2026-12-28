import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormularioDeCodigo } from '@/components/panel/ingreso/FormularioDeCodigo';
import { getSession, hasPendingSecondFactor } from '@/server/auth';

export const metadata: Metadata = { title: 'Código' };

export default async function Codigo() {
  if (await getSession()) redirect('/panel/');
  if (!(await hasPendingSecondFactor())) redirect('/panel/ingresar/');
  return (
    <>
      <h1>Escribí el código</h1>
      <FormularioDeCodigo />
    </>
  );
}
