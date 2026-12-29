#!/usr/bin/env bash
# Lo llama certbot cuando renueva el certificado de jennymakeup.com: recarga nginx solo si la
# configuración completa sigue siendo válida (una recarga no corta conexiones de ningún sitio).
set -euo pipefail
if nginx -t 2>/dev/null; then
  systemctl reload nginx
else
  logger -t jennymakeup-certbot -p user.err "Certificado renovado, pero nginx -t falla: no se recargó" 2>/dev/null || true
  exit 1
fi
