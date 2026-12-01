import { notFound } from 'next/navigation'
import { getInvitation } from '@/lib/store'
import { getSiteUrl } from '@/lib/site'
import InvitationView from '@/components/InvitationView'
import StatusNotice from '@/components/StatusNotice'

const siteUrl = getSiteUrl()

function absolutePhotoUrl(src) {
  if (!src) return null
  if (src.startsWith('/')) return `${siteUrl}${src}`
  try {
    const url = new URL(src)
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params
  const invitation = await getInvitation(slug)
  if (!invitation) {
    return { title: 'Invitación no encontrada' }
  }
  const title = `${invitation.eventType} de ${invitation.names}`
  const description = invitation.welcome
  // La primera foto sirve de vista previa al compartir por WhatsApp; sin
  // ella el link se ve pelón. Si no hay foto válida, no se manda imagen.
  const ogImage = absolutePhotoUrl(invitation.photos?.[0]?.src)
  const images = ogImage ? [{ url: ogImage, alt: title }] : []
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
      locale: 'es_MX',
      url: `${siteUrl}/e/${slug}`,
      images,
    },
    twitter: {
      card: images.length > 0 ? 'summary_large_image' : 'summary',
      title,
      description,
      images: images.map((image) => image.url),
    },
  }
}

export default async function InvitationPage({ params, searchParams }) {
  const { slug } = await params
  const { pago } = (await searchParams) || {}
  const invitation = await getInvitation(slug)

  if (!invitation) {
    notFound()
  }

  // Server Component: se evalúa una vez por request, así que leer la hora
  // actual aquí (a diferencia de en un componente cliente) es correcto e
  // intencional — es lo que hace que la página se desactive sola.
  // oxlint-disable-next-line react/purity
  const isExpired = new Date(invitation.expiresAt).getTime() < Date.now()
  if (isExpired) {
    return (
      <StatusNotice
        eyebrow="Esta invitación ya no está disponible"
        title={`${invitation.eventType} de ${invitation.names}`}
        message="El evento ya tuvo lugar y esta página se desactivó automáticamente."
      />
    )
  }

  // Aviso al volver de Mercado Pago. El cambio a Premium lo hace el webhook,
  // que puede tardar unos segundos, así que el mensaje no promete que ya está.
  const pagoNotice =
    pago === 'exito'
      ? 'Pago recibido. Si fue aprobado, tu invitación Premium se activa en unos momentos: recarga la página.'
      : pago === 'pendiente'
        ? 'Tu pago quedó pendiente. En cuanto Mercado Pago lo confirme, tu invitación pasará a Premium.'
        : pago === 'fallo'
          ? 'El pago no se completó. Tu invitación sigue publicada en plan gratis y puedes intentarlo de nuevo.'
          : null

  return (
    <>
      {pagoNotice && (
        <p
          style={{
            margin: 0,
            padding: '12px 16px',
            textAlign: 'center',
            background: '#fffaf1',
            borderBottom: '1px solid #ead9b8',
          }}
        >
          {pagoNotice}
        </p>
      )}
      <InvitationView invitation={invitation} watermark={invitation.tier !== 'premium'} />
    </>
  )
}
