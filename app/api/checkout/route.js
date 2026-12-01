import { NextResponse } from 'next/server'
import { getInvitation } from '@/lib/store'
import { paymentsConfigured, createPremiumCheckout, PREMIUM_PRICE_MXN } from '@/lib/payments'

// Crea el checkout de Mercado Pago para pasar una invitación a Premium.
// No cobra nada por sí misma: solo devuelve el link de pago.
export async function POST(request) {
  if (!paymentsConfigured()) {
    return NextResponse.json({ error: 'Los pagos aún no están configurados.' }, { status: 503 })
  }

  let body
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'No se pudo leer la solicitud.' }, { status: 400 })
  }

  const invitation = await getInvitation(typeof body?.slug === 'string' ? body.slug : '')
  if (!invitation) {
    return NextResponse.json({ error: 'No encontramos esa invitación.' }, { status: 404 })
  }
  if (invitation.tier === 'premium') {
    return NextResponse.json({ error: 'Esta invitación ya es Premium.' }, { status: 400 })
  }

  try {
    const checkoutUrl = await createPremiumCheckout(invitation)
    return NextResponse.json({ checkoutUrl, priceMxn: PREMIUM_PRICE_MXN })
  } catch (error) {
    console.error('Error creando checkout:', error)
    return NextResponse.json({ error: 'No se pudo iniciar el pago. Intenta de nuevo en unos minutos.' }, { status: 500 })
  }
}
