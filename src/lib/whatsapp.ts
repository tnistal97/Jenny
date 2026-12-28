// Helpers para construir enlaces de WhatsApp / Instagram / TikTok / email.

export function onlyDigits(value: string): string {
  return (value || '').replace(/\D/g, '');
}

/** Falso mientras falte el número de Jenny: el de la plantilla tiene siete ceros seguidos. */
export function hasWhatsApp(number: string): boolean {
  const digits = onlyDigits(number);
  return digits.length >= 10 && !/(\d)\1{6}/.test(digits);
}

/** Sin un número real, lleva al chat de su Instagram. Al cargar el número en content.ts, todo vuelve a WhatsApp. */
export function buildWhatsAppUrl(number: string, message?: string): string {
  if (!hasWhatsApp(number)) return 'https://ig.me/m/jennyrojas.makeup';
  const base = `https://wa.me/${onlyDigits(number)}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function instagramUrl(handle: string): string {
  return `https://instagram.com/${(handle || '').replace(/^@/, '')}`;
}

export function tiktokUrl(handle: string): string {
  const h = (handle || '').replace(/^@/, '');
  return `https://www.tiktok.com/@${h}`;
}

export function mailtoUrl(email: string): string {
  return `mailto:${email}`;
}
