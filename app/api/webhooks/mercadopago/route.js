import { NextResponse } from 'next/server'
import { updateTier } from '@/lib/store'
import { verifyWebhookSignature, getPayment } from '@/lib/payments'

// Webhook de Mercado Pago. Es la única vía por la que una invitación pasa a
// premium: se verifica la firma, se consulta el pago en la API de Mercado
// Pago y solo si está aprobado se actualiza el plan. Sin firma válida o sin
// secreto configurado no se hace nada.
export async function POST(request) {
  if (!process.env.MERCADOPAGO_WEBHOOK_SECRET) {
    return NextResponse.json({ error: 'Webhook no configurado.' }, { status: 503 })
  }

  const topic = request.nextUrl.searchParams.get('topic') || request.nextUrl.searchParams.get('type')
  const dataId = request.nextUrl.searchParams.get('id') || request.nextUrl.searchParams.get('data.id')
  if (topic !== 'payment' || !dataId) {
    return NextResponse.json({ received: true })
  }

  try {
    verifyWebhookSignature({
      xSignature: request.headers.get('x-signature'),
      xRequestId: request.headers.get('x-request-id'),
      dataId,
    })
  } catch (error) {
    console.error('Firma de webhook inválida:', error?.message)
    return NextResponse.json({ error: 'Firma inválida.' }, { status: 401 })
  }

  try {
    const payment = await getPayment(dataId)
    if (payment.status !== 'approved') {
      return NextResponse.json({ received: true })
    }
    const slug = typeof payment.external_reference === 'string' ? payment.external_reference : ''
    if (!slug) {
      return NextResponse.json({ received: true })
    }
    await updateTier(slug, 'premium')
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Error procesando webhook:', error)
    return NextResponse.json({ error: 'No se pudo procesar la notificación.' }, { status: 500 })
  }
}
