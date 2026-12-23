type JsonRecord = Record<string, unknown>

type DatabaseWebhook = {
  type: string
  schema: string
  table: string
  record: JsonRecord
}

const ADMIN_DASHBOARD_URL = 'https://ibis-fleet.vercel.app/admin'
const DEFAULT_ADMIN_EMAIL = 'steinmetzdust@gmail.com'
const RESEND_EMAILS_URL = 'https://api.resend.com/emails'

function jsonResponse(status: number, body: JsonRecord): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

function asRecord(value: unknown): JsonRecord | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as JsonRecord
}

function asText(value: unknown): string {
  return typeof value === 'string' || typeof value === 'number' ? String(value).trim() : ''
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function normalizeWhatsAppNumber(value: string): string {
  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('00')) digits = digits.slice(2)
  else if (digits.startsWith('0')) digits = `233${digits.slice(1)}`
  return /^\d{8,15}$/.test(digits) ? digits : ''
}

function trackLabel(value: string): string {
  if (value === 'Electric Vehicle (EV)' || value.toLowerCase() === 'ev') return 'EV'
  if (value.includes('Diaspora')) return 'Diaspora Owner'
  if (value.includes('Private')) return 'Private Owner'
  return value || 'Not specified'
}

function detailRow(label: string, value: string, href = ''): string {
  const content = href
    ? `<a href="${escapeHtml(href)}" style="color:#b7791f;text-decoration:underline">${escapeHtml(value)}</a>`
    : escapeHtml(value || 'Not provided')
  return `<tr><th align="left" style="padding:10px 14px;color:#64748b;font-size:12px;border-bottom:1px solid #e2e8f0;vertical-align:top">${escapeHtml(label)}</th><td style="padding:10px 14px;color:#0f172a;font-size:14px;border-bottom:1px solid #e2e8f0">${content}</td></tr>`
}

