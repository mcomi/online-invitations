// URL pública del sitio. Se usa para el metadataBase y para las URLs
// absolutas de Open Graph (la vista previa al compartir por WhatsApp).
// En producción pon aquí el dominio real, p. ej. https://invita.mx
export function getSiteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://invita.mx').replace(/\/$/, '')
}
