// Aparece al llegar con el scroll, como en la versión original: sube un poco y se aclara, una sola vez. La mueve el guion de
// layout.tsx; sin JavaScript, o si alguien pidió menos movimiento, se ve desde el principio.
import type { CSSProperties, ReactNode } from 'react';

export function Aparece({ children, className, demora = 0, deCostado = false }: { children: ReactNode; className?: string; /** Segundos. */ demora?: number; deCostado?: boolean }) {
  return <div className={className} data-aparece={deCostado ? 'costado' : ''} style={demora ? { '--demora': `${demora}s` } as CSSProperties : undefined} suppressHydrationWarning>{children}</div>;
}