function buildAlert(payload: DatabaseWebhook): { subject: string; text: string; html: string } {
  const record = payload.record
  const isDriver = payload.table === 'drivers'
  const isSos = payload.table === 'sos_alerts'
  const eventName = isSos
    ? payload.type === 'UPDATE' ? 'Driver SOS Location Updated' : 'Emergency Driver SOS'
    : isDriver ? 'New Driver Application' : 'New Vehicle Listing'
  const personName = isDriver
    ? asText(record.full_name)
    : isSos
      ? asText(record.driver_name)
      : asText(record.diaspora_owner_name) || asText(record.dealer_name) || asText(record.lot_name)
  const phone = isDriver
    ? asText(record.phone_number)
    : isSos
      ? asText(record.driver_phone)
      : asText(record.diaspora_owner_phone) || asText(record.dealer_phone)
  const email = isDriver
    ? asText(record.email)
    : isSos ? '' : asText(record.diaspora_owner_email)
  const category = asText(record.vehicle_category)
  const ownerType = asText(record.owner_type)
  const track = isSos ? 'Emergency SOS' : isDriver ? trackLabel(category) : trackLabel(ownerType)
  const vehicle = isDriver
    ? asText(record.preferred_vehicle) || asText(record.preferred_car)
    : isSos
      ? asText(record.vehicle_summary)
      : [asText(record.car_year), asText(record.car_model)].filter(Boolean).join(' ')
  const location = isDriver
    ? asText(record.area_of_residence)
    : isSos
      ? [asText(record.latitude), asText(record.longitude)].filter(Boolean).join(', ')
      : asText(record.lot_location)
  const latitude = asText(record.latitude)
  const longitude = asText(record.longitude)
  const mapUrl = isSos
    ? asText(record.google_maps_url)
      || ( /^-?\d+(?:\.\d+)?$/.test(latitude) && /^-?\d+(?:\.\d+)?$/.test(longitude)
        ? `https://www.google.com/maps?q=${latitude},${longitude}`
        : '')
    : ''
  const whatsappNumber = normalizeWhatsAppNumber(phone)
  const details = [
    detailRow('Full Name', personName),
    detailRow('Phone / WhatsApp', phone, whatsappNumber ? `https://wa.me/${whatsappNumber}` : ''),
    ...(email ? [detailRow('Email', email, `mailto:${encodeURIComponent(email)}`)] : [detailRow('Email', '')]),
    detailRow('Selected Program Track', track),
    ...(isDriver ? [detailRow('Gender', asText(record.gender))] : []),
    ...(isDriver || isSos ? [] : [detailRow('Vehicle Category', trackLabel(category))]),
    ...(isSos ? [detailRow('Vehicle', vehicle), detailRow('GPS Coordinates', location), detailRow('Google Maps Pin', mapUrl || 'Not available', mapUrl)] : [
      detailRow(isDriver ? 'Preferred Vehicle' : 'Vehicle', vehicle),
      detailRow(isDriver ? 'Area' : 'Lot Location', location),
    ]),
  ].join('')
  const subjectName = (personName || 'New submission').replace(/[\r\n\t]+/g, ' ').slice(0, 120)
  const subject = `${eventName} — ${subjectName}`
  const text = [
    eventName,
    `Full Name: ${personName || 'Not provided'}`,
    `Phone / WhatsApp: ${phone || 'Not provided'}`,
    `Email: ${email || 'Not provided'}`,
    `Selected Program Track: ${track}`,
    ...(isDriver ? [`Gender: ${asText(record.gender) || 'Not provided'}`] : []),
    ...(isDriver || isSos ? [] : [`Vehicle Category: ${trackLabel(category)}`]),
    ...(isSos
      ? [`Vehicle: ${vehicle || 'Not provided'}`, `GPS Coordinates: ${location || 'Not provided'}`, `Google Maps Pin: ${mapUrl || 'Not available'}`]
      : [`${isDriver ? 'Preferred Vehicle' : 'Vehicle'}: ${vehicle || 'Not provided'}`, `${isDriver ? 'Area' : 'Lot Location'}: ${location || 'Not provided'}`]),
    `Review: ${ADMIN_DASHBOARD_URL}`,
  ].join('\n')
  const html = `<!doctype html><html><body style="margin:0;padding:24px;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden"><tr><td style="padding:24px 28px;background:#060b19;color:#fff"><p style="margin:0 0 8px;color:#fbbf24;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Ibis Mobility &amp; Fleet Services</p><h1 style="margin:0;font-size:23px;line-height:1.3">${escapeHtml(eventName)}</h1></td></tr><tr><td style="padding:22px 18px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">${details}</table><p style="margin:24px 0 4px;text-align:center"><a href="${ADMIN_DASHBOARD_URL}" style="display:inline-block;padding:13px 22px;border-radius:9px;background:#d99a16;color:#111827;font-size:14px;font-weight:bold;text-decoration:none">Review in Admin Dashboard</a></p></td></tr></table><p style="margin:16px 0 0;color:#64748b;font-size:11px;text-align:center">Automated submission alert</p></td></tr></table></body></html>`

  return { subject, text, html }
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { allow: 'POST' },
    })
  }

  const webhookSecret = Deno.env.get('SUPABASE_WEBHOOK_SECRET')
  if (!webhookSecret) {
    console.error('SUPABASE_WEBHOOK_SECRET is not configured.')
    return jsonResponse(500, { error: 'Webhook authentication is not configured.' })
  }
  if (request.headers.get('x-webhook-secret') !== webhookSecret) {
    return jsonResponse(401, { error: 'Unauthorized webhook request.' })
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY')
  const resendFromEmail = Deno.env.get('RESEND_FROM_EMAIL')
  const adminEmail = Deno.env.get('ADMIN_ALERT_EMAIL') || DEFAULT_ADMIN_EMAIL
  if (!resendApiKey || !resendFromEmail) {
    console.error('RESEND_API_KEY and RESEND_FROM_EMAIL must be configured.')
    return jsonResponse(500, { error: 'Email delivery is not configured.' })
  }

  let payload: DatabaseWebhook
  try {
    const body = asRecord(await request.json())
    const record = asRecord(body?.record)
    if (!body || !record || typeof body.type !== 'string' || typeof body.schema !== 'string' || typeof body.table !== 'string') {
      return jsonResponse(400, { error: 'Invalid database webhook payload.' })
    }
    payload = {
      type: body.type,
      schema: body.schema,
      table: body.table,
      record,
    }
  } catch (error) {
    console.error('Could not parse database webhook payload.', error)
    return jsonResponse(400, { error: 'Invalid JSON payload.' })
  }

  const supportedEvent = payload.schema === 'public'
    && ((payload.type === 'INSERT' && ['drivers', 'vehicles', 'sos_alerts'].includes(payload.table))
      || (payload.table === 'sos_alerts' && payload.type === 'UPDATE'))
  if (!supportedEvent) {
    return jsonResponse(202, { status: 'ignored', reason: 'Unsupported database event.' })
  }

  const alert = buildAlert(payload)
  let resendResponse: Response
  try {
    resendResponse = await fetch(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${resendApiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [adminEmail],
        subject: alert.subject,
        text: alert.text,
        html: alert.html,
      }),
    })
  } catch (error) {
    console.error('Could not reach the Resend API.', error)
    return jsonResponse(502, { error: 'Email provider request failed.' })
  }

  if (!resendResponse.ok) {
    console.error(`Resend API rejected the alert with status ${resendResponse.status}.`)
    return jsonResponse(502, { error: 'Email provider rejected the alert.' })
  }

  const result = await resendResponse.json().catch((error: unknown) => {
    console.error('Could not parse Resend success response.', error)
    return null
  })
  return jsonResponse(200, {
    status: 'sent',
    id: asText(asRecord(result)?.id) || null,
  })
})
