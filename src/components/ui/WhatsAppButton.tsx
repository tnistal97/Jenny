'use client';

import type { ReactNode } from 'react';
import { useContent } from '@/lib/content-context';
import { buildWhatsAppUrl, hasWhatsApp } from '@/lib/whatsapp';
import { trackWhatsApp } from '@/lib/analytics';
import { ButtonLink } from './Button';
import { Instagram, Whatsapp } from './icons';

interface WhatsAppButtonProps {
  children: ReactNode;
  variant?: 'primary' | 'light' | 'outline' | 'ghost';
  size?: 'md' | 'lg';
  className?: string;
  /** Mensaje opcional que sobreescribe el general. */
  message?: string;
  withIcon?: boolean;
  /** Etiqueta de origen para analytics, ej: "hero", "novias". */
  source?: string;
}

/** CTA que abre WhatsApp con el número y mensaje de content.ts. Sin número, abre el chat de Instagram. */
export function WhatsAppButton({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  message,
  withIcon = true,
  source = 'cta',
}: WhatsAppButtonProps) {
  const { general } = useContent();
  const href = buildWhatsAppUrl(general.whatsapp, message ?? general.whatsappMessage);
  const Icon = hasWhatsApp(general.whatsapp) ? Whatsapp : Instagram;

  return (
    <ButtonLink
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      variant={variant}
      size={size}
      className={className}
      icon={withIcon ? <Icon className="h-4 w-4" /> : undefined}
      aria-label={hasWhatsApp(general.whatsapp) ? 'Escribir por WhatsApp' : 'Escribir por Instagram'}
      onClick={() => trackWhatsApp(source)}
    >
      {children}
    </ButtonLink>
  );
}
