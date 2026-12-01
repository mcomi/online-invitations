import { slugify, randomSuffix } from './slug'
import { graceDaysFor } from './tiers'
import { slugExists, createInvitation as saveInvitation } from './store'

export class ValidationError extends Error {}

function required(value, field, max = 500) {
  const text = value == null ? '' : String(value).trim()
  if (!text) {
    throw new ValidationError(`Falta el campo "${field}".`)
  }
  if (text.length > max) {
    throw new ValidationError(`El campo "${field}" no puede tener más de ${max} caracteres.`)
  }
  return text
}

function optionalText(value, max = 500) {
  const text = value == null ? '' : String(value).trim()
  if (text.length > max) {
    throw new ValidationError(`Ese campo no puede tener más de ${max} caracteres.`)
  }
  return text
}

function validPhotoUrl(src) {
  // Solo URLs https absolutas o rutas locales (las fotos de ejemplo usan
  // /photos/...). Nada de javascript:, data: ni http sin cifrar.
  if (src.startsWith('/')) return !src.includes('..')
  try {
    const url = new URL(src)
    return url.protocol === 'https:'
  } catch {
    return false
  }
}

function mapsSearchUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address || '')}`
}

async function uniqueSlug(base) {
  let slug = base
  let attempts = 0
  // eslint-disable-next-line no-await-in-loop
  while (await slugExists(slug)) {
    attempts += 1
    if (attempts > 5) {
      throw new ValidationError('Ese link ya está en uso. Elige otro nombre para tu invitación.')
    }
    slug = `${base}-${randomSuffix(4)}`
  }
  return slug
}

// Recibe el payload del formulario de /crear, lo valida, arma el registro
// completo de la invitación (slug único, vigencia calculada, valores por
// defecto) y lo guarda. Lanza ValidationError con un mensaje mostrable al
// usuario cuando el input no es válido.
export async function buildAndSaveInvitation(input) {
  const names = required(input.names, 'Nombres', 120)
  const eventType = required(input.eventType, 'Tipo de evento', 60)
  const city = required(input.city, 'Ciudad', 120)
  const welcome = required(input.welcome, 'Mensaje de bienvenida', 500)
  const rsvpPhoneRaw = required(input.rsvpPhone, 'Teléfono de WhatsApp para RSVP', 20)
  const finalMessage = required(input.finalMessage, 'Mensaje final', 500)

  const eventDate = new Date(input.eventDate)
  if (Number.isNaN(eventDate.getTime())) {
    throw new ValidationError('La fecha y hora del evento no son válidas.')
  }

  const church = {
    name: required(input.church?.name, 'Nombre del lugar de la ceremonia', 120),
    time: required(input.church?.time, 'Hora de la ceremonia', 40),
    address: required(input.church?.address, 'Dirección de la ceremonia', 200),
    maps: optionalText(input.church?.maps, 500) || mapsSearchUrl(input.church?.address),
  }

  const reception = {
    name: required(input.reception?.name, 'Nombre del lugar de la recepción', 120),
    time: required(input.reception?.time, 'Hora de la recepción', 40),
    address: required(input.reception?.address, 'Dirección de la recepción', 200),
    maps: optionalText(input.reception?.maps, 500) || mapsSearchUrl(input.reception?.address),
  }

  const rawPhotos = Array.isArray(input.photos) ? input.photos.filter((photo) => photo?.src?.trim()) : []
  if (rawPhotos.length > 10) {
    throw new ValidationError('Puedes agregar hasta 10 fotos.')
  }
  const photos = rawPhotos.map((photo) => {
    const src = photo.src.trim()
    if (!validPhotoUrl(src)) {
      throw new ValidationError('Las fotos deben ser links https:// o rutas locales. Revisa las URLs de tus fotos.')
    }
    return {
      name: optionalText(photo.name, 120) || names,
      src,
    }
  })

  const rsvpPhone = rsvpPhoneRaw.replace(/[^\d]/g, '')
  if (rsvpPhone.length < 10) {
    throw new ValidationError('El teléfono de RSVP debe tener al menos 10 dígitos (incluye código de país si aplica).')
  }

  // El plan Premium todavía no se puede pagar (Fase 1: Mercado Pago/Conekta).
  // Hasta entonces todo se crea en plan gratis, sin importar lo que mande el
  // formulario: aceptar 'premium' aquí sería regalarlo.
  const tier = 'free'
  const graceDays = graceDaysFor(tier)
  const expiresAt = new Date(eventDate.getTime() + graceDays * 86400000)

  const template = ['acuarela', 'clasico', 'minimal'].includes(input.template) ? input.template : 'acuarela'

  const slugBase = slugify(optionalText(input.slug, 80) || names)
  if (!slugBase) {
    throw new ValidationError('No se pudo generar un link a partir de ese nombre. Prueba con otro texto.')
  }
  const slug = await uniqueSlug(slugBase)

  const invitation = {
    slug,
    tier,
    template,
    eventType,
    names,
    eventDate: eventDate.toISOString(),
    city,
    welcome,
    church,
    reception,
    dressCode: optionalText(input.dressCode, 200),
    giftRegistry: optionalText(input.giftRegistry, 500),
    rsvpPhone,
    rsvpMessage: optionalText(input.rsvpMessage, 300) || `Hola, confirmo mi asistencia a ${eventType} de ${names}.`,
    photos,
    finalMessage,
    createdAt: new Date().toISOString(),
    expiresAt: expiresAt.toISOString(),
  }

  await saveInvitation(invitation)
  return invitation
}
