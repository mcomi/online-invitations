// Cobros con Mercado Pago (Checkout Pro). El plan Premium es un pago único
// por invitación; el precio se cambia con PREMIUM_PRICE_MXN.
//
// Flujo: /api/checkout crea una preferencia y devuelve el init_point al que
// se redirige al comprador. Mercado Pago avisa a /api/webhooks/mercadopago y
// solo el webhook —nunca el formulario ni el cliente— sube la invitación a
// premium (ver lib/invitation.js: el servidor fuerza tier free al crear).
import { MercadoPagoConfig, Preference, Payment, WebhookSignatureValidator } from 'mercadopago'
import { getSiteUrl } from './site'

export const PREMIUM_PRICE_MXN = Number(process.env.PREMIUM_PRICE_MXN || 199)

export function paymentsConfigured() {
  return Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN)
}

let client = null

function getClient() {
  if (!client) {
    client = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN })
  }
  return client
}

export async function createPremiumCheckout(invitation) {
  const siteUrl = getSiteUrl()
  const preference = new Preference(getClient())
  const result = await preference.create({
    body: {
      items: [
        {
          title: `Invitación Premium — ${invitation.eventType} de ${invitation.names}`,
          quantity: 1,
          unit_price: PREMIUM_PRICE_MXN,
          currency_id: 'MXN',
        },
      ],
      back_urls: {
        success: `${siteUrl}/e/${invitation.slug}?pago=exito`,
        pending: `${siteUrl}/e/${invitation.slug}?pago=pendiente`,
        failure: `${siteUrl}/e/${invitation.slug}?pago=fallo`,
      },
      auto_return: 'approved',
      notification_url: `${siteUrl}/api/webhooks/mercadopago`,
      external_reference: invitation.slug,
      statement_descriptor: 'INVITA',
    },
  })
  return result.init_point
}

export function verifyWebhookSignature({ xSignature, xRequestId, dataId }) {
  WebhookSignatureValidator.validate({
    xSignature,
    xRequestId,
    dataId,
    secret: process.env.MERCADOPAGO_WEBHOOK_SECRET,
  })
}

export async function getPayment(paymentId) {
  const payment = new Payment(getClient())
  return payment.get({ id: paymentId })
}
