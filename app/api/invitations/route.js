import { NextResponse } from 'next/server'
import { buildAndSaveInvitation, ValidationError } from '@/lib/invitation'

// Límite sencillo en memoria: 10 invitaciones por IP cada hora. Alcanza para
// frenar el abuso casual en lo que se conecta algo persistente (Upstash o el
// rate limiting de Vercel); se reinicia con cada deploy/reinicio del servidor.
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000
const RATE_LIMIT_MAX = 10
const MAX_BODY_BYTES = 100 * 1024

const hitsByIp = new Map()

function isRateLimited(ip) {
  const now = Date.now()
  const record = hitsByIp.get(ip)
  if (!record || now > record.resetAt) {
    hitsByIp.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS })
    return false
  }
  record.count += 1
  return record.count > RATE_LIMIT_MAX
}

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') || 'unknown'
}

export async function POST(request) {
  if (isRateLimited(clientIp(request))) {
    return NextResponse.json(
      { error: 'Hiciste muchas invitaciones en poco tiempo. Intenta de nuevo en una hora.' },
      { status: 429 },
    )
  }

  let body
  try {
    const text = await request.text()
    if (text.length > MAX_BODY_BYTES) {
      return NextResponse.json({ error: 'El formulario es demasiado grande.' }, { status: 413 })
    }
    body = JSON.parse(text)
  } catch {
    return NextResponse.json({ error: 'El formulario no se pudo leer. Intenta de nuevo.' }, { status: 400 })
  }

  try {
    const invitation = await buildAndSaveInvitation(body)
    return NextResponse.json({ slug: invitation.slug }, { status: 201 })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error('Error creando invitación:', error)
    return NextResponse.json(
      { error: error?.message || 'No se pudo guardar tu invitación. Intenta de nuevo en unos minutos.' },
      { status: 500 },
    )
  }
}
